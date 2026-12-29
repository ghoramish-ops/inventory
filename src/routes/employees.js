'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { validateEmployee, parsePositiveInt } = require('../services/validation');

const router = express.Router();

function makeInitials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || 'NA';
}

router.get('/', (req, res) => {
  const db = getDb();
  const { q, team, sort = 'name', order = 'asc', page = '1', limit = '50' } = req.query;
  const where = ['is_active = 1'];
  const params = [];

  if (team && team !== 'All teams') {
    where.push('team = ?');
    params.push(String(team));
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(name LIKE ? OR title LIKE ? OR email LIKE ? OR team LIKE ?)');
    params.push(like, like, like, like);
  }

  const sortCol = {
    name: 'name',
    team: 'team',
    hours_today: 'hours_today',
    hours_period: 'hours_period',
    status: 'status'
  }[sort] || 'name';
  const dir = String(order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(limit) || 50));
  const offset = (pageNum - 1) * pageSize;

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) AS c FROM employees ${whereSql}`).get(...params).c;
  const items = db.prepare(`SELECT * FROM employees ${whereSql} ORDER BY ${sortCol} ${dir} LIMIT ? OFFSET ?`).all(...params, pageSize, offset);
  const teams = db.prepare('SELECT team, COUNT(*) AS count FROM employees WHERE is_active = 1 GROUP BY team ORDER BY team').all();

  res.json({ items, total, page: pageNum, limit: pageSize, teams });
});

router.get('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid employee ID.' });
  const row = getDb().prepare('SELECT * FROM employees WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Employee not found.' });
  res.json(row);
});

router.post('/', (req, res) => {
  const check = validateEmployee(req.body);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  const db = getDb();
  const existing = db.prepare('SELECT id FROM employees WHERE email = ?').get(d.email);
  if (existing) {
    return res.status(400).json({ error: 'Validation failed.', errors: { email: 'An employee with this email already exists.' } });
  }
  const palette = ['#1f4a3a', '#1c3d63', '#8b3a20', '#5e430f', '#3c6e71', '#4a5568'];
  const color = palette[Math.floor(Math.random() * palette.length)];
  const info = db.prepare(`
    INSERT INTO employees (name, title, team, location, email, phone, status, avatar_color, initials, hours_today, hours_period)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
  `).run(d.name, d.title, d.team, d.location, d.email, d.phone, d.status, color, makeInitials(d.name));
  res.status(201).json(db.prepare('SELECT * FROM employees WHERE id = ?').get(info.lastInsertRowid));
});

router.patch('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid employee ID.' });
  const db = getDb();
  const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Employee not found.' });

  const merged = { ...existing, ...req.body };
  const check = validateEmployee(merged, true);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  db.prepare(`
    UPDATE employees
    SET name = ?, title = ?, team = ?, location = ?, email = ?, phone = ?, status = ?, initials = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(d.name, d.title, d.team, d.location, d.email, d.phone, d.status, makeInitials(d.name), id);
  res.json(db.prepare('SELECT * FROM employees WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid employee ID.' });
  const info = getDb().prepare('DELETE FROM employees WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Employee not found.' });
  res.json({ deleted: true, id });
});

module.exports = router;
