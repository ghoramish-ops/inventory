'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { validateLeaveRequest, parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { status, team } = req.query;
  const where = [];
  const params = [];
  if (status && ['Pending', 'Approved', 'Declined'].includes(status)) { where.push('lr.status = ?'); params.push(status); }
  if (team && team !== 'All teams') { where.push('e.team = ?'); params.push(String(team)); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT lr.*, e.name AS employee_name, e.team, e.initials, e.avatar_color
    FROM leave_requests lr
    JOIN employees e ON e.id = lr.employee_id
    ${whereSql}
    ORDER BY lr.start_date ASC, lr.id DESC
  `).all(...params);

  const counts = db.prepare(`
    SELECT
      SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) AS approved,
      SUM(CASE WHEN status = 'Declined' THEN 1 ELSE 0 END) AS declined
    FROM leave_requests
  `).get();

  const holidays = db.prepare('SELECT * FROM holidays ORDER BY holiday_date ASC').all();

  const myUsed = db.prepare("SELECT COALESCE(SUM(days_count), 0) AS d FROM leave_requests WHERE employee_id = 1 AND status = 'Approved'").get().d;
  const myPending = db.prepare("SELECT COALESCE(SUM(days_count), 0) AS d FROM leave_requests WHERE employee_id = 1 AND status = 'Pending'").get().d;
  const allowance = 22;

  res.json({
    items,
    counts: { pending: counts.pending || 0, approved: counts.approved || 0, declined: counts.declined || 0 },
    holidays,
    allowance: { total: allowance, used: myUsed, pending: myPending, left: Math.max(0, allowance - myUsed - myPending) }
  });
});

router.post('/', (req, res) => {
  const check = validateLeaveRequest(req.body);
  if (!check.valid) return res.status(400).json({ error: 'Validation failed.', errors: check.errors });
  const d = check.data;
  const db = getDb();
  const info = db.prepare(`
    INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days_count, reason, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Pending')
  `).run(d.employee_id, d.leave_type, d.start_date, d.end_date, d.days_count, d.reason);

  db.prepare(`INSERT INTO notifications (title, body, category, is_read) VALUES (?, ?, 'leave', 0)`)
    .run('New leave request submitted', `${d.leave_type} leave from ${d.start_date} to ${d.end_date}.`);

  const record = db.prepare(`
    SELECT lr.*, e.name AS employee_name, e.team, e.initials, e.avatar_color
    FROM leave_requests lr
    JOIN employees e ON e.id = lr.employee_id
    WHERE lr.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json(record);
});

router.patch('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid leave request ID.' });
  const status = String(req.body.status || '');
  if (!['Pending', 'Approved', 'Declined'].includes(status)) {
    return res.status(400).json({ error: 'Invalid leave status.' });
  }
  const db = getDb();
  const info = db.prepare("UPDATE leave_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  if (info.changes === 0) return res.status(404).json({ error: 'Leave request not found.' });
  res.json(db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid leave request ID.' });
  const info = getDb().prepare('DELETE FROM leave_requests WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Leave request not found.' });
  res.json({ deleted: true, id });
});

module.exports = router;
