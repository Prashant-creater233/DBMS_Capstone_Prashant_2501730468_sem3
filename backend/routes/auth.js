const router = require('express').Router();
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const pool = require('../config/db');
const { COOKIE_NAME, clearOptions } = require('../config/session');
const { asyncHandler, AppError } = require('../utils/helpers');
const { audit } = require('../utils/audit');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/authMiddleware');
const v = require('../validators');

const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-1', 10);
const newToken = () => crypto.randomBytes(32).toString('hex');

// Regenerates the session ID (prevents session fixation) and stores the user + a fresh CSRF token.
const startSession = (req, user) => new Promise((resolve, reject) => {
  req.session.regenerate((err) => {
    if (err) return reject(err);
    req.session.userId = user.id;
    req.session.role = user.role;
    req.session.csrfToken = newToken();
    req.session.save((e) => (e ? reject(e) : resolve(req.session.csrfToken)));
  });
});
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone, institution: u.institution, bio: u.bio, created_at: u.created_at });

router.get('/csrf', (req, res) => {
  if (!req.session.csrfToken) req.session.csrfToken = newToken();
  res.json({ csrfToken: req.session.csrfToken });
});

router.post('/register', validate(v.register), asyncHandler(async (req, res) => {
  const { name, email, password, phone, institution } = req.body;
  const hash = await bcrypt.hash(password, 12);
  let result;
  try {
    [result] = await pool.query(
      "INSERT INTO users (name,email,password_hash,role,phone,institution) VALUES (?,?,?,'participant',?,?)",
      [name, email, hash, phone, institution]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new AppError(409, 'An account with this email already exists');
    throw e;
  }
  const user = { id: result.insertId, name, email, role: 'participant', phone, institution, bio: null };
  const csrfToken = await startSession(req, user);
  req.user = user; await audit(req, 'REGISTER', 'user', user.id);
  res.status(201).json({ user: publicUser(user), csrfToken });
}));

router.post('/login', validate(v.login), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw new AppError(401, 'Incorrect email or password');
  if (!user.is_active) throw new AppError(403, 'This account is deactivated. Contact the organiser.');
  const csrfToken = await startSession(req, user);
  req.user = user; await audit(req, 'LOGIN', 'user', user.id);
  res.json({ user: publicUser(user), csrfToken });
}));

router.get('/me', requireAuth, (req, res) => {
  if (!req.session.csrfToken) req.session.csrfToken = newToken();
  res.json({ user: publicUser(req.user), csrfToken: req.session.csrfToken });
});

router.post('/logout', asyncHandler(async (req, res) => {
  if (req.session && req.session.userId) { req.user = { id: req.session.userId }; await audit(req, 'LOGOUT', 'user', req.session.userId); }
  req.session.destroy((err) => {
    res.clearCookie(COOKIE_NAME, clearOptions);
    if (err) return res.status(500).json({ message: 'Could not end session' });
    res.json({ message: 'Signed out' });
  });
}));

router.put('/profile', requireAuth, validate(v.profile), asyncHandler(async (req, res) => {
  const { name, phone, institution, bio } = req.body;
  await pool.query('UPDATE users SET name=?, phone=?, institution=?, bio=? WHERE id=?', [name, phone, institution, bio, req.user.id]);
  const [[u]] = await pool.query('SELECT * FROM users WHERE id=?', [req.user.id]);
  res.json({ user: publicUser(u) });
}));

router.put('/password', requireAuth, validate(v.changePassword), asyncHandler(async (req, res) => {
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
  if (!(await bcrypt.compare(req.body.currentPassword, u.password_hash))) throw new AppError(400, 'Current password is incorrect');
  await pool.query('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(req.body.newPassword, 12), req.user.id]);
  await audit(req, 'PASSWORD_CHANGE', 'user', req.user.id);
  res.json({ message: 'Password updated' });
}));

module.exports = router;
