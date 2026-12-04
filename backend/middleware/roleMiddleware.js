const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have permission to do this', code: 'FORBIDDEN' });
  }
  next();
};
module.exports = {
  requireRole,
  isAdmin: requireRole('admin'),
  isJudge: requireRole('judge'),
  isParticipant: requireRole('participant'),
};
