'use strict';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function cleanStr(val, max = 500) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

function parsePositiveInt(val) {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function validateEmployee(body, isUpdate = false) {
  const errors = {};
  const name = cleanStr(body.name, 120);
  const title = cleanStr(body.title, 120);
  const team = cleanStr(body.team, 80);
  const location = cleanStr(body.location || 'Fernhill', 80);
  const email = cleanStr(body.email, 160).toLowerCase();
  const phone = cleanStr(body.phone, 40);
  const status = cleanStr(body.status || 'Working', 30);
  const allowedStatus = ['Working', 'In meeting', 'On break', 'Offline', 'On leave'];

  if (!isUpdate || body.name !== undefined) {
    if (name.length < 2) errors.name = 'Full name must be at least 2 characters.';
  }
  if (!isUpdate || body.title !== undefined) {
    if (title.length < 2) errors.title = 'Job title is required.';
  }
  if (!isUpdate || body.team !== undefined) {
    if (team.length < 2) errors.team = 'Team is required.';
  }
  if (!isUpdate || body.email !== undefined) {
    if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid work email address.';
  }
  if (!allowedStatus.includes(status)) {
    errors.status = 'Please choose a valid status.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { name, title, team, location, email, phone, status }
  };
}

function validateProject(body, isUpdate = false) {
  const errors = {};
  const name = cleanStr(body.name, 140);
  const client = cleanStr(body.client, 120);
  const color = cleanStr(body.color || '#1f4a3a', 20);
  const status = cleanStr(body.status || 'Active', 20);
  const budgetHours = Number(body.budget_hours ?? 200);
  const dueDate = cleanStr(body.due_date, 20);
  const description = cleanStr(body.description, 600);
  const leadId = body.lead_employee_id ? parsePositiveInt(body.lead_employee_id) : null;

  if (!isUpdate || body.name !== undefined) {
    if (name.length < 2) errors.name = 'Project name must be at least 2 characters.';
  }
  if (!isUpdate || body.client !== undefined) {
    if (client.length < 2) errors.client = 'Client name is required.';
  }
  if (!isUpdate || body.budget_hours !== undefined) {
    if (!Number.isFinite(budgetHours) || budgetHours <= 0 || budgetHours > 100000) {
      errors.budget_hours = 'Budget hours must be a positive number.';
    }
  }
  if (!['Active', 'Paused', 'Completed'].includes(status)) {
    errors.status = 'Invalid project status.';
  }
  if (dueDate && !DATE_RE.test(dueDate)) {
    errors.due_date = 'Due date must be YYYY-MM-DD.';
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    errors.color = 'Color must be a valid hex value.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { name, client, color, status, budget_hours: budgetHours, due_date: dueDate || null, description, lead_employee_id: leadId }
  };
}

function validateTimeEntry(body) {
  const errors = {};
  const employeeId = parsePositiveInt(body.employee_id);
  const projectId = body.project_id ? parsePositiveInt(body.project_id) : null;
  const taskTitle = cleanStr(body.task_title, 180);
  const entryDate = cleanStr(body.entry_date, 20);
  const startTime = cleanStr(body.start_time || '09:00', 10);
  const durationMinutes = Number(body.duration_minutes);
  const category = cleanStr(body.category || 'Productive', 20);
  const status = cleanStr(body.status || 'Draft', 20);
  const notes = cleanStr(body.notes, 500);

  if (!employeeId) errors.employee_id = 'Please select an employee.';
  if (taskTitle.length < 2) errors.task_title = 'Task description must be at least 2 characters.';
  if (!DATE_RE.test(entryDate)) errors.entry_date = 'Entry date must be YYYY-MM-DD.';
  if (!TIME_RE.test(startTime)) errors.start_time = 'Start time must be HH:MM.';
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || durationMinutes > 1440) {
    errors.duration_minutes = 'Duration must be between 1 and 1440 minutes.';
  }
  if (!['Productive', 'Idle', 'Meeting', 'Break'].includes(category)) {
    errors.category = 'Invalid category.';
  }
  if (!['Draft', 'Pending', 'Approved', 'Declined'].includes(status)) {
    errors.status = 'Invalid status.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      employee_id: employeeId,
      project_id: projectId,
      task_title: taskTitle,
      entry_date: entryDate,
      start_time: startTime,
      duration_minutes: Math.round(durationMinutes),
      category,
      status,
      notes
    }
  };
}

function validateTask(body, isUpdate = false) {
  const errors = {};
  const title = cleanStr(body.title, 180);
  const projectId = body.project_id ? parsePositiveInt(body.project_id) : null;
  const assigneeId = body.assignee_id ? parsePositiveInt(body.assignee_id) : null;
  const columnStatus = cleanStr(body.column_status || 'To do', 30);
  const priority = cleanStr(body.priority || 'Medium', 20);
  const estimateHours = Number(body.estimate_hours ?? 2);
  const dueDate = cleanStr(body.due_date, 20);
  const description = cleanStr(body.description, 600);

  if (!isUpdate || body.title !== undefined) {
    if (title.length < 2) errors.title = 'Task title must be at least 2 characters.';
  }
  if (!['To do', 'In progress', 'Review', 'Done'].includes(columnStatus)) {
    errors.column_status = 'Invalid column status.';
  }
  if (!['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
    errors.priority = 'Invalid priority level.';
  }
  if (!Number.isFinite(estimateHours) || estimateHours < 0 || estimateHours > 500) {
    errors.estimate_hours = 'Estimate must be between 0 and 500 hours.';
  }
  if (dueDate && !DATE_RE.test(dueDate)) {
    errors.due_date = 'Due date must be YYYY-MM-DD.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      project_id: projectId,
      assignee_id: assigneeId,
      column_status: columnStatus,
      priority,
      estimate_hours: estimateHours,
      due_date: dueDate || null,
      description
    }
  };
}

function validateLeaveRequest(body) {
  const errors = {};
  const employeeId = parsePositiveInt(body.employee_id);
  const leaveType = cleanStr(body.leave_type || 'Annual', 30);
  const startDate = cleanStr(body.start_date, 20);
  const endDate = cleanStr(body.end_date, 20);
  const reason = cleanStr(body.reason, 400);

  if (!employeeId) errors.employee_id = 'Please select an employee.';
  if (!['Annual', 'Sick', 'Personal', 'Parental', 'Unpaid'].includes(leaveType)) {
    errors.leave_type = 'Invalid leave type.';
  }
  if (!DATE_RE.test(startDate)) errors.start_date = 'Start date must be YYYY-MM-DD.';
  if (!DATE_RE.test(endDate)) errors.end_date = 'End date must be YYYY-MM-DD.';
  if (DATE_RE.test(startDate) && DATE_RE.test(endDate) && endDate < startDate) {
    errors.end_date = 'End date must be on or after start date.';
  }

  let daysCount = Number(body.days_count);
  if (!Number.isFinite(daysCount) || daysCount <= 0) {
    if (DATE_RE.test(startDate) && DATE_RE.test(endDate) && endDate >= startDate) {
      const ms = new Date(endDate).getTime() - new Date(startDate).getTime();
      daysCount = Math.max(1, Math.round(ms / 86_400_000) + 1);
    } else {
      daysCount = 0;
      errors.days_count = 'Days count must be greater than 0.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { employee_id: employeeId, leave_type: leaveType, start_date: startDate, end_date: endDate, days_count: daysCount, reason }
  };
}

module.exports = {
  cleanStr,
  parsePositiveInt,
  validateEmployee,
  validateProject,
  validateTimeEntry,
  validateTask,
  validateLeaveRequest,
  EMAIL_RE,
  DATE_RE
};
