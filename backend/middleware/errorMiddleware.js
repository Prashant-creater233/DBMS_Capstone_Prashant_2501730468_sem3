const { ZodError } = require('zod');
const multer = require('multer');
const isProd = process.env.NODE_ENV === 'production';

exports.notFound = (req, res) => res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} not found` });

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Please fix the highlighted fields',
      errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be 10 MB or smaller' : err.message;
    return res.status(400).json({ message: msg });
  }
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with the same unique value already exists' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'This record is in use by other data. Deactivate it instead of deleting.' });
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return res.status(400).json({ message: 'A value violates a database constraint' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 && isProd ? 'Internal server error' : err.message,
    ...(err.details ? { errors: err.details } : {}),
  });
};
