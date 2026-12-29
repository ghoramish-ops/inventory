'use strict';

function notFoundHandler(req, res) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  res.status(404).json({ error: 'Resource not found.' });
}

function errorHandler(err, req, res, _next) {
  const status = Number(err.status || err.statusCode) || 500;
  const isClientErr = status >= 400 && status < 500;

  if (!isClientErr) {
    console.error(`[horalo-error] ${req.method} ${req.path}:`, err.message);
  }

  const safeMessage = isClientErr
    ? (err.message || 'Bad request.')
    : 'An unexpected server error occurred.';

  if (res.headersSent) return;
  res.status(status).json({ error: safeMessage });
}

module.exports = { notFoundHandler, errorHandler };
