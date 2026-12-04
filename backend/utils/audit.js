const pool = require('../config/db');

/** Records an audit entry. Never throws: auditing must not break the request. */
async function audit(req, action, entityType, entityId, details) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?,?,?,?,?,?)',
      [req.user?.id || null, action, entityType || null, entityId || null, details ? JSON.stringify(details) : null, req.ip]
    );
  } catch (e) {
    console.error('audit failed:', e.message);
  }
}

async function notify(userIds, title, message, conn = pool) {
  const ids = [].concat(userIds).filter(Boolean);
  if (!ids.length) return;
  await conn.query('INSERT INTO notifications (user_id, title, message) VALUES ?', [ids.map((id) => [id, title, message])]);
}

module.exports = { audit, notify };
