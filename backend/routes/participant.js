const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const pool = require('../config/db');
const { tx } = pool;
const { requireAuth } = require('../middleware/authMiddleware');
const { isParticipant } = require('../middleware/roleMiddleware');
const validate = require('../middleware/validate');
const v = require('../validators');
const { asyncHandler, AppError, genInviteCode } = require('../utils/helpers');
const { audit } = require('../utils/audit');
const { getActiveCompetition, getLeaderboard } = require('../services/scoring');

router.use(requireAuth, isParticipant);

/* ---- uploads: whitelist extension + MIME, 10 MB, random stored name ---- */
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const ALLOWED = { '.pdf': ['application/pdf'], '.doc': ['application/msword'], '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.ppt': ['application/vnd.ms-powerpoint'], '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.zip': ['application/zip', 'application/x-zip-compressed'], '.png': ['image/png'], '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'] };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED[ext] || !ALLOWED[ext].includes(file.mimetype)) return cb(new AppError(400, 'Allowed files: PDF, DOC(X), PPT(X), ZIP, PNG, JPG'));
    cb(null, true);
  },
});

/* ---- helpers ---- */
async function needCompetition() {
  const comp = await getActiveCompetition();
  if (!comp) throw new AppError(404, 'There is no active competition right now');
  return comp;
}
async function myTeam(userId, competitionId) {
  const [rows] = await pool.query(
    `SELECT t.* FROM teams t JOIN team_members tm ON tm.team_id=t.id WHERE tm.user_id=? AND t.competition_id=?`, [userId, competitionId]);
  const t = rows[0]; if (!t) return null;
  const [members] = await pool.query(
    `SELECT u.id,u.name,u.email,u.institution,tm.joined_at,(u.id=?) is_leader FROM team_members tm JOIN users u ON u.id=tm.user_id WHERE tm.team_id=? ORDER BY tm.joined_at,u.id`, [t.leader_id, t.id]);
  const [probs] = t.problem_id ? await pool.query('SELECT id,title,category,difficulty FROM problem_statements WHERE id=?', [t.problem_id]) : [[]];
  return { ...t, members, problem: probs[0] || null, is_leader: t.leader_id === userId };
}
const registrationOpen = (c) => c.status === 'open' && new Date(c.registration_deadline) > new Date();
const submissionOpen = (c) => c.status === 'open' && new Date(c.submission_deadline) > new Date();
const SUB_COLS = 'id,team_id,problem_id,title,description,github_url,demo_url,status,submitted_at,updated_at';

async function getSubmission(teamId) {
  const [[s]] = await pool.query(`SELECT ${SUB_COLS} FROM submissions WHERE team_id=?`, [teamId]);
  if (!s) return null;
  const [files] = await pool.query('SELECT id,original_name,mime_type,size_bytes,uploaded_at FROM submission_files WHERE submission_id=? ORDER BY id', [s.id]);
  return { ...s, files };
}

/* ---- overview / competition / problems ---- */
router.get('/overview', asyncHandler(async (req, res) => {
  const comp = await getActiveCompetition();
  if (!comp) return res.json({ competition: null });
  const team = await myTeam(req.user.id, comp.id);
  const submission = team ? await getSubmission(team.id) : null;
  const [[{ problems }]] = await pool.query('SELECT COUNT(*) problems FROM problem_statements WHERE competition_id=? AND is_active=1', [comp.id]);
  res.json({
    competition: { ...comp, registration_open: registrationOpen(comp), submission_open: submissionOpen(comp) },
    team, submission, problems_available: problems,
    result_status: comp.results_published ? 'published' : (submission && ['under_review', 'evaluated'].includes(submission.status) ? 'under_evaluation' : 'pending'),
  });
}));

router.get('/problems', asyncHandler(async (req, res) => {
  const comp = await needCompetition();
  const [rows] = await pool.query(
    `SELECT p.id,p.title,p.description,p.category,p.difficulty,p.max_teams,(SELECT COUNT(*) FROM teams t WHERE t.problem_id=p.id) team_count
     FROM problem_statements p WHERE p.competition_id=? AND p.is_active=1 ORDER BY p.id`, [comp.id]);
  res.json(rows);
}));

/* ---- team ---- */
router.get('/team', asyncHandler(async (req, res) => {
  const comp = await needCompetition();
  res.json({ team: await myTeam(req.user.id, comp.id), competition: { id: comp.id, min_team_size: comp.min_team_size, max_team_size: comp.max_team_size, registration_open: registrationOpen(comp) } });
}));

router.post('/team', validate(v.team), asyncHandler(async (req, res) => {
  const comp = await needCompetition();
  if (!registrationOpen(comp)) throw new AppError(409, 'Team registration is closed');
  if (await myTeam(req.user.id, comp.id)) throw new AppError(409, 'You are already in a team');
  const id = await tx(async (c) => {
    let r;
    for (let i = 0; i < 5; i++) {
      try { [r] = await c.query('INSERT INTO teams (competition_id,name,description,invite_code,leader_id) VALUES (?,?,?,?,?)', [comp.id, req.body.name, req.body.description, genInviteCode(), req.user.id]); break; }
      catch (e) { if (e.code === 'ER_DUP_ENTRY' && /uq_team_name/.test(e.message)) throw new AppError(409, 'A team with this name already exists'); if (e.code !== 'ER_DUP_ENTRY' || i === 4) throw e; }
    }
    await c.query('INSERT INTO team_members (team_id,user_id,competition_id) VALUES (?,?,?)', [r.insertId, req.user.id, comp.id]);
    return r.insertId;
  });
  await audit(req, 'TEAM_CREATE', 'team', id, { name: req.body.name });
  res.status(201).json({ id });
}));

router.post('/team/join', validate(v.joinTeam), asyncHandler(async (req, res) => {
  const comp = await needCompetition();
  if (!registrationOpen(comp)) throw new AppError(409, 'Team registration is closed');
  if (await myTeam(req.user.id, comp.id)) throw new AppError(409, 'You are already in a team');
  const team = await tx(async (c) => {
    const [[t]] = await c.query('SELECT id,name FROM teams WHERE invite_code=? AND competition_id=? FOR UPDATE', [req.body.code, comp.id]);
    if (!t) throw new AppError(404, 'That invitation code is not valid');
    const [[{ n }]] = await c.query('SELECT COUNT(*) n FROM team_members WHERE team_id=?', [t.id]);
    if (n >= comp.max_team_size) throw new AppError(409, `This team is full (max ${comp.max_team_size} members)`);
    await c.query('INSERT INTO team_members (team_id,user_id,competition_id) VALUES (?,?,?)', [t.id, req.user.id, comp.id]);
    return t;
  });
  await audit(req, 'TEAM_JOIN', 'team', team.id);
  res.json({ ok: true, team: team.name });
}));

router.put('/team', validate(v.team), asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  if (!t) throw new AppError(404, 'You are not in a team');
  if (!t.is_leader) throw new AppError(403, 'Only the team leader can edit team details');
  await pool.query('UPDATE teams SET name=?, description=? WHERE id=?', [req.body.name, req.body.description, t.id]).catch((e) => {
    if (e.code === 'ER_DUP_ENTRY') throw new AppError(409, 'A team with this name already exists'); throw e; });
  res.json({ ok: true });
}));

router.put('/team/problem', validate(v.selectProblem), asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  if (!t) throw new AppError(404, 'Create or join a team first');
  if (!t.is_leader) throw new AppError(403, 'Only the team leader can select the problem statement');
  if (!submissionOpen(comp)) throw new AppError(409, 'The competition is no longer accepting changes');
  const sub = await getSubmission(t.id);
  if (sub && ['under_review', 'evaluated'].includes(sub.status)) throw new AppError(409, 'Evaluation has started; the problem can no longer change');
  await tx(async (c) => {
    const [[p]] = await c.query('SELECT id,max_teams FROM problem_statements WHERE id=? AND competition_id=? AND is_active=1 FOR UPDATE', [req.body.problemId, comp.id]);
    if (!p) throw new AppError(404, 'Problem statement not available');
    if (p.max_teams && t.problem_id !== p.id) {
      const [[{ n }]] = await c.query('SELECT COUNT(*) n FROM teams WHERE problem_id=?', [p.id]);
      if (n >= p.max_teams) throw new AppError(409, 'This problem statement has reached its team limit');
    }
    await c.query('UPDATE teams SET problem_id=? WHERE id=?', [p.id, t.id]);
    await c.query('UPDATE submissions SET problem_id=? WHERE team_id=?', [p.id, t.id]);
  });
  await audit(req, 'PROBLEM_SELECT', 'problem', req.body.problemId);
  res.json({ ok: true });
}));

router.delete('/team/members/:userId', asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  if (!t || !t.is_leader) throw new AppError(403, 'Only the team leader can remove members');
  const uid = +req.params.userId;
  if (uid === req.user.id) throw new AppError(400, 'Use "Leave team" to remove yourself');
  const sub = await getSubmission(t.id);
  if (sub && sub.status !== 'draft') throw new AppError(409, 'The team has already submitted');
  const [r] = await pool.query('DELETE FROM team_members WHERE team_id=? AND user_id=?', [t.id, uid]);
  if (!r.affectedRows) throw new AppError(404, 'Member not found');
  res.json({ ok: true });
}));

router.delete('/team/leave', asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  if (!t) throw new AppError(404, 'You are not in a team');
  const sub = await getSubmission(t.id);
  if (sub && sub.status !== 'draft') throw new AppError(409, 'You cannot leave after the team has submitted');
  await tx(async (c) => {
    await c.query('DELETE FROM team_members WHERE team_id=? AND user_id=?', [t.id, req.user.id]);
    const others = t.members.filter((m) => m.id !== req.user.id);
    if (!others.length) await c.query('DELETE FROM teams WHERE id=?', [t.id]);
    else if (t.is_leader) await c.query('UPDATE teams SET leader_id=? WHERE id=?', [others[0].id, t.id]);
  });
  await audit(req, 'TEAM_LEAVE', 'team', t.id);
  res.json({ ok: true });
}));

/* ---- submission ---- */
router.get('/submission', asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  res.json({ submission: t ? await getSubmission(t.id) : null, team: t && { id: t.id, name: t.name, problem: t.problem, member_count: t.members.length },
    competition: { min_team_size: comp.min_team_size, submission_deadline: comp.submission_deadline, submission_open: submissionOpen(comp) } });
}));

router.put('/submission', validate(v.submission), asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  if (!t) throw new AppError(400, 'Create or join a team before submitting');
  if (!t.problem_id) throw new AppError(400, 'Select a problem statement first');
  if (!submissionOpen(comp)) throw new AppError(409, 'The submission deadline has passed or the competition is closed');
  const b = req.body; const existing = await getSubmission(t.id);
  if (existing && ['under_review', 'evaluated'].includes(existing.status)) throw new AppError(409, 'Evaluation has started; the submission is locked');
  if (b.submit) {
    if (t.members.length < comp.min_team_size) throw new AppError(400, `Your team needs at least ${comp.min_team_size} member(s) to submit`);
    if (b.description.length < 20) throw new AppError(400, 'Add a description of at least 20 characters');
    if (!b.githubUrl && !b.demoUrl && !(existing && existing.files.length)) throw new AppError(400, 'Add a GitHub link, demo link or upload a file');
  }
  const status = b.submit ? 'submitted' : (existing ? existing.status : 'draft');
  if (existing) {
    await pool.query('UPDATE submissions SET title=?,description=?,github_url=?,demo_url=?,problem_id=?,status=?,submitted_at=IF(?, COALESCE(submitted_at, UTC_TIMESTAMP()), submitted_at) WHERE id=?',
      [b.title, b.description, b.githubUrl, b.demoUrl, t.problem_id, status, b.submit ? 1 : 0, existing.id]);
  } else {
    await pool.query('INSERT INTO submissions (team_id,competition_id,problem_id,title,description,github_url,demo_url,status,submitted_at) VALUES (?,?,?,?,?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL))',
      [t.id, comp.id, t.problem_id, b.title, b.description, b.githubUrl, b.demoUrl, status, b.submit ? 1 : 0]);
  }
  await audit(req, b.submit ? 'SUBMISSION_SUBMIT' : 'SUBMISSION_SAVE', 'team', t.id);
  res.json({ submission: await getSubmission(t.id) });
}));

router.post('/submission/files', upload.array('files', 5), asyncHandler(async (req, res) => {
  const cleanup = () => (req.files || []).forEach((f) => fs.unlink(f.path, () => {}));
  try {
    const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
    if (!t) throw new AppError(400, 'Join a team first');
    if (!submissionOpen(comp)) throw new AppError(409, 'The submission deadline has passed');
    const sub = await getSubmission(t.id);
    if (!sub) throw new AppError(400, 'Save your project title and description first, then upload files');
    if (['under_review', 'evaluated'].includes(sub.status)) throw new AppError(409, 'The submission is locked');
    if (!req.files || !req.files.length) throw new AppError(400, 'Choose at least one file');
    if (sub.files.length + req.files.length > 10) throw new AppError(400, 'A submission can hold at most 10 files');
    await pool.query('INSERT INTO submission_files (submission_id,original_name,stored_name,mime_type,size_bytes,uploaded_by) VALUES ?',
      [req.files.map((f) => [sub.id, f.originalname.slice(0, 255), f.filename, f.mimetype, f.size, req.user.id])]);
    await audit(req, 'FILE_UPLOAD', 'submission', sub.id, { count: req.files.length });
    res.status(201).json({ submission: await getSubmission(t.id) });
  } catch (e) { cleanup(); throw e; }
}));

router.delete('/submission/files/:id', asyncHandler(async (req, res) => {
  const comp = await needCompetition(); const t = await myTeam(req.user.id, comp.id);
  if (!t) throw new AppError(404, 'No team');
  if (!submissionOpen(comp)) throw new AppError(409, 'The submission deadline has passed');
  const [[f]] = await pool.query('SELECT f.id,f.stored_name,s.status FROM submission_files f JOIN submissions s ON s.id=f.submission_id WHERE f.id=? AND s.team_id=?', [req.params.id, t.id]);
  if (!f) throw new AppError(404, 'File not found');
  if (['under_review', 'evaluated'].includes(f.status)) throw new AppError(409, 'The submission is locked');
  await pool.query('DELETE FROM submission_files WHERE id=?', [f.id]);
  fs.unlink(path.join(UPLOAD_DIR, f.stored_name), () => {});
  res.json({ ok: true });
}));

/* ---- results (only when published) ---- */
router.get('/results', asyncHandler(async (req, res) => {
  const comp = await needCompetition();
  if (!comp.results_published) return res.json({ published: false });
  const t = await myTeam(req.user.id, comp.id);
  const [[s]] = t ? await pool.query('SELECT id,title,final_score,rank_position FROM submissions WHERE team_id=?', [t.id]) : [[]];
  let breakdown = [], feedback = [];
  if (s) {
    [breakdown] = await pool.query(
      `SELECT c.name,c.max_score,ROUND(AVG(es.score),2) avg_score FROM evaluation_criteria c
       LEFT JOIN evaluation_scores es ON es.criterion_id=c.id AND es.evaluation_id IN (SELECT id FROM evaluations WHERE submission_id=? AND status='final')
       WHERE c.competition_id=? GROUP BY c.id ORDER BY c.sort_order,c.id`, [s.id, comp.id]);
    [feedback] = await pool.query("SELECT feedback FROM evaluations WHERE submission_id=? AND status='final' AND feedback IS NOT NULL", [s.id]);
  }
  const board = (await getLeaderboard(comp.id)).filter((r) => r.rank_position).map((r) => ({ rank: r.rank_position, team_name: r.team_name, project_title: r.project_title, final_score: r.final_score }));
  const [[{ total }]] = await pool.query("SELECT COUNT(*) total FROM submissions WHERE competition_id=? AND rank_position IS NOT NULL", [comp.id]);
  res.json({ published: true, competition: { title: comp.title, published_at: comp.published_at }, mine: s ? { ...s, total_ranked: total, breakdown, feedback: feedback.map((f) => f.feedback) } : null, leaderboard: board });
}));

module.exports = router;
