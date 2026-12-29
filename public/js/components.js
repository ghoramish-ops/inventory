'use strict';

window.HoraloModals = (() => {
  const { esc, toast } = window.HoraloUtils;
  const overlay = () => document.getElementById('modalOverlay');
  const card = () => document.getElementById('modalCard');

  function open(html, onBind) {
    overlay().hidden = false;
    card().innerHTML = html;
    const firstInput = card().querySelector('input, select, textarea, button');
    if (firstInput) firstInput.focus();
    if (onBind) onBind(card());
  }

  function close() {
    overlay().hidden = true;
    card().innerHTML = '';
  }

  function setErrors(form, errors = {}) {
    form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
    form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
    for (const [k, msg] of Object.entries(errors)) {
      const errEl = form.querySelector(`[data-err="${k}"]`);
      const fieldEl = form.querySelector(`[name="${k}"]`);
      if (errEl) errEl.textContent = msg;
      if (fieldEl) fieldEl.classList.add('invalid');
    }
  }

  function confirmDelete(title, message, onConfirm) {
    open(`
      <h2>${esc(title)}</h2>
      <p class="card-sub" style="margin:10px 0 18px">${esc(message)}</p>
      <div class="form-actions">
        <button type="button" class="btn" id="cancelDelBtn">Cancel</button>
        <button type="button" class="btn btn-danger" id="confirmDelBtn">Delete</button>
      </div>
    `, (el) => {
      el.querySelector('#cancelDelBtn').onclick = close;
      el.querySelector('#confirmDelBtn').onclick = async (e) => {
        e.currentTarget.disabled = true;
        try {
          await onConfirm();
          close();
        } catch (err) {
          toast(err.message, 'error');
          e.currentTarget.disabled = false;
        }
      };
    });
  }

  async function ensureLookups() {
    if (!window.__horaloCache) window.__horaloCache = {};
    if (!window.__horaloCache.employees) {
      const d = await window.HoraloApi.get('/api/employees?limit=100');
      window.__horaloCache.employees = d.items || [];
    }
    if (!window.__horaloCache.projects) {
      const d = await window.HoraloApi.get('/api/projects');
      window.__horaloCache.projects = d.items || [];
    }
    return window.__horaloCache;
  }

  async function openTimeEntryModal(existing = null, onSaved = () => {}) {
    const { employees, projects } = await ensureLookups();
    const isEdit = Boolean(existing);
    open(`
      <h2>${isEdit ? 'Edit time entry' : 'Log time entry'}</h2>
      <p class="card-sub" style="margin-bottom:14px">Changes save directly to SQLite.</p>
      <form id="timeForm" novalidate>
        <div class="form-grid">
          <div class="form-field">
            <label for="te-emp">Employee *</label>
            <select id="te-emp" name="employee_id" class="select">
              ${employees.map((e) => `<option value="${e.id}" ${(existing?.employee_id || 1) === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
            </select>
            <span class="field-error" data-err="employee_id"></span>
          </div>
          <div class="form-field">
            <label for="te-proj">Project</label>
            <select id="te-proj" name="project_id" class="select">
              ${projects.map((p) => `<option value="${p.id}" ${(existing?.project_id || 1) === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
            <span class="field-error" data-err="project_id"></span>
          </div>
          <div class="form-field full">
            <label for="te-title">Task description *</label>
            <input id="te-title" name="task_title" class="input" placeholder="e.g. Design token contrast review" value="${esc(existing?.task_title || '')}" />
            <span class="field-error" data-err="task_title"></span>
          </div>
          <div class="form-field">
            <label for="te-date">Date *</label>
            <input id="te-date" name="entry_date" type="date" class="input" value="${esc(existing?.entry_date || '2026-12-30')}" />
            <span class="field-error" data-err="entry_date"></span>
          </div>
          <div class="form-field">
            <label for="te-start">Start time *</label>
            <input id="te-start" name="start_time" type="time" class="input" value="${esc(existing?.start_time || '09:00')}" />
            <span class="field-error" data-err="start_time"></span>
          </div>
          <div class="form-field">
            <label for="te-dur">Duration (minutes) *</label>
            <input id="te-dur" name="duration_minutes" type="number" min="1" max="1440" class="input" value="${esc(existing?.duration_minutes ?? 60)}" />
            <span class="field-error" data-err="duration_minutes"></span>
          </div>
          <div class="form-field">
            <label for="te-cat">Category</label>
            <select id="te-cat" name="category" class="select">
              ${['Productive', 'Meeting', 'Idle', 'Break'].map((c) => `<option ${existing?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
            <span class="field-error" data-err="category"></span>
          </div>
          <div class="form-field full">
            <label for="te-notes">Notes</label>
            <textarea id="te-notes" name="notes" class="textarea" placeholder="Optional context">${esc(existing?.notes || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="cancelBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="submitBtn">${isEdit ? 'Save changes' : 'Log time'}</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#cancelBtn').onclick = close;
      el.querySelector('#timeForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const fd = new FormData(form);
        const payload = Object.fromEntries(fd.entries());
        payload.status = existing?.status || 'Draft';
        const btn = form.querySelector('#submitBtn');
        btn.disabled = true;
        try {
          if (isEdit) await window.HoraloApi.patch(`/api/time/${existing.id}`, payload);
          else await window.HoraloApi.post('/api/time', payload);
          toast(isEdit ? 'Time entry updated.' : 'Time entry logged.', 'good');
          close();
          onSaved();
        } catch (err) {
          setErrors(form, err.errors);
          if (!Object.keys(err.errors || {}).length) toast(err.message, 'error');
          btn.disabled = false;
        }
      };
    });
  }

  function openEmployeeModal(existing = null, onSaved = () => {}) {
    const isEdit = Boolean(existing);
    open(`
      <h2>${isEdit ? 'Edit employee' : 'Add employee'}</h2>
      <p class="card-sub" style="margin-bottom:14px">Team directory record (no password or login required).</p>
      <form id="empForm" novalidate>
        <div class="form-grid">
          <div class="form-field">
            <label for="em-name">Full name *</label>
            <input id="em-name" name="name" class="input" value="${esc(existing?.name || '')}" placeholder="e.g. Nadia Rahman" />
            <span class="field-error" data-err="name"></span>
          </div>
          <div class="form-field">
            <label for="em-title">Job title *</label>
            <input id="em-title" name="title" class="input" value="${esc(existing?.title || '')}" placeholder="e.g. Product Designer" />
            <span class="field-error" data-err="title"></span>
          </div>
          <div class="form-field">
            <label for="em-team">Team *</label>
            <select id="em-team" name="team" class="select">
              ${['Engineering', 'Design', 'Product', 'Operations'].map((t) => `<option ${existing?.team === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
            <span class="field-error" data-err="team"></span>
          </div>
          <div class="form-field">
            <label for="em-loc">Location</label>
            <input id="em-loc" name="location" class="input" value="${esc(existing?.location || 'Fernhill')}" />
          </div>
          <div class="form-field">
            <label for="em-email">Work email *</label>
            <input id="em-email" name="email" type="email" class="input" value="${esc(existing?.email || '')}" placeholder="name@fernhill.studio" />
            <span class="field-error" data-err="email"></span>
          </div>
          <div class="form-field">
            <label for="em-phone">Phone</label>
            <input id="em-phone" name="phone" class="input" value="${esc(existing?.phone || '')}" placeholder="+1 (555) 000-0000" />
          </div>
          <div class="form-field full">
            <label for="em-status">Status</label>
            <select id="em-status" name="status" class="select">
              ${['Working', 'In meeting', 'On break', 'Offline', 'On leave'].map((s) => `<option ${existing?.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="cancelBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="submitBtn">${isEdit ? 'Save changes' : 'Add employee'}</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#cancelBtn').onclick = close;
      el.querySelector('#empForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const payload = Object.fromEntries(new FormData(form).entries());
        const btn = form.querySelector('#submitBtn');
        btn.disabled = true;
        try {
          if (isEdit) await window.HoraloApi.patch(`/api/employees/${existing.id}`, payload);
          else await window.HoraloApi.post('/api/employees', payload);
          if (window.__horaloCache) window.__horaloCache.employees = null;
          toast(isEdit ? 'Employee updated.' : 'Employee added.', 'good');
          close();
          onSaved();
        } catch (err) {
          setErrors(form, err.errors);
          if (!Object.keys(err.errors || {}).length) toast(err.message, 'error');
          btn.disabled = false;
        }
      };
    });
  }

  async function openProjectModal(existing = null, onSaved = () => {}) {
    const { employees } = await ensureLookups();
    const isEdit = Boolean(existing);
    open(`
      <h2>${isEdit ? 'Edit project' : 'New project'}</h2>
      <form id="projForm" novalidate style="margin-top:12px">
        <div class="form-grid">
          <div class="form-field">
            <label for="pr-name">Project name *</label>
            <input id="pr-name" name="name" class="input" value="${esc(existing?.name || '')}" />
            <span class="field-error" data-err="name"></span>
          </div>
          <div class="form-field">
            <label for="pr-client">Client *</label>
            <input id="pr-client" name="client" class="input" value="${esc(existing?.client || '')}" />
            <span class="field-error" data-err="client"></span>
          </div>
          <div class="form-field">
            <label for="pr-budget">Budget hours *</label>
            <input id="pr-budget" name="budget_hours" type="number" class="input" value="${esc(existing?.budget_hours ?? 240)}" />
            <span class="field-error" data-err="budget_hours"></span>
          </div>
          <div class="form-field">
            <label for="pr-status">Status</label>
            <select id="pr-status" name="status" class="select">
              ${['Active', 'Paused', 'Completed'].map((s) => `<option ${existing?.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="pr-lead">Project lead</label>
            <select id="pr-lead" name="lead_employee_id" class="select">
              ${employees.map((e) => `<option value="${e.id}" ${existing?.lead_employee_id === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="pr-due">Due date</label>
            <input id="pr-due" name="due_date" type="date" class="input" value="${esc(existing?.due_date || '2027-02-01')}" />
            <span class="field-error" data-err="due_date"></span>
          </div>
          <div class="form-field">
            <label for="pr-color">Color</label>
            <input id="pr-color" name="color" type="color" class="input" style="height:40px;padding:4px" value="${esc(existing?.color || '#1f4a3a')}" />
          </div>
          <div class="form-field full">
            <label for="pr-desc">Description</label>
            <textarea id="pr-desc" name="description" class="textarea">${esc(existing?.description || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="cancelBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="submitBtn">${isEdit ? 'Save changes' : 'Create project'}</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#cancelBtn').onclick = close;
      el.querySelector('#projForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const payload = Object.fromEntries(new FormData(form).entries());
        const btn = form.querySelector('#submitBtn');
        btn.disabled = true;
        try {
          if (isEdit) await window.HoraloApi.patch(`/api/projects/${existing.id}`, payload);
          else await window.HoraloApi.post('/api/projects', payload);
          if (window.__horaloCache) window.__horaloCache.projects = null;
          toast(isEdit ? 'Project updated.' : 'Project created.', 'good');
          close();
          onSaved();
        } catch (err) {
          setErrors(form, err.errors);
          if (!Object.keys(err.errors || {}).length) toast(err.message, 'error');
          btn.disabled = false;
        }
      };
    });
  }

  async function openTaskModal(defaultCol = 'To do', existing = null, onSaved = () => {}) {
    const { employees, projects } = await ensureLookups();
    const isEdit = Boolean(existing);
    open(`
      <h2>${isEdit ? 'Edit task' : 'New task'}</h2>
      <form id="taskForm" novalidate style="margin-top:12px">
        <div class="form-grid">
          <div class="form-field full">
            <label for="tk-title">Task title *</label>
            <input id="tk-title" name="title" class="input" value="${esc(existing?.title || '')}" placeholder="e.g. Refine mobile tabbar spacing" />
            <span class="field-error" data-err="title"></span>
          </div>
          <div class="form-field">
            <label for="tk-proj">Project</label>
            <select id="tk-proj" name="project_id" class="select">
              ${projects.map((p) => `<option value="${p.id}" ${(existing?.project_id || 1) === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="tk-emp">Assignee</label>
            <select id="tk-emp" name="assignee_id" class="select">
              ${employees.map((e) => `<option value="${e.id}" ${(existing?.assignee_id || 1) === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="tk-col">Column</label>
            <select id="tk-col" name="column_status" class="select">
              ${['To do', 'In progress', 'Review', 'Done'].map((c) => `<option ${(existing?.column_status || defaultCol) === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="tk-prio">Priority</label>
            <select id="tk-prio" name="priority" class="select">
              ${['Low', 'Medium', 'High', 'Urgent'].map((p) => `<option ${(existing?.priority || 'Medium') === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="tk-est">Estimate (hours)</label>
            <input id="tk-est" name="estimate_hours" type="number" step="0.5" class="input" value="${esc(existing?.estimate_hours ?? 2)}" />
          </div>
          <div class="form-field">
            <label for="tk-due">Due date</label>
            <input id="tk-due" name="due_date" type="date" class="input" value="${esc(existing?.due_date || '2027-01-08')}" />
          </div>
          <div class="form-field full">
            <label for="tk-desc">Description</label>
            <textarea id="tk-desc" name="description" class="textarea">${esc(existing?.description || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="cancelBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="submitBtn">${isEdit ? 'Save changes' : 'Create task'}</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#cancelBtn').onclick = close;
      el.querySelector('#taskForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const payload = Object.fromEntries(new FormData(form).entries());
        const btn = form.querySelector('#submitBtn');
        btn.disabled = true;
        try {
          if (isEdit) await window.HoraloApi.patch(`/api/tasks/${existing.id}`, payload);
          else await window.HoraloApi.post('/api/tasks', payload);
          toast(isEdit ? 'Task updated.' : 'Task created.', 'good');
          close();
          onSaved();
        } catch (err) {
          setErrors(form, err.errors);
          if (!Object.keys(err.errors || {}).length) toast(err.message, 'error');
          btn.disabled = false;
        }
      };
    });
  }

  async function openLeaveModal(onSaved = () => {}) {
    const { employees } = await ensureLookups();
    open(`
      <h2>Request leave</h2>
      <form id="leaveForm" novalidate style="margin-top:12px">
        <div class="form-grid">
          <div class="form-field">
            <label for="lv-emp">Employee *</label>
            <select id="lv-emp" name="employee_id" class="select">
              ${employees.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}
            </select>
            <span class="field-error" data-err="employee_id"></span>
          </div>
          <div class="form-field">
            <label for="lv-type">Leave type *</label>
            <select id="lv-type" name="leave_type" class="select">
              ${['Annual', 'Sick', 'Personal', 'Parental', 'Unpaid'].map((t) => `<option>${t}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="lv-start">Start date *</label>
            <input id="lv-start" name="start_date" type="date" class="input" value="2027-01-12" />
            <span class="field-error" data-err="start_date"></span>
          </div>
          <div class="form-field">
            <label for="lv-end">End date *</label>
            <input id="lv-end" name="end_date" type="date" class="input" value="2027-01-13" />
            <span class="field-error" data-err="end_date"></span>
          </div>
          <div class="form-field full">
            <label for="lv-reason">Reason / notes</label>
            <textarea id="lv-reason" name="reason" class="textarea" placeholder="Optional note for your team"></textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="cancelBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="submitBtn">Submit request</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#cancelBtn').onclick = close;
      el.querySelector('#leaveForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const payload = Object.fromEntries(new FormData(form).entries());
        const btn = form.querySelector('#submitBtn');
        btn.disabled = true;
        try {
          await window.HoraloApi.post('/api/leave', payload);
          toast('Leave request submitted.', 'good');
          close();
          onSaved();
        } catch (err) {
          setErrors(form, err.errors);
          if (!Object.keys(err.errors || {}).length) toast(err.message, 'error');
          btn.disabled = false;
        }
      };
    });
  }

  return { open, close, confirmDelete, openTimeEntryModal, openEmployeeModal, openProjectModal, openTaskModal, openLeaveModal };
})();
