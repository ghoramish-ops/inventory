'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');

const router = express.Router();

router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim();
  const db = getDb();
  if (!q) return res.json({ employees: [], projects: [], tasks: [] });
  const like = `%${q}%`;
  const employees = db.prepare('SELECT id, name, title, team, status FROM employees WHERE name LIKE ? OR title LIKE ? LIMIT 5').all(like, like);
  const projects = db.prepare('SELECT id, name, client, status, color FROM projects WHERE name LIKE ? OR client LIKE ? LIMIT 5').all(like, like);
  const tasks = db.prepare('SELECT id, title, column_status, priority FROM tasks WHERE title LIKE ? LIMIT 5').all(like);
  res.json({ employees, projects, tasks });
});

module.exports = router;
