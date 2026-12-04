const crypto = require('crypto');
const pool = require('../config/db');
const { COOKIE_NAME, clearOptions } = require('../config/session');

/**
 * Verifies the server-side session AND re-reads the user from MySQL, so the role and
 * active flag always come from the database, never from the client or a stale session.
 */
async function requireAuth(req, res, next) {
  try {
    const uid = req.session && req.session.userId;
    if (!uid) return res.status(401).json({ message: 'Please sign in to continue', code: 'UNAUTHENTICATED' });
    const [rows] = await pool.query(
      'SELECT id, name, email, role, phone, institution, bio, is_active, created_at FROM users WHERE id = ?', [uid]);
    const user = rows[0];
    if (!user || !user.is_active) {
      return req.session.destroy(() => {
        res.clearCookie(COOKIE_NAME, clearOptions);
        res.status(401).json({ message: 'Your session is no longer valid', code: 'SESSION_INVALID' });
      });
    }
    req.user = user;
    next();
  } catch (e) { next(e); }
}

/** CSRF defence for cookie auth: mutating requests must echo the per-session token in X-CSRF-Token. */
function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = req.get('x-csrf-token');
  const expected = req.session && req.session.csrfToken;
  const ok = sent && expected && sent.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected));
  if (!ok) return res.status(403).json({ message: 'Invalid or missing CSRF token', code: 'CSRF' });
  next();
}

module.exports = { requireAuth, csrfProtection };
