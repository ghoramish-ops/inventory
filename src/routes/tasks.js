'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { validateTask, parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { assignee_id, project_id, priority, column_status, q } = req.query;
  const where = [];
  const params = [];

  if (assignee_id && parsePositiveInt(assignee_id)) { where.push('t.assignee_id = ?'); params.push(Number(assignee_id)); }
  if (project_id && parsePositiveInt(project_id)) { where.push('t.project_id = ?'); params.push(Number(project_id)); }
  if (priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority)) { where.push('t.priority = ?'); params.push(priority); }
  if (column_status && ['To do', 'In progress', 'Review', 'Done'].includes(column_status)) { where.push('t.column_status = ?'); params.push(column_status); }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(t.title LIKE ? OR p.name LIKE ? OR e.name LIKE ?)');
    params.push(like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT t.*, p.name AS project_name, p.color AS project_color,
           e.name AS assignee_name, e.initials AS assignee_initials, e.avatar_color AS assignee_color
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN employees e ON e.id = t.assignee_id
    ${whereSql}
    ORDER BY t.sort_order ASC, t.id DESC
  `).all(...params);

  res.json({ items });
});

router.post('/', (req, res) => {
  const check = validateTask(req.body);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  const db = getDb();
  const info = db.prepare(`
    INSERT INTO tasks (title, project_id, assignee_id, column_status, priority, estimate_hours, due_date, description, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(d.title, d.project_id, d.assignee_id, d.column_status, d.priority, d.estimate_hours, d.due_date, d.description);
  const record = db.prepare(`
    SELECT t.*, p.name AS project_name, p.color AS project_color,
           e.name AS assignee_name, e.initials AS assignee_initials, e.avatar_color AS assignee_color
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN employees e ON e.id = t.assignee_id
    WHERE t.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json(record);
});

router.patch('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid task ID.' });
  const db = getDb();
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Task not found.' });

  const merged = { ...existing, ...req.body };
  const check = validateTask(merged, true);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  db.prepare(`
    UPDATE tasks
    SET title = ?, project_id = ?, assignee_id = ?, column_status = ?, priority = ?,
        estimate_hours = ?, due_date = ?, description = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(d.title, d.project_id, d.assignee_id, d.column_status, d.priority, d.estimate_hours, d.due_date, d.description, id);
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid task ID.' });
  const info = getDb().prepare('DELETE FROM tasks WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Task not found.' });
  res.json({ deleted: true, id });
});

module.exports = router;
