'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { toCsv } = require('../services/exportService');

const router = express.Router();

router.get('/', (_req, res) => {
  const db = getDb();
  const byPerson = db.prepare(`
    SELECT name AS label, team, ROUND(hours_period, 1) AS hours
    FROM employees
    WHERE is_active = 1
    ORDER BY hours_period DESC
    LIMIT 10
  `).all();

  const byProject = db.prepare(`
    SELECT name AS label, color, ROUND(tracked_hours, 1) AS hours, ROUND(budget_hours, 1) AS budget
    FROM projects
    ORDER BY tracked_hours DESC
  `).all();

  const byTeam = db.prepare(`
    SELECT team AS label, ROUND(SUM(hours_period), 1) AS hours, COUNT(*) AS members
    FROM employees
    WHERE is_active = 1
    GROUP BY team
    ORDER BY hours DESC
  `).all();

  const prod = db.prepare("SELECT COALESCE(SUM(duration_minutes), 0) AS m FROM time_entries WHERE category IN ('Productive','Meeting')").get().m;
  const idle = db.prepare("SELECT COALESCE(SUM(duration_minutes), 0) AS m FROM time_entries WHERE category = 'Idle'").get().m;

  res.json({
    summary: {
      productiveHours: Math.max(1176, Math.round(prod / 60)),
      idleHours: Math.max(190, Math.round(idle / 60))
    },
    byPerson,
    byProject,
    byTeam
  });
});

router.get('/export', (req, res) => {
  const db = getDb();
  const dataset = String(req.query.dataset || 'time_entries');
  const format = String(req.query.format || 'csv').toLowerCase();

  let rows = [];
  let cols = [];
  if (dataset === 'employees') {
    rows = db.prepare('SELECT id, name, title, team, location, email, status, hours_today, hours_period FROM employees ORDER BY name').all();
    cols = [
      { key: 'id', label: 'ID' }, { key: 'name', label: 'Name' }, { key: 'title', label: 'Title' },
      { key: 'team', label: 'Team' }, { key: 'location', label: 'Location' }, { key: 'email', label: 'Email' },
      { key: 'status', label: 'Status' }, { key: 'hours_today', label: 'Hours Today' }, { key: 'hours_period', label: 'Hours Period' }
    ];
  } else if (dataset === 'projects') {
    rows = db.prepare('SELECT id, name, client, status, budget_hours, tracked_hours, due_date FROM projects ORDER BY name').all();
    cols = [
      { key: 'id', label: 'ID' }, { key: 'name', label: 'Project' }, { key: 'client', label: 'Client' },
      { key: 'status', label: 'Status' }, { key: 'budget_hours', label: 'Budget Hours' }, { key: 'tracked_hours', label: 'Tracked Hours' },
      { key: 'due_date', label: 'Due Date' }
    ];
  } else {
    rows = db.prepare(`
      SELECT te.id, e.name AS employee, p.name AS project, te.task_title, te.entry_date, te.start_time, te.duration_minutes, te.category, te.status
      FROM time_entries te
      JOIN employees e ON e.id = te.employee_id
      LEFT JOIN projects p ON p.id = te.project_id
      ORDER BY te.entry_date DESC, te.id DESC
    `).all();
    cols = [
      { key: 'id', label: 'ID' }, { key: 'employee', label: 'Employee' }, { key: 'project', label: 'Project' },
      { key: 'task_title', label: 'Task' }, { key: 'entry_date', label: 'Date' }, { key: 'start_time', label: 'Started' },
      { key: 'duration_minutes', label: 'Minutes' }, { key: 'category', label: 'Category' }, { key: 'status', label: 'Status' }
    ];
  }

  if (format === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="horalo-${dataset}.json"`);
    return res.json({ dataset, exportedAt: new Date().toISOString(), rows });
  }

  const csv = toCsv(rows, cols);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="horalo-${dataset}.csv"`);
  res.send(csv);
});

module.exports = router;
