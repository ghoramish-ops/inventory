'use strict';

const path = require('node:path');
const express = require('./src/utils/httpCompat');
const config = require('./src/config');
const { getDb } = require('./src/database/db');
const { seedDatabase } = require('./src/database/seed');
const { securityHeaders } = require('./src/middleware/security');
const { rateLimiter } = require('./src/middleware/rateLimit');
const { csrfProtection, issueCsrfToken, getCookieToken } = require('./src/middleware/csrf');
const { notFoundHandler, errorHandler } = require('./src/middleware/errors');

const db = getDb();
const seedResult = seedDatabase(false);

const app = express();
app.disable('x-powered-by');

try {
  const cookieParser = require('cookie-parser');
  app.use(cookieParser());
} catch (_) {}

app.use(securityHeaders);
app.use(express.json({ limit: '1mb' }));
app.use(rateLimiter);
app.use(csrfProtection);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'horalo-clone',
    reference: 'coravie-pro',
    loginRequired: false,
    dbDriver: db.driver,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/csrf-token', (req, res) => {
  const existing = getCookieToken(req);
  const token = existing || issueCsrfToken(res);
  res.json({ csrfToken: token });
});

app.use('/api', require('./src/routes/salon'));
app.use(express.static(config.publicDir));

const SPA_ROUTES = [
  '/',
  '/dashboard',
  '/stations',
  '/calendar',
  '/appointments',
  '/clients',
  '/clients/winback',
  '/memberships',
  '/services',
  '/staff',
  '/checkout',
  '/inventory',
  '/financials',
  '/reports',
  '/settings',
  '/settings/appearance'
];

const indexHtml = path.join(config.publicDir, 'index.html');
for (const route of SPA_ROUTES) {
  app.get(route, (_req, res) => res.sendFile(indexHtml));
}

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  const server = app.listen(config.port, config.host, () => {
    console.log(`[horalo-clone] Coravie clone listening on http://${config.host}:${config.port}`);
    console.log(`[horalo-clone] DB driver: ${db.driver} | Seeded: ${seedResult.seeded} (${seedResult.clients} clients)`);
    console.log('[horalo-clone] Mode: Login-free direct access');
  });
  const shutdown = () => server.close(() => { db.close(); process.exit(0); });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
