'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const totalTrackedRow = db.prepare('SELECT COALESCE(SUM(tracked_hours), 0) AS total FROM projects').get();
  const empCount = db.prepare('SELECT COUNT(*) AS c FROM employees WHERE is_active = 1').get();
  const workingNow = db.prepare("SELECT COUNT(*) AS c FROM employees WHERE is_active = 1 AND status IN ('Working','In meeting')").get();
  const doneTasks = db.prepare("SELECT COUNT(*) AS c FROM tasks WHERE column_status IN ('Review','Done')").get();
  const pendingApprovals = db.prepare("SELECT COUNT(*) AS c FROM time_entries WHERE status = 'Pending'").get();
  const pendingLeaves = db.prepare("SELECT COUNT(*) AS c FROM leave_requests WHERE status = 'Pending'").get();
  const attStats = db.prepare(`
    SELECT status, COUNT(*) AS count
    FROM attendance_records
    WHERE record_date = '2026-12-30'
    GROUP BY status
  `).all();

  const attMap = { 'On time': 0, 'Late': 0, 'Remote': 0, 'On leave': 0, 'Absent': 0 };
  for (const r of attStats) attMap[r.status] = r.count;
  const totalAtt = Object.values(attMap).reduce((a, b) => a + b, 0) || 1;
  const onTimePct = (((attMap['On time'] + attMap['Remote']) / totalAtt) * 100).toFixed(1);

  const activeTimer = db.prepare(`
    SELECT t.*, e.name AS employee_name, p.name AS project_name, p.color AS project_color
    FROM active_timers t
    JOIN employees e ON e.id = t.employee_id
    LEFT JOIN projects p ON p.id = t.project_id
    WHERE t.is_running = 1
    ORDER BY t.id DESC
    LIMIT 1
  `).get();

  const recentEntries = db.prepare(`
    SELECT te.*, e.name AS employee_name, e.initials AS employee_initials, e.avatar_color,
           p.name AS project_name, p.color AS project_color
    FROM time_entries te
    JOIN employees e ON e.id = te.employee_id
    LEFT JOIN projects p ON p.id = te.project_id
    ORDER BY te.entry_date DESC, te.id DESC
    LIMIT 6
  `).all();

  const teamActivity = db.prepare(`
    SELECT id, name, title, team, status, initials, avatar_color, hours_today
    FROM employees
    WHERE is_active = 1 AND status IN ('Working','In meeting','On break')
    ORDER BY hours_today DESC
    LIMIT 6
  `).all();

  const projectDistribution = db.prepare(`
    SELECT id, name, client, color, tracked_hours, budget_hours, status
    FROM projects
    ORDER BY tracked_hours DESC
  `).all();

  const leavePreview = db.prepare(`
    SELECT lr.*, e.name AS employee_name, e.initials, e.avatar_color, e.team
    FROM leave_requests lr
    JOIN employees e ON e.id = lr.employee_id
    WHERE lr.status = 'Pending'
    ORDER BY lr.start_date ASC
    LIMIT 4
  `).all();

  const upcomingTasks = db.prepare(`
    SELECT t.*, p.name AS project_name, p.color AS project_color, e.name AS assignee_name, e.initials
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN employees e ON e.id = t.assignee_id
    WHERE t.column_status != 'Done'
    ORDER BY CASE t.priority WHEN 'Urgent' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, t.due_date ASC
    LIMIT 5
  `).all();

  const catTotals = db.prepare(`
    SELECT category, COALESCE(SUM(duration_minutes), 0) AS mins
    FROM time_entries
    GROUP BY category
  `).all();
  const catMap = { Productive: 0, Idle: 0, Meeting: 0, Break: 0 };
  for (const c of catTotals) catMap[c.category] = c.mins;
  const totalMins = Object.values(catMap).reduce((a, b) => a + b, 0) || 1;
  const prodPct = Math.round(((catMap.Productive + catMap.Meeting) / totalMins) * 100);
  const idlePct = Math.round((catMap.Idle / totalMins) * 100);
  const offlinePct = Math.max(0, 100 - prodPct - idlePct);

  const settingsRows = db.prepare('SELECT key, value FROM workspace_settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  const weeklySeries = [
    { label: 'Mon', productive: 412, idle: 48, employees: 22 },
    { label: 'Tue', productive: 438, idle: 42, employees: 23 },
    { label: 'Wed', productive: 451, idle: 39, employees: 24 },
    { label: 'Thu', productive: 429, idle: 51, employees: 22 },
    { label: 'Fri', productive: 396, idle: 64, employees: 21 },
    { label: 'Sat', productive: 124, idle: 18, employees: 7 },
    { label: 'Sun', productive: 88, idle: 12, employees: 5 }
  ];

  const attendanceWeekly = {
    thisWeek: [92, 88, 96, 84, 82],
    lastWeek: [88, 90, 91, 86, 85],
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  };

  res.json({
    profileName: settings.profile_name || 'Tomás Vidal',
    workspaceName: settings.workspace_name || 'Fernhill Studio',
    kpis: {
      totalTrackedHours: Math.round(totalTrackedRow.total),
      activeEmployees: empCount.c,
      workingNow: workingNow.c,
      completedTasks: doneTasks.c,
      onTimeAttendancePct: Number(onTimePct),
      pendingApprovals: pendingApprovals.c,
      pendingLeaves: pendingLeaves.c
    },
    productivity: { productive: prodPct, idle: idlePct, offline: offlinePct },
    weeklySeries,
    attendanceWeekly,
    activeTimer: activeTimer || null,
    recentEntries,
    teamActivity,
    projectDistribution,
    leavePreview,
    upcomingTasks
  });
});

module.exports = router;
