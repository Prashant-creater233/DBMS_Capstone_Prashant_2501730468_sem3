const crypto = require('crypto');

class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const genInviteCode = () => crypto.randomBytes(5).toString('hex').toUpperCase().slice(0, 8);
const paginate = (req, def = 20) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || def));
  return { page, limit, offset: (page - 1) * limit };
};
const like = (s) => `%${String(s).replace(/[\\%_]/g, '\\$&')}%`;

module.exports = { AppError, asyncHandler, genInviteCode, paginate, like };
