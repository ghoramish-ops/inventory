'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Load dotenv if installed, otherwise parse .env safely without external deps
try {
  require('dotenv').config();
} catch (_) {
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

const ROOT_DIR = path.resolve(__dirname, '..');

const config = {
  rootDir: ROOT_DIR,
  publicDir: path.join(ROOT_DIR, 'public'),
  port: Math.max(1, Math.min(65535, Number(process.env.PORT) || 3456)),
  host: process.env.HOST || '127.0.0.1',
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: path.resolve(ROOT_DIR, process.env.DB_PATH || './data/horalo.db'),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 300,
  csrfHeaderName: (process.env.CSRF_HEADER_NAME || 'x-csrf-token').toLowerCase(),
  maxBodyBytes: 1024 * 1024, // 1 MB request size limit
  logLevel: process.env.LOG_LEVEL || 'info'
};

module.exports = config;
