const router = require('express').Router();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { tx } = pool;
const { requireAuth } = require('../middleware/authMiddleware');
const { isAdmin } = require('../middleware/roleMiddleware');
const validate = require('../middleware/validate');
const v = require('../validators');
const { asyncHandler, AppError, paginate, like } = require('../utils/helpers');
const { audit, notify } = require('../utils/audit');
const { sendReport } = require('../utils/report');
const { recompute, getLeaderboard } = require('../services/scoring');

router.use(requireAuth, isAdmin);

const DEFAULT_CRITERIA = [
  ['Innovation', 'Originality and creativity of the idea', 20],
  ['Technical Implementation', 'Quality, architecture and completeness of the build', 30],
  ['Problem Solving', 'How well the solution addresses the problem statement', 20],
  ['Presentation', 'Clarity of communication and demo', 15],
  ['Practical Impact', 'Real-world usefulness and scalability', 15],
];

/* ---------------- Dashboard ---------------- */
router.get('/dashboard', asyncHandler(async (req, res) => {
  const [[counts]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM users WHERE role='participant') participants,
            (SELECT COUNT(*) FROM teams) teams,
            (SELECT COUNT(*) FROM users WHERE role='judge') judges,
            (SELECT COUNT(*) FROM problem_statements) problems,
            (SELECT COUNT(*) FROM submissions WHERE status<>'draft') submissions,
            (SELECT COUNT(*) FROM competitions) competitions,
            (SELECT COUNT(*) FROM judge_assignments) assignments,
            (SELECT COUNT(*) FROM evaluations WHERE status='final') evaluations_done`);
  const [recent] = await pool.query(
    `SELECT u.id,u.name,u.email,u.institution,u.created_at,
            (SELECT t.name FROM team_members tm JOIN teams t ON t.id=tm.team_id WHERE tm.user_id=u.id LIMIT 1) team_name
     FROM users u WHERE u.role='participant' ORDER BY u.created_at DESC, u.id DESC LIMIT 6`);
  const [regTrend] = await pool.query(
    `SELECT DATE_FORMAT(created_at,'%Y-%m-%d') d, COUNT(*) c FROM users
     WHERE role='participant' AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 14 DAY) GROUP BY d ORDER BY d`);
  const [subTrend] = await pool.query(
    `SELECT DATE_FORMAT(submitted_at,'%Y-%m-%d') d, COUNT(*) c FROM submissions
     WHERE submitted_at IS NOT NULL AND submitted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 14 DAY) GROUP BY d ORDER BY d`);
  const [statusDist] = await pool.query('SELECT status, COUNT(*) c FROM submissions GROUP BY status');
  const [perProblem] = await pool.query(
    `SELECT p.title, COUNT(t.id) teams FROM problem_statements p LEFT JOIN teams t ON t.problem_id=p.id
     GROUP BY p.id ORDER BY teams DESC LIMIT 6`);
  res.json({ counts, recent, regTrend, subTrend, statusDist, perProblem });
}));

/* ---------------- Users (participants / judges / admins) ---------------- */
router.get('/users', asyncHandler(async (req, res) => {
  const { page, limit, offset } = paginate(req);
  const w = [], p = [];
  if (req.query.role) { w.push('u.role=?'); p.push(req.query.role); }
  if (['active', 'inactive'].includes(req.query.status)) { w.push('u.is_active=?'); p.push(req.query.status === 'active' ? 1 : 0); }
  if (req.query.search) { w.push('(u.name LIKE ? OR u.email LIKE ? OR u.institution LIKE ?)'); const s = like(req.query.search); p.push(s, s, s); }
  const where = w.length ? `WHERE ${w.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM users u ${where}`, p);
  const [rows] = await pool.query(
    `SELECT u.id,u.name,u.email,u.role,u.phone,u.institution,u.is_active,u.created_at,
            (SELECT t.name FROM team_members tm JOIN teams t ON t.id=tm.team_id WHERE tm.user_id=u.id LIMIT 1) team_name,
            (SELECT COUNT(*) FROM judge_assignments ja WHERE ja.judge_id=u.id) assigned_count
     FROM users u ${where} ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?`, [...p, limit, offset]);
  res.json({ data: rows, pagination: { page, limit, total } });
}));

router.post('/users', validate(v.userCreate), asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, institution } = req.body;
  const [r] = await pool.query('INSERT INTO users (name,email,password_hash,role,phone,institution) VALUES (?,?,?,?,?,?)',
    [name, email, await bcrypt.hash(password, 12), role, phone, institution]).catch((e) => {
    if (e.code === 'ER_DUP_ENTRY') throw new AppError(409, 'Email is already registered'); throw e; });
  await audit(req, 'USER_CREATE', 'user', r.insertId, { email, role });
  res.status(201).json({ id: r.insertId });
}));

router.put('/users/:id', validate(v.userUpdate), asyncHandler(async (req, res) => {
  const id = +req.params.id; const { name, email, role, phone, institution, password } = req.body;
  if (id === req.user.id && role !== req.user.role) throw new AppError(400, 'You cannot change your own role');
  const [[ex]] = await pool.query('SELECT id FROM users WHERE id=?', [id]);
  if (!ex) throw new AppError(404, 'User not found');
  await pool.query('UPDATE users SET name=?,email=?,role=?,phone=?,institution=? WHERE id=?', [name, email, role, phone, institution, id]);
  if (password) await pool.query('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(password, 12), id]);
  await audit(req, 'USER_UPDATE', 'user', id, { email, role, passwordReset: !!password });
  res.json({ ok: true });
}));

router.patch('/users/:id/status', asyncHandler(async (req, res) => {
  const id = +req.params.id; const active = req.body.isActive ? 1 : 0;
  if (id === req.user.id) throw new AppError(400, 'You cannot deactivate your own account');
  const [r] = await pool.query('UPDATE users SET is_active=? WHERE id=?', [active, id]);
  if (!r.affectedRows) throw new AppError(404, 'User not found');
  await audit(req, active ? 'USER_ACTIVATE' : 'USER_DEACTIVATE', 'user', id);
  res.json({ ok: true });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  const id = +req.params.id;
  if (id === req.user.id) throw new AppError(400, 'You cannot delete your own account');
  const [r] = await pool.query('DELETE FROM users WHERE id=?', [id]);
  if (!r.affectedRows) throw new AppError(404, 'User not found');
  await audit(req, 'USER_DELETE', 'user', id);
  res.json({ ok: true });
}));

/* ---------------- Competitions & criteria ---------------- */
const compParams = (b) => [b.title, b.description, b.status || 'draft', b.startDate, b.endDate, b.registrationDeadline, b.submissionDeadline, b.minTeamSize, b.maxTeamSize];

router.get('/competitions', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.*, (SELECT COUNT(*) FROM teams WHERE competition_id=c.id) team_count,
            (SELECT COUNT(*) FROM submissions WHERE competition_id=c.id AND status<>'draft') submission_count,
            (SELECT COALESCE(SUM(max_score),0) FROM evaluation_criteria WHERE competition_id=c.id) total_marks
     FROM competitions c ORDER BY c.start_date DESC, c.id DESC`);
  res.json(rows);
}));

router.post('/competitions', validate(v.competition), asyncHandler(async (req, res) => {
  const id = await tx(async (c) => {
    const [r] = await c.query(
      `INSERT INTO competitions (title,description,status,start_date,end_date,registration_deadline,submission_deadline,min_team_size,max_team_size,created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?)`, [...compParams(req.body), req.user.id]);
    await c.query('INSERT INTO evaluation_criteria (competition_id,name,description,max_score,sort_order) VALUES ?',
      [DEFAULT_CRITERIA.map((d, i) => [r.insertId, d[0], d[1], d[2], i + 1])]);
    return r.insertId;
  });
  await audit(req, 'COMPETITION_CREATE', 'competition', id, { title: req.body.title });
  res.status(201).json({ id });
}));

router.put('/competitions/:id', validate(v.competition), asyncHandler(async (req, res) => {
  const [r] = await pool.query(
    `UPDATE competitions SET title=?,description=?,status=?,start_date=?,end_date=?,registration_deadline=?,submission_deadline=?,min_team_size=?,max_team_size=? WHERE id=?`,
    [...compParams(req.body), req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Competition not found');
  await audit(req, 'COMPETITION_UPDATE', 'competition', +req.params.id, { title: req.body.title, status: req.body.status });
  res.json({ ok: true });
}));

router.patch('/competitions/:id/status', validate(v.competitionStatus), asyncHandler(async (req, res) => {
  const [r] = await pool.query('UPDATE competitions SET status=? WHERE id=?', [req.body.status, req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Competition not found');
  await audit(req, 'COMPETITION_STATUS', 'competition', +req.params.id, { status: req.body.status });
  res.json({ ok: true });
}));

router.delete('/competitions/:id', asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM competitions WHERE id=?', [req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Competition not found');
  await audit(req, 'COMPETITION_DELETE', 'competition', +req.params.id);
  res.json({ ok: true });
}));

router.get('/criteria', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM evaluation_criteria WHERE competition_id=? ORDER BY sort_order, id', [req.query.competitionId || 0]);
  res.json(rows);
}));
router.post('/criteria', validate(v.criterion), asyncHandler(async (req, res) => {
  const b = req.body;
  const [r] = await pool.query('INSERT INTO evaluation_criteria (competition_id,name,description,max_score,sort_order) VALUES (?,?,?,?,?)',
    [b.competitionId, b.name, b.description, b.maxScore, b.sortOrder ?? 99]);
  await audit(req, 'CRITERION_CREATE', 'criterion', r.insertId, { name: b.name, max: b.maxScore });
  res.status(201).json({ id: r.insertId });
}));
router.put('/criteria/:id', validate(v.criterion), asyncHandler(async (req, res) => {
  const b = req.body; const id = +req.params.id;
  await tx(async (c) => {
    const [[over]] = await c.query('SELECT COUNT(*) n FROM evaluation_scores WHERE criterion_id=? AND score>?', [id, b.maxScore]);
    if (over.n > 0) throw new AppError(409, `${over.n} existing score(s) exceed the new maximum. Reopen those evaluations first.`);
    await c.query('UPDATE evaluation_criteria SET name=?,description=?,max_score=?,sort_order=? WHERE id=?', [b.name, b.description, b.maxScore, b.sortOrder ?? 99, id]);
    await recompute(c, b.competitionId);
  });
  await audit(req, 'CRITERION_UPDATE', 'criterion', id, { name: b.name, max: b.maxScore });
  res.json({ ok: true });
}));
router.delete('/criteria/:id', asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM evaluation_criteria WHERE id=?', [req.params.id]).catch((e) => {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') throw new AppError(409, 'This criterion already has scores and cannot be deleted'); throw e; });
  await audit(req, 'CRITERION_DELETE', 'criterion', +req.params.id);
  res.json({ ok: true });
}));

/* ---------------- Problem statements ---------------- */
router.get('/problems', asyncHandler(async (req, res) => {
  const w = [], p = [];
  if (req.query.competitionId) { w.push('p.competition_id=?'); p.push(req.query.competitionId); }
  const [rows] = await pool.query(
    `SELECT p.*, c.title competition_title, (SELECT COUNT(*) FROM teams t WHERE t.problem_id=p.id) team_count
     FROM problem_statements p JOIN competitions c ON c.id=p.competition_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY p.created_at DESC, p.id DESC`, p);
  res.json(rows);
}));
router.post('/problems', validate(v.problem), asyncHandler(async (req, res) => {
  const b = req.body;
  const [r] = await pool.query('INSERT INTO problem_statements (competition_id,title,description,category,difficulty,max_teams,is_active) VALUES (?,?,?,?,?,?,?)',
    [b.competitionId, b.title, b.description, b.category, b.difficulty, b.maxTeams, b.isActive === false ? 0 : 1]);
  await audit(req, 'PROBLEM_CREATE', 'problem', r.insertId, { title: b.title });
  res.status(201).json({ id: r.insertId });
}));
router.put('/problems/:id', validate(v.problem), asyncHandler(async (req, res) => {
  const b = req.body;
  const [r] = await pool.query('UPDATE problem_statements SET competition_id=?,title=?,description=?,category=?,difficulty=?,max_teams=?,is_active=? WHERE id=?',
    [b.competitionId, b.title, b.description, b.category, b.difficulty, b.maxTeams, b.isActive === false ? 0 : 1, req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Problem statement not found');
  await audit(req, 'PROBLEM_UPDATE', 'problem', +req.params.id, { title: b.title });
  res.json({ ok: true });
}));
router.delete('/problems/:id', asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM problem_statements WHERE id=?', [req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Problem statement not found');
  await audit(req, 'PROBLEM_DELETE', 'problem', +req.params.id);
  res.json({ ok: true });
}));

/* ---------------- Teams ---------------- */
router.get('/teams', asyncHandler(async (req, res) => {
  const w = [], p = [];
  if (req.query.competitionId) { w.push('t.competition_id=?'); p.push(req.query.competitionId); }
  const [rows] = await pool.query(
    `SELECT t.id,t.name,t.description,t.invite_code,t.created_at,t.competition_id,c.title competition_title,
            u.name leader_name, ps.title problem_title, s.status submission_status,
            (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id=t.id) member_count
     FROM teams t JOIN competitions c ON c.id=t.competition_id JOIN users u ON u.id=t.leader_id
     LEFT JOIN problem_statements ps ON ps.id=t.problem_id LEFT JOIN submissions s ON s.team_id=t.id
     ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY t.created_at DESC, t.id DESC`, p);
  res.json(rows);
}));
router.get('/teams/:id/members', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id,u.name,u.email,u.institution,tm.joined_at,(u.id=t.leader_id) is_leader
     FROM team_members tm JOIN users u ON u.id=tm.user_id JOIN teams t ON t.id=tm.team_id WHERE tm.team_id=? ORDER BY tm.joined_at`, [req.params.id]);
  res.json(rows);
}));
router.delete('/teams/:id', asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM teams WHERE id=?', [req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Team not found');
  await audit(req, 'TEAM_DELETE', 'team', +req.params.id);
  res.json({ ok: true });
}));

/* ---------------- Submissions ---------------- */
router.get('/submissions', asyncHandler(async (req, res) => {
  const w = ["s.status<>'draft'"], p = [];
  if (req.query.competitionId) { w.push('s.competition_id=?'); p.push(req.query.competitionId); }
  if (req.query.includeDrafts === '1') w.shift();
  const [rows] = await pool.query(
    `SELECT s.id,s.title,s.status,s.final_score,s.rank_position,s.submitted_at,s.competition_id,
            t.id team_id,t.name team_name, ps.title problem_title,
            (SELECT COUNT(*) FROM judge_assignments ja WHERE ja.submission_id=s.id) assigned_count,
            (SELECT COUNT(*) FROM evaluations e WHERE e.submission_id=s.id AND e.status='final') done_count
     FROM submissions s JOIN teams t ON t.id=s.team_id LEFT JOIN problem_statements ps ON ps.id=s.problem_id
     ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY s.submitted_at DESC, s.id DESC`, p);
  res.json(rows);
}));
router.get('/submissions/:id', asyncHandler(async (req, res) => {
  const [[s]] = await pool.query(
    `SELECT s.*, t.name team_name, ps.title problem_title FROM submissions s JOIN teams t ON t.id=s.team_id
     LEFT JOIN problem_statements ps ON ps.id=s.problem_id WHERE s.id=?`, [req.params.id]);
  if (!s) throw new AppError(404, 'Submission not found');
  const [files] = await pool.query('SELECT id,original_name,mime_type,size_bytes,uploaded_at FROM submission_files WHERE submission_id=?', [s.id]);
  const [judges] = await pool.query(
    `SELECT ja.id assignment_id, u.id judge_id, u.name judge_name, e.id evaluation_id, e.status evaluation_status, e.total_score
     FROM judge_assignments ja JOIN users u ON u.id=ja.judge_id
     LEFT JOIN evaluations e ON e.submission_id=ja.submission_id AND e.judge_id=ja.judge_id WHERE ja.submission_id=?`, [s.id]);
  res.json({ ...s, files, judges });
}));

/* ---------------- Judge assignments ---------------- */
router.get('/assignments', asyncHandler(async (req, res) => {
  const w = [], p = [];
  if (req.query.competitionId) { w.push('s.competition_id=?'); p.push(req.query.competitionId); }
  const [rows] = await pool.query(
    `SELECT ja.id, ja.assigned_at, u.id judge_id, u.name judge_name, s.id submission_id, s.title project_title, t.name team_name,
            e.status evaluation_status, e.total_score
     FROM judge_assignments ja JOIN users u ON u.id=ja.judge_id JOIN submissions s ON s.id=ja.submission_id JOIN teams t ON t.id=s.team_id
     LEFT JOIN evaluations e ON e.submission_id=ja.submission_id AND e.judge_id=ja.judge_id
     ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY ja.assigned_at DESC, ja.id DESC`, p);
  res.json(rows);
}));
router.post('/assignments', validate(v.assign), asyncHandler(async (req, res) => {
  const { judgeId, submissionIds } = req.body;
  const [[j]] = await pool.query("SELECT id,name FROM users WHERE id=? AND role='judge' AND is_active=1", [judgeId]);
  if (!j) throw new AppError(400, 'Selected user is not an active judge');
  const [subs] = await pool.query("SELECT id,competition_id FROM submissions WHERE id IN (?) AND status<>'draft'", [submissionIds]);
  if (!subs.length) throw new AppError(400, 'No eligible submissions selected');
  const [r] = await pool.query('INSERT IGNORE INTO judge_assignments (judge_id,submission_id,assigned_by) VALUES ?', [subs.map((s) => [judgeId, s.id, req.user.id])]);
  for (const cid of new Set(subs.map((s) => s.competition_id))) await tx((c) => recompute(c, cid));
  await notify(judgeId, 'New submissions assigned', `${r.affectedRows} submission(s) were assigned to you for evaluation.`);
  await audit(req, 'JUDGE_ASSIGN', 'judge', judgeId, { submissions: subs.map((s) => s.id), created: r.affectedRows });
  res.status(201).json({ created: r.affectedRows, skipped: subs.length - r.affectedRows });
}));
router.post('/assignments/auto', validate(v.autoAssign), asyncHandler(async (req, res) => {
  const { competitionId, judgesPerSubmission } = req.body;
  const [judges] = await pool.query("SELECT id FROM users WHERE role='judge' AND is_active=1 ORDER BY id");
  if (judges.length < judgesPerSubmission) throw new AppError(400, `Only ${judges.length} active judge(s) available`);
  const [subs] = await pool.query("SELECT id FROM submissions WHERE competition_id=? AND status<>'draft' ORDER BY id", [competitionId]);
  if (!subs.length) throw new AppError(400, 'No submitted projects to assign');
  const [load] = await pool.query(`SELECT judge_id, COUNT(*) n FROM judge_assignments GROUP BY judge_id`);
  const counts = new Map(judges.map((j) => [j.id, 0])); load.forEach((l) => counts.has(l.judge_id) && counts.set(l.judge_id, l.n));
  const [existing] = await pool.query('SELECT judge_id, submission_id FROM judge_assignments WHERE submission_id IN (?)', [subs.map((s) => s.id)]);
  const has = new Set(existing.map((e) => `${e.judge_id}:${e.submission_id}`)); const rows = [];
  for (const s of subs) {
    const cur = existing.filter((e) => e.submission_id === s.id).length;
    const pick = [...counts.entries()].filter(([jid]) => !has.has(`${jid}:${s.id}`)).sort((a, b) => a[1] - b[1]).slice(0, Math.max(0, judgesPerSubmission - cur));
    pick.forEach(([jid]) => { rows.push([jid, s.id, req.user.id]); counts.set(jid, counts.get(jid) + 1); });
  }
  if (rows.length) await pool.query('INSERT IGNORE INTO judge_assignments (judge_id,submission_id,assigned_by) VALUES ?', [rows]);
  await tx((c) => recompute(c, competitionId));
  await notify([...new Set(rows.map((r) => r[0]))], 'New submissions assigned', 'The organiser distributed new submissions to you.');
  await audit(req, 'JUDGE_AUTO_ASSIGN', 'competition', competitionId, { created: rows.length, judgesPerSubmission });
  res.status(201).json({ created: rows.length });
}));
router.delete('/assignments/:id', asyncHandler(async (req, res) => {
  await tx(async (c) => {
    const [[a]] = await c.query('SELECT ja.*, s.competition_id FROM judge_assignments ja JOIN submissions s ON s.id=ja.submission_id WHERE ja.id=? FOR UPDATE', [req.params.id]);
    if (!a) throw new AppError(404, 'Assignment not found');
    const [[e]] = await c.query('SELECT id,status FROM evaluations WHERE submission_id=? AND judge_id=?', [a.submission_id, a.judge_id]);
    if (e && e.status === 'final') throw new AppError(409, 'This judge already finalized an evaluation. Reopen it before removing the assignment.');
    if (e) await c.query('DELETE FROM evaluations WHERE id=?', [e.id]);
    await c.query('DELETE FROM judge_assignments WHERE id=?', [a.id]);
    await recompute(c, a.competition_id);
  });
  await audit(req, 'JUDGE_UNASSIGN', 'assignment', +req.params.id);
  res.json({ ok: true });
}));

/* ---------------- Evaluations ---------------- */
router.get('/evaluations', asyncHandler(async (req, res) => {
  const w = [], p = [];
  if (req.query.competitionId) { w.push('s.competition_id=?'); p.push(req.query.competitionId); }
  const [rows] = await pool.query(
    `SELECT e.id,e.status,e.total_score,e.feedback,e.updated_at,u.name judge_name,t.name team_name,s.title project_title,s.id submission_id
     FROM evaluations e JOIN users u ON u.id=e.judge_id JOIN submissions s ON s.id=e.submission_id JOIN teams t ON t.id=s.team_id
     ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY e.updated_at DESC, e.id DESC`, p);
  res.json(rows);
}));
router.get('/evaluations/:id', asyncHandler(async (req, res) => {
  const [[e]] = await pool.query(
    `SELECT e.*, u.name judge_name, t.name team_name, s.title project_title FROM evaluations e JOIN users u ON u.id=e.judge_id
     JOIN submissions s ON s.id=e.submission_id JOIN teams t ON t.id=s.team_id WHERE e.id=?`, [req.params.id]);
  if (!e) throw new AppError(404, 'Evaluation not found');
  const [scores] = await pool.query(
    `SELECT c.id criterion_id,c.name,c.max_score,es.score,es.comment FROM evaluation_scores es JOIN evaluation_criteria c ON c.id=es.criterion_id
     WHERE es.evaluation_id=? ORDER BY c.sort_order,c.id`, [e.id]);
  res.json({ ...e, scores });
}));
router.patch('/evaluations/:id/reopen', asyncHandler(async (req, res) => {
  await tx(async (c) => {
    const [[e]] = await c.query('SELECT e.id, s.competition_id, comp.results_published FROM evaluations e JOIN submissions s ON s.id=e.submission_id JOIN competitions comp ON comp.id=s.competition_id WHERE e.id=? FOR UPDATE', [req.params.id]);
    if (!e) throw new AppError(404, 'Evaluation not found');
    if (e.results_published) throw new AppError(409, 'Unpublish results before reopening evaluations');
    await c.query("UPDATE evaluations SET status='draft', submitted_at=NULL WHERE id=?", [e.id]);
    await recompute(c, e.competition_id);
  });
  await audit(req, 'EVALUATION_REOPEN', 'evaluation', +req.params.id);
  res.json({ ok: true });
}));

/* ---------------- Leaderboard, publishing ---------------- */
router.get('/leaderboard', asyncHandler(async (req, res) => {
  if (!req.query.competitionId) throw new AppError(400, 'competitionId is required');
  const [[comp]] = await pool.query('SELECT id,title,results_published,published_at FROM competitions WHERE id=?', [req.query.competitionId]);
  if (!comp) throw new AppError(404, 'Competition not found');
  res.json({ competition: comp, rows: await getLeaderboard(comp.id) });
}));
router.post('/competitions/:id/publish', asyncHandler(async (req, res) => {
  const cid = +req.params.id; let teamUsers;
  await tx(async (c) => {
    const [[comp]] = await c.query('SELECT id FROM competitions WHERE id=? FOR UPDATE', [cid]);
    if (!comp) throw new AppError(404, 'Competition not found');
    await recompute(c, cid);
    const [[{ ranked }]] = await c.query("SELECT COUNT(*) ranked FROM submissions WHERE competition_id=? AND rank_position IS NOT NULL", [cid]);
    if (!ranked) throw new AppError(400, 'No finalized evaluations yet. Nothing to publish.');
    await c.query("UPDATE competitions SET results_published=1, published_at=UTC_TIMESTAMP(), status='completed' WHERE id=?", [cid]);
    [teamUsers] = await c.query('SELECT user_id FROM team_members WHERE competition_id=?', [cid]);
  });
  await notify(teamUsers.map((u) => u.user_id), 'Results are live', 'Final results have been published. Open Results to see your rank.');
  await audit(req, 'RESULTS_PUBLISH', 'competition', cid);
  res.json({ ok: true });
}));
router.post('/competitions/:id/unpublish', asyncHandler(async (req, res) => {
  const [r] = await pool.query("UPDATE competitions SET results_published=0, published_at=NULL, status='judging' WHERE id=?", [req.params.id]);
  if (!r.affectedRows) throw new AppError(404, 'Competition not found');
  await audit(req, 'RESULTS_UNPUBLISH', 'competition', +req.params.id);
  res.json({ ok: true });
}));

/* ---------------- Exports (CSV / PDF) ---------------- */
router.get('/export/:report', asyncHandler(async (req, res) => {
  const format = req.query.format === 'pdf' ? 'pdf' : 'csv';
  const cid = +req.query.competitionId;
  if (!cid) throw new AppError(400, 'competitionId is required');
  const [[comp]] = await pool.query('SELECT title FROM competitions WHERE id=?', [cid]);
  if (!comp) throw new AppError(404, 'Competition not found');
  const base = { format, subtitle: comp.title };
  const report = req.params.report;
  if (report === 'participants') {
    const [rows] = await pool.query(
      `SELECT u.name,u.email,u.phone,u.institution,t.name team,IF(t.leader_id=u.id,'Leader','Member') team_role,u.created_at registered
       FROM team_members tm JOIN users u ON u.id=tm.user_id JOIN teams t ON t.id=tm.team_id WHERE tm.competition_id=? ORDER BY t.name,u.name`, [cid]);
    sendReport(res, { ...base, filename: 'participants', title: 'Participant list', rows,
      columns: [{ key: 'name', label: 'Name', w: 2 }, { key: 'email', label: 'Email', w: 3 }, { key: 'phone', label: 'Phone' }, { key: 'institution', label: 'Institution', w: 2 }, { key: 'team', label: 'Team', w: 2 }, { key: 'team_role', label: 'Role' }] });
  } else if (report === 'scores') {
    const [crit] = await pool.query('SELECT id,name FROM evaluation_criteria WHERE competition_id=? ORDER BY sort_order,id', [cid]);
    const [evals] = await pool.query(
      `SELECT e.id,e.status,e.total_score,t.name team,s.title project,u.name judge FROM evaluations e JOIN submissions s ON s.id=e.submission_id
       JOIN teams t ON t.id=s.team_id JOIN users u ON u.id=e.judge_id WHERE s.competition_id=? ORDER BY t.name,u.name`, [cid]);
    const [sc] = await pool.query('SELECT es.evaluation_id,es.criterion_id,es.score FROM evaluation_scores es JOIN evaluations e ON e.id=es.evaluation_id JOIN submissions s ON s.id=e.submission_id WHERE s.competition_id=?', [cid]);
    const map = new Map(sc.map((x) => [`${x.evaluation_id}:${x.criterion_id}`, x.score]));
    const rows = evals.map((e) => { const r = { team: e.team, project: e.project, judge: e.judge, status: e.status, total: e.total_score }; crit.forEach((c) => { r[`c${c.id}`] = map.get(`${e.id}:${c.id}`) ?? ''; }); return r; });
    sendReport(res, { ...base, filename: 'score-sheet', title: 'Judge score sheet', rows,
      columns: [{ key: 'team', label: 'Team', w: 2 }, { key: 'project', label: 'Project', w: 2 }, { key: 'judge', label: 'Judge', w: 2 }, ...crit.map((c) => ({ key: `c${c.id}`, label: c.name })), { key: 'total', label: 'Total' }, { key: 'status', label: 'Status' }] });
  } else if (report === 'results') {
    const rows = (await getLeaderboard(cid)).map((r) => ({ rank: r.rank_position ?? '-', team: r.team_name, project: r.project_title, problem: r.problem_title, judges: r.judges_count, score: r.final_score ?? '-' }));
    sendReport(res, { ...base, filename: 'final-results', title: 'Final results', rows,
      columns: [{ key: 'rank', label: 'Rank', w: 0.6 }, { key: 'team', label: 'Team', w: 2 }, { key: 'project', label: 'Project', w: 3 }, { key: 'problem', label: 'Problem statement', w: 3 }, { key: 'judges', label: 'Judges', w: 0.7 }, { key: 'score', label: 'Avg score', w: 1 }] });
  } else throw new AppError(404, 'Unknown report');
  await audit(req, 'EXPORT', 'competition', cid, { report, format });
}));

/* ---------------- Audit logs ---------------- */
router.get('/audit-logs', asyncHandler(async (req, res) => {
  const { page, limit, offset } = paginate(req, 50);
  const w = [], p = [];
  if (req.query.action) { w.push('a.action=?'); p.push(req.query.action); }
  if (req.query.search) { w.push('(a.action LIKE ? OR u.name LIKE ? OR a.details LIKE ?)'); const s = like(req.query.search); p.push(s, s, s); }
  const where = w.length ? `WHERE ${w.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ${where}`, p);
  const [rows] = await pool.query(
    `SELECT a.id,a.action,a.entity_type,a.entity_id,a.details,a.ip_address,a.created_at,u.name user_name,u.role user_role
     FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ${where} ORDER BY a.id DESC LIMIT ? OFFSET ?`, [...p, limit, offset]);
  res.json({ data: rows, pagination: { page, limit, total } });
}));

module.exports = router;
