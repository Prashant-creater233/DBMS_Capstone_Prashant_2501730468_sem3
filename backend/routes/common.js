const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/authMiddleware');
const { asyncHandler, AppError } = require('../utils/helpers');

router.use(requireAuth);

router.get('/notifications', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id,title,message,is_read,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC, id DESC LIMIT 20', [req.user.id]);
  const [[{ unread }]] = await pool.query('SELECT COUNT(*) unread FROM notifications WHERE user_id=? AND is_read=0', [req.user.id]);
  res.json({ items: rows, unread });
}));
router.post('/notifications/read', asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
  res.json({ ok: true });
}));

// Authorised file download: admin, assigned judge, or member of the owning team.
router.get('/files/:id', asyncHandler(async (req, res) => {
  const [[f]] = await pool.query(
    `SELECT f.*, s.team_id FROM submission_files f JOIN submissions s ON s.id=f.submission_id WHERE f.id=?`, [req.params.id]);
  if (!f) throw new AppError(404, 'File not found');
  let allowed = req.user.role === 'admin';
  if (req.user.role === 'judge') {
    const [r] = await pool.query('SELECT 1 FROM judge_assignments WHERE judge_id=? AND submission_id=?', [req.user.id, f.submission_id]);
    allowed = r.length > 0;
  } else if (req.user.role === 'participant') {
    const [r] = await pool.query('SELECT 1 FROM team_members WHERE user_id=? AND team_id=?', [req.user.id, f.team_id]);
    allowed = r.length > 0;
  }
  if (!allowed) throw new AppError(403, 'You do not have access to this file');
  const full = path.resolve(process.env.UPLOAD_DIR || './uploads', f.stored_name);
  if (!fs.existsSync(full)) throw new AppError(410, 'File is no longer available on the server');
  res.download(full, f.original_name);
}));

module.exports = router;
