'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || '')) ? req.query.date : '2026-12-30';
  const records = db.prepare(`
    SELECT a.*, e.name AS employee_name, e.title, e.team, e.initials, e.avatar_color, e.location
    FROM attendance_records a
    JOIN employees e ON e.id = a.employee_id
    WHERE a.record_date = ?
    ORDER BY e.name ASC
  `).all(date);

  const summary = { 'On time': 0, 'Late': 0, 'Remote': 0, 'On leave': 0, 'Absent': 0 };
  for (const r of records) summary[r.status] = (summary[r.status] || 0) + 1;

  const shifts = db.prepare(`
    SELECT shift_name, COUNT(*) AS assigned
    FROM attendance_records
    WHERE record_date = ?
    GROUP BY shift_name
  `).all(date);

  res.json({ date, summary, records, shifts });
});

router.post('/', (req, res) => {
  const db = getDb();
  const employeeId = parsePositiveInt(req.body.employee_id);
  const recordDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.record_date || '')) ? req.body.record_date : '2026-12-30';
  const status = String(req.body.status || 'On time');
  const mode = req.body.mode === 'Remote' ? 'Remote' : 'Office';
  const checkIn = req.body.check_in ? String(req.body.check_in).slice(0, 10) : null;
  const shiftName = String(req.body.shift_name || 'Day Shift (09:00–17:30)').slice(0, 80);

  if (!employeeId || !['On time', 'Late', 'Remote', 'On leave', 'Absent'].includes(status)) {
    return res.status(400).json({ error: 'Valid employee and attendance status are required.' });
  }

  db.prepare(`
    INSERT INTO attendance_records (employee_id, record_date, shift_name, check_in, mode, status)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(employee_id, record_date) DO UPDATE SET
      shift_name = excluded.shift_name,
      check_in = excluded.check_in,
      mode = excluded.mode,
      status = excluded.status
  `).run(employeeId, recordDate, shiftName, checkIn, mode, status);

  const row = db.prepare('SELECT * FROM attendance_records WHERE employee_id = ? AND record_date = ?').get(employeeId, recordDate);
  res.status(201).json(row);
});

module.exports = router;
