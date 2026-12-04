const router = require('express').Router();
const pool = require('../config/db');
const { tx } = pool;
const { requireAuth } = require('../middleware/authMiddleware');
const { isJudge } = require('../middleware/roleMiddleware');
const validate = require('../middleware/validate');
const v = require('../validators');
const { asyncHandler, AppError } = require('../utils/helpers');
const { audit } = require('../utils/audit');
const { recompute } = require('../services/scoring');

router.use(requireAuth, isJudge);

// Every judge endpoint that touches a submission goes through this check.
async function assertAssigned(judgeId, submissionId, conn = pool) {
  const [[a]] = await conn.query(
    `SELECT ja.id, s.competition_id, s.status, c.results_published, c.title competition_title
     FROM judge_assignments ja JOIN submissions s ON s.id=ja.submission_id JOIN competitions c ON c.id=s.competition_id
     WHERE ja.judge_id=? AND ja.submission_id=?`, [judgeId, submissionId]);
  if (!a) throw new AppError(403, 'This submission is not assigned to you');
  return a;
}

router.get('/dashboard', asyncHandler(async (req, res) => {
  const id = req.user.id;
  const [[s]] = await pool.query(
    `SELECT COUNT(*) assigned,
            SUM(e.status='final') completed,
            SUM(e.id IS NULL OR e.status='draft') pending,
            ROUND(AVG(CASE WHEN e.status='final' THEN e.total_score END),2) avg_score
     FROM judge_assignments ja LEFT JOIN evaluations e ON e.submission_id=ja.submission_id AND e.judge_id=ja.judge_id WHERE ja.judge_id=?`, [id]);
  const [recent] = await pool.query(
    `SELECT e.id,e.status,e.total_score,e.updated_at,t.name team_name,s.title project_title,s.id submission_id
     FROM evaluations e JOIN submissions s ON s.id=e.submission_id JOIN teams t ON t.id=s.team_id WHERE e.judge_id=? ORDER BY e.updated_at DESC LIMIT 6`, [id]);
  const [pending] = await pool.query(
    `SELECT s.id submission_id,s.title project_title,t.name team_name
     FROM judge_assignments ja JOIN submissions s ON s.id=ja.submission_id JOIN teams t ON t.id=s.team_id
     LEFT JOIN evaluations e ON e.submission_id=s.id AND e.judge_id=ja.judge_id
     WHERE ja.judge_id=? AND (e.id IS NULL OR e.status='draft') ORDER BY ja.assigned_at LIMIT 5`, [id]);
  const [scored] = await pool.query(
    `SELECT t.name team_name, e.total_score FROM evaluations e JOIN submissions s ON s.id=e.submission_id JOIN teams t ON t.id=s.team_id
     WHERE e.judge_id=? AND e.status='final' ORDER BY e.total_score DESC LIMIT 10`, [id]);
  res.json({ stats: { assigned: s.assigned || 0, completed: Number(s.completed) || 0, pending: Number(s.pending) || 0, avg_score: s.avg_score }, recent, pending, scored });
}));

router.get('/assignments', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.id submission_id,s.title project_title,s.submitted_at,t.name team_name,ps.title problem_title,
            e.status evaluation_status,e.total_score,ja.assigned_at
     FROM judge_assignments ja JOIN submissions s ON s.id=ja.submission_id JOIN teams t ON t.id=s.team_id
     LEFT JOIN problem_statements ps ON ps.id=s.problem_id
     LEFT JOIN evaluations e ON e.submission_id=s.id AND e.judge_id=ja.judge_id
     WHERE ja.judge_id=? ORDER BY ja.assigned_at DESC`, [req.user.id]);
  res.json(rows);
}));

router.get('/submissions/:id', asyncHandler(async (req, res) => {
  const sid = +req.params.id;
  const a = await assertAssigned(req.user.id, sid);
  const [[s]] = await pool.query(
    `SELECT s.id,s.title,s.description,s.github_url,s.demo_url,s.submitted_at,t.name team_name,ps.title problem_title,ps.description problem_description
     FROM submissions s JOIN teams t ON t.id=s.team_id LEFT JOIN problem_statements ps ON ps.id=s.problem_id WHERE s.id=?`, [sid]);
  const [files] = await pool.query('SELECT id,original_name,mime_type,size_bytes FROM submission_files WHERE submission_id=?', [sid]);
  const [criteria] = await pool.query('SELECT id,name,description,max_score FROM evaluation_criteria WHERE competition_id=? ORDER BY sort_order,id', [a.competition_id]);
  const [[ev]] = await pool.query('SELECT id,status,total_score,feedback FROM evaluations WHERE submission_id=? AND judge_id=?', [sid, req.user.id]);
  let scores = [];
  if (ev) [scores] = await pool.query('SELECT criterion_id,score,comment FROM evaluation_scores WHERE evaluation_id=?', [ev.id]);
  res.json({ submission: s, files, criteria, evaluation: ev ? { ...ev, scores } : null, locked: !!a.results_published });
}));

router.put('/submissions/:id/evaluation', validate(v.evaluation), asyncHandler(async (req, res) => {
  const sid = +req.params.id; const { scores, feedback, finalize } = req.body;
  const out = await tx(async (c) => {
    const a = await assertAssigned(req.user.id, sid, c);
    if (a.results_published) throw new AppError(409, 'Results are published; evaluations are locked');
    if (a.status === 'draft') throw new AppError(409, 'This submission has not been submitted yet');
    const [criteria] = await c.query('SELECT id,name,max_score FROM evaluation_criteria WHERE competition_id=?', [a.competition_id]);
    const byId = new Map(criteria.map((x) => [x.id, x])); const seen = new Set();
    for (const s of scores) {
      const cr = byId.get(s.criterionId);
      if (!cr) throw new AppError(400, 'Unknown criterion in request');
      if (seen.has(s.criterionId)) throw new AppError(400, `Duplicate score for ${cr.name}`);
      seen.add(s.criterionId);
      if (s.score > cr.max_score) throw new AppError(400, `${cr.name} cannot exceed ${cr.max_score}`);
    }
    if (finalize && seen.size !== criteria.length) throw new AppError(400, 'Score every criterion before finalizing');
    let [[ev]] = await c.query('SELECT id,status FROM evaluations WHERE submission_id=? AND judge_id=? FOR UPDATE', [sid, req.user.id]);
    if (ev && ev.status === 'final') throw new AppError(409, 'This evaluation is finalized. Ask an admin to reopen it.');
    if (!ev) { const [r] = await c.query('INSERT INTO evaluations (submission_id,judge_id) VALUES (?,?)', [sid, req.user.id]); ev = { id: r.insertId }; }
    for (const s of scores) {
      await c.query(
        `INSERT INTO evaluation_scores (evaluation_id,criterion_id,score,comment) VALUES (?,?,?,?)
         ON DUPLICATE KEY UPDATE score=VALUES(score), comment=VALUES(comment)`, [ev.id, s.criterionId, s.score, s.comment]);
    }
    await c.query('UPDATE evaluations SET feedback=?, status=?, submitted_at=? WHERE id=?',
      [feedback, finalize ? 'final' : 'draft', finalize ? new Date() : null, ev.id]);
    await recompute(c, a.competition_id);
    const [[row]] = await c.query('SELECT id,status,total_score FROM evaluations WHERE id=?', [ev.id]);
    return row;
  });
  await audit(req, finalize ? 'EVALUATION_FINALIZE' : 'EVALUATION_SAVE', 'evaluation', out.id, { submissionId: sid, total: out.total_score });
  res.json(out);
}));

router.get('/evaluations', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT e.id,e.status,e.total_score,e.feedback,e.updated_at,t.name team_name,s.title project_title,s.id submission_id
     FROM evaluations e JOIN submissions s ON s.id=e.submission_id JOIN teams t ON t.id=s.team_id WHERE e.judge_id=? ORDER BY e.updated_at DESC`, [req.user.id]);
  res.json(rows);
}));

module.exports = router;
