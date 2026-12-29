'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { validateProject, parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { status, q } = req.query;
  const where = [];
  const params = [];
  if (status && ['Active', 'Paused', 'Completed'].includes(status)) {
    where.push('p.status = ?');
    params.push(status);
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(p.name LIKE ? OR p.client LIKE ?)');
    params.push(like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT p.*, e.name AS lead_name, e.initials AS lead_initials, e.avatar_color AS lead_color
    FROM projects p
    LEFT JOIN employees e ON e.id = p.lead_employee_id
    ${whereSql}
    ORDER BY p.tracked_hours DESC
  `).all(...params);

  const countsRow = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active,
      SUM(CASE WHEN status = 'Paused' THEN 1 ELSE 0 END) AS paused,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
    FROM projects
  `).get();

  res.json({ items, counts: countsRow });
});

router.get('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid project ID.' });
  const row = getDb().prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Project not found.' });
  res.json(row);
});

router.post('/', (req, res) => {
  const check = validateProject(req.body);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  const db = getDb();
  const info = db.prepare(`
    INSERT INTO projects (name, client, color, status, budget_hours, tracked_hours, lead_employee_id, due_date, description)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(d.name, d.client, d.color, d.status, d.budget_hours, d.lead_employee_id, d.due_date, d.description);
  res.status(201).json(db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid));
});

router.patch('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid project ID.' });
  const db = getDb();
  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Project not found.' });
  const merged = { ...existing, ...req.body };
  const check = validateProject(merged, true);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  db.prepare(`
    UPDATE projects
    SET name = ?, client = ?, color = ?, status = ?, budget_hours = ?, lead_employee_id = ?, due_date = ?, description = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(d.name, d.client, d.color, d.status, d.budget_hours, d.lead_employee_id, d.due_date, d.description, id);
  res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid project ID.' });
  const info = getDb().prepare('DELETE FROM projects WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Project not found.' });
  res.json({ deleted: true, id });
});

module.exports = router;
