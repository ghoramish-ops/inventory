'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { seedDatabase } = require('../database/seed');
const { cleanStr, EMAIL_RE } = require('../services/validation');

const router = express.Router();

const ALLOWED_KEYS = new Set([
  'profile_name', 'profile_title', 'profile_email', 'profile_phone',
  'workspace_name', 'workspace_timezone', 'workspace_week_start', 'workspace_workday_hours',
  'notif_approvals', 'notif_leave', 'notif_budget', 'notif_digest',
  'theme', 'palette', 'bg_preset', 'accent_custom', 'accent2_custom',
  'heading_font', 'text_scale', 'radius', 'density', 'style_mode', 'motion', 'glow', 'focus_ring'
]);

router.get('/', (_req, res) => {
  const rows = getDb().prepare('SELECT key, value FROM workspace_settings').all();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

router.put('/', (req, res) => {
  const body = req.body || {};
  const errors = {};
  if (body.profile_name !== undefined && cleanStr(body.profile_name, 120).length < 2) {
    errors.profile_name = 'Full name must be at least 2 characters.';
  }
  if (body.profile_email !== undefined && !EMAIL_RE.test(cleanStr(body.profile_email, 160))) {
    errors.profile_email = 'Please enter a valid work email address.';
  }
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: 'Validation failed.', errors });
  }

  const db = getDb();
  const upsert = db.prepare(`
    INSERT INTO workspace_settings (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  for (const [k, v] of Object.entries(body)) {
    if (!ALLOWED_KEYS.has(k)) continue;
    upsert.run(k, String(v).slice(0, 200));
  }
  const rows = db.prepare('SELECT key, value FROM workspace_settings').all();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

router.post('/reset-demo', (_req, res) => {
  const result = seedDatabase(true);
  res.json({ reset: true, ...result });
});

module.exports = router;
