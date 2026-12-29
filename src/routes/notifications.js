'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (_req, res) => {
  const db = getDb();
  const items = db.prepare('SELECT * FROM notifications ORDER BY is_read ASC, id DESC LIMIT 30').all();
  const unreadCount = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0').get().c;
  res.json({ items, unreadCount });
});

router.post('/mark-all-read', (_req, res) => {
  getDb().prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
  res.json({ updated: true, unreadCount: 0 });
});

router.patch('/:id/read', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid notification ID.' });
  getDb().prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
  res.json({ updated: true, id });
});

module.exports = router;
