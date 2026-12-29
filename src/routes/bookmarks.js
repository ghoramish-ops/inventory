'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { cleanStr, parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (_req, res) => {
  const items = getDb().prepare('SELECT * FROM bookmarks ORDER BY id DESC').all();
  res.json({ items });
});

router.post('/', (req, res) => {
  const entityType = cleanStr(req.body.entity_type || 'page', 20);
  const entityId = cleanStr(String(req.body.entity_id || ''), 60);
  const label = cleanStr(req.body.label || '', 120);
  const route = cleanStr(req.body.route || '/dashboard', 120);
  if (!['page', 'project', 'employee', 'task'].includes(entityType) || !entityId || !label) {
    return res.status(400).json({ error: 'Valid bookmark type, entity_id, and label are required.' });
  }
  const db = getDb();
  db.prepare(`
    INSERT OR IGNORE INTO bookmarks (entity_type, entity_id, label, route)
    VALUES (?, ?, ?, ?)
  `).run(entityType, entityId, label, route);
  const row = db.prepare('SELECT * FROM bookmarks WHERE entity_type = ? AND entity_id = ?').get(entityType, entityId);
  res.status(201).json(row);
});

router.delete('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid bookmark ID.' });
  getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

module.exports = router;
