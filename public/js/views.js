'use strict';

window.HoraloViews = (() => {
  const { esc, fmtMinutes, fmtHours, badgeClass, toast } = window.HoraloUtils;
  const api = window.HoraloApi;
  const charts = window.HoraloCharts;
  const modals = window.HoraloModals;

  let timerInterval = null;
  function clearTimerTick() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  }
  function bindLiveClock(el, startedAt) {
    clearTimerTick();
    const update = () => {
      const secs = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
      const h = String(Math.floor(secs / 3600)).padStart(2, '0');
      const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
      const s = String(secs % 60).padStart(2, '0');
      if (el) el.textContent = `${h}:${m}:${s}`;
    };
    update();
    timerInterval = setInterval(update, 1000);
  }

  async function renderDashboard(root) {
    clearTimerTick();
    const data = await api.get('/api/dashboard');
    let chartMode = 'Hours';

    const draw = () => {
      const k = data.kpis;
      const t = data.activeTimer;
      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Good afternoon, ${esc(data.profileName.split(' ')[0])}</h1>
            <p class="page-subtitle">Wednesday, Dec 30, 2026 · ${k.workingNow} of ${k.activeEmployees} people tracking right now</p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn" id="dashLeaveBtn">Request leave</button>
            <button type="button" class="btn btn-primary" id="dashLogBtn">+ Log time</button>
          </div>
        </div>

        <section class="kpi-grid" aria-label="Key metrics">
          <div class="card">
            <div class="kpi-label">Total tracked hours</div>
            <div class="kpi-value">${Number(k.totalTrackedHours).toLocaleString()}h</div>
            <div class="kpi-delta up">↑ 2.5% vs prior period</div>
          </div>
          <div class="card">
            <div class="kpi-label">Active employees</div>
            <div class="kpi-value">${k.activeEmployees}</div>
            <div class="kpi-delta up">↑ 0.0% steady team</div>
          </div>
          <div class="card">
            <div class="kpi-label">Completed tasks</div>
            <div class="kpi-value">${k.completedTasks}</div>
            <div class="kpi-delta up">↑ 13.3% velocity</div>
          </div>
          <div class="card">
            <div class="kpi-label">On-time attendance</div>
            <div class="kpi-value">${k.onTimeAttendancePct}%</div>
            <div class="kpi-delta down">↓ 2.2% vs last week</div>
          </div>
        </section>

        <section class="dash-grid">
          <div class="card">
            <div class="card-head">
              <div>
                <h2>Tracked hours overview</h2>
                <div class="card-sub">Productive vs. idle hours across the week</div>
              </div>
              <div class="pill-tabs" role="tablist">
                ${['Hours', 'Projects', 'Employees'].map((m) => `
                  <button type="button" class="pill-tab ${chartMode === m ? 'active' : ''}" data-chart-mode="${m}">${m}</button>
                `).join('')}
              </div>
            </div>
            <div id="dashChartBox">
              ${chartMode === 'Projects'
                ? data.projectDistribution.slice(0, 6).map((p) => `
                    <div class="bar-row">
                      <span class="bar-row-label">${esc(p.name)}</span>
                      <div class="bar-row-track"><div class="bar-row-fill" style="width:${Math.min(100, Math.round((p.tracked_hours / p.budget_hours) * 100))}%;background:${esc(p.color)}"></div></div>
                      <span class="bar-row-val">${fmtHours(p.tracked_hours)}</span>
                    </div>
                  `).join('')
                : charts.stackedHoursSvg(data.weeklySeries, chartMode)}
            </div>
          </div>

          <div class="card timer-slab">
            <div>
              <div class="card-head" style="margin-bottom:8px">
                <h2>Tracking now</h2>
                <span class="badge ${t ? 'badge-good' : ''}">${t ? '<span class="live-dot"></span>Live' : 'Idle'}</span>
              </div>
              <div class="timer-clock" id="dashTimerClock">${t ? '00:00:00' : '— : —'}</div>
              <p class="card-sub" style="margin-top:6px">
                ${t ? `${esc(t.task_title)} · ${esc(t.project_name || 'General')}` : 'No timer running. Start one anytime.'}
              </p>
            </div>
            <div class="toolbar-group">
              ${t
                ? `<button type="button" class="btn btn-primary" id="dashStopTimerBtn">Stop timer</button>
                   <button type="button" class="btn" id="dashSwitchTimerBtn">Switch</button>`
                : `<button type="button" class="btn btn-primary" id="dashStartTimerBtn">Start timer</button>`}
            </div>
          </div>
        </section>

        <section class="dash-grid-3">
          <div class="card">
            <div class="card-head">
              <h2>Productivity</h2>
              <span class="card-sub">Period split</span>
            </div>
            <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
              ${charts.donutSvg(data.productivity.productive, data.productivity.idle, data.productivity.offline)}
              <div style="display:flex;flex-direction:column;gap:8px;font-size:var(--fs-sm)">
                <div><strong>${data.productivity.productive}%</strong> Productive</div>
                <div><strong>${data.productivity.idle}%</strong> Idle</div>
                <div><strong>${data.productivity.offline}%</strong> Offline</div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2>Team activity</h2>
              <span class="card-sub">${k.workingNow} of ${k.activeEmployees} working</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:9px">
              ${data.teamActivity.slice(0, 5).map((e) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                  <div style="display:flex;align-items:center;gap:9px;min-width:0">
                    <span class="avatar avatar-sm" style="background:${esc(e.avatar_color)}">${esc(e.initials)}</span>
                    <div style="min-width:0">
                      <div style="font-size:var(--fs-sm);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</div>
                      <div class="card-sub">${esc(e.team)}</div>
                    </div>
                  </div>
                  <span class="${badgeClass(e.status)}">${esc(e.status)}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2>Attendance</h2>
              <span class="card-sub">This week vs last</span>
            </div>
            ${charts.attendanceBarsSvg(data.attendanceWeekly)}
          </div>
        </section>

        <section class="dash-grid">
          <div class="card">
            <div class="card-head">
              <h2>Recent time entries</h2>
              <button type="button" class="btn btn-sm" data-nav="/time">View all</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>Employee</th><th>Project / task</th><th>Date</th><th>Duration</th><th>Status</th></tr>
                </thead>
                <tbody>
                  ${data.recentEntries.map((r) => `
                    <tr>
                      <td><strong>${esc(r.employee_name)}</strong></td>
                      <td>${esc(r.task_title)}<div class="card-sub">${esc(r.project_name || 'General')}</div></td>
                      <td>${esc(r.entry_date)}</td>
                      <td>${fmtMinutes(r.duration_minutes)}</td>
                      <td><span class="${badgeClass(r.status)}">${esc(r.status)}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <h2>Leave requests</h2>
              <button type="button" class="btn btn-sm" data-nav="/leave">View all</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${data.leavePreview.length
                ? data.leavePreview.map((lv) => `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)">
                      <div>
                        <div style="font-size:var(--fs-sm);font-weight:600">${esc(lv.employee_name)}</div>
                        <div class="card-sub">${esc(lv.leave_type)} · ${esc(lv.start_date)} (${lv.days_count}d)</div>
                      </div>
                      <span class="badge badge-warn">Pending</span>
                    </div>
                  `).join('')
                : '<div class="empty-state">No pending leave requests.</div>'}
            </div>
          </div>
        </section>
      `;

      if (t) bindLiveClock(root.querySelector('#dashTimerClock'), t.started_at);

      root.querySelector('#dashLogBtn').onclick = () => modals.openTimeEntryModal(null, () => renderDashboard(root));
      root.querySelector('#dashLeaveBtn').onclick = () => modals.openLeaveModal(() => renderDashboard(root));
      root.querySelectorAll('[data-chart-mode]').forEach((b) => {
        b.onclick = () => { chartMode = b.dataset.chartMode; draw(); };
      });
      const stopBtn = root.querySelector('#dashStopTimerBtn');
      if (stopBtn) stopBtn.onclick = async () => {
        await api.post('/api/time/timer/stop');
        toast('Timer stopped and logged as draft.', 'good');
        renderDashboard(root);
      };
      const startBtn = root.querySelector('#dashStartTimerBtn');
      if (startBtn) startBtn.onclick = async () => {
        await api.post('/api/time/timer/start', { employee_id: 1, project_id: 3, task_title: 'Focused studio work' });
        toast('Live timer started.', 'good');
        renderDashboard(root);
      };
      const switchBtn = root.querySelector('#dashSwitchTimerBtn');
      if (switchBtn) switchBtn.onclick = () => modals.openTimeEntryModal(null, () => renderDashboard(root));
      root.querySelectorAll('[data-nav]').forEach((el) => {
        el.onclick = () => window.HoraloApp.navigate(el.dataset.nav);
      });
    };

    draw();
  }

  async function renderTime(root) {
    clearTimerTick();
    let tab = 'timesheets';
    let statusFilter = '';
    let search = '';
    let sort = 'entry_date';
    let order = 'desc';
    let page = 1;

    const load = async () => {
      const qs = new URLSearchParams({ page: String(page), limit: '15', sort, order });
      if (tab === 'approvals') qs.set('status', 'Pending');
      else if (statusFilter) qs.set('status', statusFilter);
      if (search) qs.set('q', search);
      const data = await api.get(`/api/time?${qs.toString()}`);
      const timerData = await api.get('/api/time/timer');

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Time Tracking</h1>
            <p class="page-subtitle">${data.draftCount} draft entries · ${data.pendingCount} awaiting approval</p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn" id="submitWeekBtn">Submit week</button>
            <button type="button" class="btn btn-primary" id="newTimeBtn">+ Log time</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${tab === 'timesheets' ? 'active' : ''}" data-tab="timesheets">Timesheets</button>
            <button type="button" class="pill-tab ${tab === 'timer' ? 'active' : ''}" data-tab="timer">Live timer</button>
            <button type="button" class="pill-tab ${tab === 'approvals' ? 'active' : ''}" data-tab="approvals">Approvals (${data.pendingCount})</button>
          </div>
          ${tab !== 'timer' ? `
            <div class="toolbar-group">
              <input class="input" id="timeSearchInput" style="width:210px" placeholder="Search task or person…" value="${esc(search)}" />
              ${tab === 'timesheets' ? `
                <select class="select" id="timeStatusSel" style="width:140px">
                  <option value="">All statuses</option>
                  ${['Draft', 'Pending', 'Approved', 'Declined'].map((s) => `<option ${statusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              ` : ''}
            </div>
          ` : ''}
        </div>

        ${tab === 'timer' ? `
          <div class="card" style="max-width:560px">
            <h2>Live Timer</h2>
            <p class="card-sub" style="margin:6px 0 14px">Track active work directly into SQLite.</p>
            <div class="timer-clock" id="pageTimerClock" style="margin-bottom:10px">${timerData.timer ? '00:00:00' : '00:00:00'}</div>
            <p class="card-sub" style="margin-bottom:16px">${timerData.timer ? esc(timerData.timer.task_title) : 'Timer is currently stopped.'}</p>
            <form id="timerStartForm" class="toolbar-group" style="width:100%">
              <input class="input" name="task_title" placeholder="What are you working on?" style="flex:1;min-width:180px" value="${esc(timerData.timer ? timerData.timer.task_title : '')}" />
              ${timerData.timer
                ? `<button type="button" class="btn btn-danger" id="stopLiveBtn">Stop &amp; log</button>`
                : `<button type="submit" class="btn btn-primary">Start timer</button>`}
            </form>
          </div>
        ` : `
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th><button type="button" class="btn btn-ghost btn-sm" data-sort="entry_date">Date</button></th>
                    <th><button type="button" class="btn btn-ghost btn-sm" data-sort="employee">Employee</button></th>
                    <th>Project / task</th>
                    <th>Started</th>
                    <th><button type="button" class="btn btn-ghost btn-sm" data-sort="duration_minutes">Duration</button></th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.items.length ? data.items.map((r) => `
                    <tr>
                      <td>${esc(r.entry_date)}</td>
                      <td><strong>${esc(r.employee_name)}</strong></td>
                      <td>${esc(r.task_title)}<div class="card-sub">${esc(r.project_name || 'General')}</div></td>
                      <td>${esc(r.start_time)}</td>
                      <td>${fmtMinutes(r.duration_minutes)}</td>
                      <td><span class="${badgeClass(r.status)}">${esc(r.status)}</span></td>
                      <td>
                        <div class="toolbar-group">
                          ${tab === 'approvals'
                            ? `<button type="button" class="btn btn-sm btn-primary" data-approve="${r.id}">Approve</button>
                               <button type="button" class="btn btn-sm" data-decline="${r.id}">Decline</button>`
                            : `<button type="button" class="btn btn-sm" data-edit="${r.id}">Edit</button>
                               <button type="button" class="btn btn-sm" data-del="${r.id}">Delete</button>`}
                        </div>
                      </td>
                    </tr>
                  `).join('') : '<tr><td colspan="7" class="empty-state">No time entries match your filters.</td></tr>'}
                </tbody>
              </table>
            </div>
            <div class="toolbar" style="margin-top:12px;margin-bottom:0">
              <span class="card-sub">Showing ${data.items.length} of ${data.total} entries</span>
              <div class="toolbar-group">
                <button type="button" class="btn btn-sm" id="prevPageBtn" ${page <= 1 ? 'disabled' : ''}>Prev</button>
                <span class="card-sub">Page ${page}</span>
                <button type="button" class="btn btn-sm" id="nextPageBtn" ${page * 15 >= data.total ? 'disabled' : ''}>Next</button>
              </div>
            </div>
          </div>
        `}
      `;

      if (tab === 'timer' && timerData.timer) bindLiveClock(root.querySelector('#pageTimerClock'), timerData.timer.started_at);

      root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; page = 1; load(); }; });
      root.querySelector('#newTimeBtn').onclick = () => modals.openTimeEntryModal(null, load);
      root.querySelector('#submitWeekBtn').onclick = async () => {
        const res = await api.post('/api/time/submit-week', { employee_id: 1 });
        toast(`Submitted ${res.submitted} draft entries for approval.`, 'good');
        load();
      };

      const sInput = root.querySelector('#timeSearchInput');
      if (sInput) sInput.oninput = (e) => { search = e.target.value; page = 1; clearTimeout(window.__tSearch); window.__tSearch = setTimeout(load, 220); };
      const stSel = root.querySelector('#timeStatusSel');
      if (stSel) stSel.onchange = (e) => { statusFilter = e.target.value; page = 1; load(); };
      root.querySelectorAll('[data-sort]').forEach((b) => {
        b.onclick = () => {
          if (sort === b.dataset.sort) order = order === 'asc' ? 'desc' : 'asc';
          else { sort = b.dataset.sort; order = 'asc'; }
          load();
        };
      });

      const prevBtn = root.querySelector('#prevPageBtn');
      const nextBtn = root.querySelector('#nextPageBtn');
      if (prevBtn) prevBtn.onclick = () => { if (page > 1) { page--; load(); } };
      if (nextBtn) nextBtn.onclick = () => { page++; load(); };

      root.querySelectorAll('[data-edit]').forEach((b) => {
        b.onclick = () => {
          const item = data.items.find((x) => x.id === Number(b.dataset.edit));
          if (item) modals.openTimeEntryModal(item, load);
        };
      });
      root.querySelectorAll('[data-del]').forEach((b) => {
        b.onclick = () => modals.confirmDelete('Delete time entry?', 'This removes the entry permanently from SQLite.', async () => {
          await api.del(`/api/time/${b.dataset.del}`);
          toast('Time entry deleted.', 'good');
          load();
        });
      });
      root.querySelectorAll('[data-approve]').forEach((b) => {
        b.onclick = async () => { await api.patch(`/api/time/${b.dataset.approve}`, { status: 'Approved' }); toast('Timesheet approved.', 'good'); load(); };
      });
      root.querySelectorAll('[data-decline]').forEach((b) => {
        b.onclick = async () => { await api.patch(`/api/time/${b.dataset.decline}`, { status: 'Declined' }); toast('Timesheet declined.'); load(); };
      });

      const startForm = root.querySelector('#timerStartForm');
      if (startForm) startForm.onsubmit = async (e) => {
        e.preventDefault();
        const title = new FormData(startForm).get('task_title') || 'Focused studio work';
        await api.post('/api/time/timer/start', { employee_id: 1, project_id: 1, task_title: title });
        toast('Live timer started.', 'good');
        load();
      };
      const stopLiveBtn = root.querySelector('#stopLiveBtn');
      if (stopLiveBtn) stopLiveBtn.onclick = async () => {
        await api.post('/api/time/timer/stop');
        toast('Timer stopped and logged as draft.', 'good');
        load();
      };
    };

    load();
  }

  async function renderAttendance(root) {
    clearTimerTick();
    let tab = 'today';
    const data = await api.get('/api/attendance?date=2026-12-30');

    const draw = () => {
      const s = data.summary;
      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Attendance</h1>
            <p class="page-subtitle">Daily check-ins, remote logs, and shift assignments · ${esc(data.date)}</p>
          </div>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${tab === 'today' ? 'active' : ''}" data-tab="today">Today</button>
            <button type="button" class="pill-tab ${tab === 'month' ? 'active' : ''}" data-tab="month">Month view</button>
            <button type="button" class="pill-tab ${tab === 'shifts' ? 'active' : ''}" data-tab="shifts">Shifts</button>
          </div>
        </div>

        <section class="kpi-grid kpi-grid-5">
          ${[['On time', s['On time'] || 0], ['Late', s['Late'] || 0], ['Remote', s['Remote'] || 0], ['On leave', s['On leave'] || 0], ['Absent', s['Absent'] || 0]]
            .map(([lbl, val]) => `<div class="card"><div class="kpi-label">${lbl}</div><div class="kpi-value">${val}</div></div>`).join('')}
        </section>

        ${tab === 'shifts' ? `
          <div class="proj-grid">
            ${data.shifts.map((sh) => `
              <div class="card">
                <h2>${esc(sh.shift_name)}</h2>
                <p class="card-sub" style="margin-top:6px">${sh.assigned} employees assigned</p>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead><tr><th>Employee</th><th>Team</th><th>Shift</th><th>Check-in</th><th>Mode</th><th>Status</th></tr></thead>
                <tbody>
                  ${data.records.map((r) => `
                    <tr>
                      <td><strong>${esc(r.employee_name)}</strong></td>
                      <td>${esc(r.team)}</td>
                      <td>${esc(r.shift_name)}</td>
                      <td>${esc(r.check_in || '—')}</td>
                      <td>${esc(r.mode)}</td>
                      <td><span class="${badgeClass(r.status)}">${esc(r.status)}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `}
      `;
      root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; draw(); }; });
    };
    draw();
  }

  async function renderEmployees(root) {
    clearTimerTick();
    let tab = 'directory';
    let viewMode = 'grid';
    let search = '';
    let team = 'All teams';
    let sort = 'name';

    const load = async () => {
      const qs = new URLSearchParams({ team, sort, q: search, limit: '50' });
      const data = await api.get(`/api/employees?${qs.toString()}`);

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Employees</h1>
            <p class="page-subtitle">${data.total} team members across ${data.teams.length} teams</p>
          </div>
          <div class="page-actions">
            <button type="button" class="btn btn-primary" id="addEmpBtn">+ Add employee</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${tab === 'directory' ? 'active' : ''}" data-tab="directory">Directory</button>
            <button type="button" class="pill-tab ${tab === 'teams' ? 'active' : ''}" data-tab="teams">Teams</button>
            <button type="button" class="pill-tab ${tab === 'org' ? 'active' : ''}" data-tab="org">Org chart</button>
          </div>
          ${tab === 'directory' ? `
            <div class="toolbar-group">
              <input class="input" id="empSearch" placeholder="Search employees…" style="width:190px" value="${esc(search)}" />
              <select class="select" id="empTeamSel" style="width:140px">
                <option value="All teams">All teams</option>
                ${data.teams.map((t) => `<option ${team === t.team ? 'selected' : ''}>${esc(t.team)}</option>`).join('')}
              </select>
              <select class="select" id="empSortSel" style="width:130px">
                <option value="name" ${sort === 'name' ? 'selected' : ''}>Name</option>
                <option value="hours_today" ${sort === 'hours_today' ? 'selected' : ''}>Hours today</option>
                <option value="hours_period" ${sort === 'hours_period' ? 'selected' : ''}>Period total</option>
              </select>
              <button type="button" class="btn btn-sm" id="toggleViewBtn">${viewMode === 'grid' ? 'List view' : 'Grid view'}</button>
            </div>
          ` : ''}
        </div>

        ${tab === 'teams' ? `
          <div class="proj-grid">
            ${data.teams.map((t) => `
              <div class="card">
                <h2>${esc(t.team)}</h2>
                <p class="card-sub" style="margin-top:6px">${t.count} active members</p>
              </div>
            `).join('')}
          </div>
        ` : tab === 'org' ? `
          <div class="card">
            <h2>Fernhill Studio Hierarchy</h2>
            <p class="card-sub" style="margin:6px 0 14px">Operations Lead: Tomás Vidal</p>
            <div class="emp-grid">
              ${data.items.slice(0, 9).map((e) => `
                <div class="card" style="background:var(--well)">
                  <strong>${esc(e.name)}</strong>
                  <div class="card-sub">${esc(e.title)}</div>
                  <div class="card-sub" style="margin-top:4px">Reports to: ${esc(e.manager_name || 'Tomás Vidal')}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : viewMode === 'grid' ? `
          <div class="emp-grid">
            ${data.items.length ? data.items.map((e) => `
              <div class="card">
                <div class="emp-card-head">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0">
                    <span class="avatar" style="background:${esc(e.avatar_color)}">${esc(e.initials)}</span>
                    <div style="min-width:0">
                      <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</div>
                      <div class="emp-card-meta">${esc(e.title)}</div>
                    </div>
                  </div>
                  <span class="${badgeClass(e.status)}">${esc(e.status)}</span>
                </div>
                <div class="emp-card-pills">
                  <span class="badge">${esc(e.team)}</span>
                  <span class="badge">${esc(e.location)}</span>
                </div>
                <div class="emp-card-stats">
                  <span>Today: <strong>${fmtHours(e.hours_today)}</strong></span>
                  <span>Period: <strong>${fmtHours(e.hours_period)}</strong></span>
                </div>
                <div class="toolbar-group" style="margin-top:10px">
                  <button type="button" class="btn btn-sm" data-edit-emp="${e.id}">Edit</button>
                  <button type="button" class="btn btn-sm" data-del-emp="${e.id}">Remove</button>
                </div>
              </div>
            `).join('') : '<div class="empty-state">No employees match your filter.</div>'}
          </div>
        ` : `
          <div class="card"><div class="table-wrap"><table>
            <thead><tr><th>Name</th><th>Title</th><th>Team</th><th>Location</th><th>Status</th><th>Today</th><th>Actions</th></tr></thead>
            <tbody>
              ${data.items.map((e) => `
                <tr>
                  <td><strong>${esc(e.name)}</strong><div class="card-sub">${esc(e.email)}</div></td>
                  <td>${esc(e.title)}</td><td>${esc(e.team)}</td><td>${esc(e.location)}</td>
                  <td><span class="${badgeClass(e.status)}">${esc(e.status)}</span></td>
                  <td>${fmtHours(e.hours_today)}</td>
                  <td><button type="button" class="btn btn-sm" data-edit-emp="${e.id}">Edit</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table></div></div>
        `}
      `;

      root.querySelector('#addEmpBtn').onclick = () => modals.openEmployeeModal(null, load);
      root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; load(); }; });
      const sEl = root.querySelector('#empSearch');
      if (sEl) sEl.oninput = (e) => { search = e.target.value; clearTimeout(window.__eSearch); window.__eSearch = setTimeout(load, 220); };
      const tEl = root.querySelector('#empTeamSel');
      if (tEl) tEl.onchange = (e) => { team = e.target.value; load(); };
      const sortEl = root.querySelector('#empSortSel');
      if (sortEl) sortEl.onchange = (e) => { sort = e.target.value; load(); };
      const tvBtn = root.querySelector('#toggleViewBtn');
      if (tvBtn) tvBtn.onclick = () => { viewMode = viewMode === 'grid' ? 'list' : 'grid'; load(); };

      root.querySelectorAll('[data-edit-emp]').forEach((b) => {
        b.onclick = () => {
          const item = data.items.find((x) => x.id === Number(b.dataset.editEmp));
          if (item) modals.openEmployeeModal(item, load);
        };
      });
      root.querySelectorAll('[data-del-emp]').forEach((b) => {
        b.onclick = () => modals.confirmDelete('Remove employee?', 'This deletes the employee record from SQLite.', async () => {
          await api.del(`/api/employees/${b.dataset.delEmp}`);
          if (window.__horaloCache) window.__horaloCache.employees = null;
          toast('Employee removed.', 'good');
          load();
        });
      });
    };

    load();
  }

  async function renderProjects(root) {
    clearTimerTick();
    let statusFilter = '';
    let search = '';

    const load = async () => {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search) qs.set('q', search);
      const data = await api.get(`/api/projects?${qs.toString()}`);
      const c = data.counts;

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Projects</h1>
            <p class="page-subtitle">Budgets, client delivery, and active studio work</p>
          </div>
          <button type="button" class="btn btn-primary" id="newProjBtn">+ New project</button>
        </div>

        <div class="toolbar">
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${statusFilter === 'Active' ? 'active' : ''}" data-pstat="Active">Active ${c.active || 0}</button>
            <button type="button" class="pill-tab ${statusFilter === 'Paused' ? 'active' : ''}" data-pstat="Paused">Paused ${c.paused || 0}</button>
            <button type="button" class="pill-tab ${statusFilter === 'Completed' ? 'active' : ''}" data-pstat="Completed">Completed ${c.completed || 0}</button>
            <button type="button" class="pill-tab ${statusFilter === '' ? 'active' : ''}" data-pstat="">All ${c.total || 0}</button>
          </div>
          <input class="input" id="projSearch" placeholder="Search projects…" style="width:210px" value="${esc(search)}" />
        </div>

        <div class="proj-grid">
          ${data.items.length ? data.items.map((p) => {
            const pct = Math.min(100, Math.round((p.tracked_hours / p.budget_hours) * 100));
            return `
              <div class="card">
                <div class="card-head">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0">
                    <span class="proj-dot" style="background:${esc(p.color)}"></span>
                    <div>
                      <h2 style="font-size:var(--fs-lg)">${esc(p.name)}</h2>
                      <div class="card-sub">${esc(p.client)}</div>
                    </div>
                  </div>
                  <span class="${badgeClass(p.status)}">${esc(p.status)}</span>
                </div>
                <p class="card-sub" style="margin-bottom:12px">${esc(p.description || '')}</p>
                <div style="display:flex;justify-content:space-between;font-size:var(--fs-xs);margin-bottom:6px">
                  <span>${fmtHours(p.tracked_hours)} of ${fmtHours(p.budget_hours)}</span>
                  <strong>${pct}%</strong>
                </div>
                <div class="progress-track"><div class="progress-fill ${pct >= 80 ? 'warn' : ''}" style="width:${pct}%"></div></div>
                <div class="toolbar" style="margin:12px 0 0">
                  <span class="card-sub">Lead: ${esc(p.lead_name || 'Unassigned')} · Due ${esc(p.due_date || '—')}</span>
                  <div class="toolbar-group">
                    <button type="button" class="btn btn-sm" data-edit-proj="${p.id}">Edit</button>
                    <button type="button" class="btn btn-sm" data-del-proj="${p.id}">Delete</button>
                  </div>
                </div>
              </div>
            `;
          }).join('') : '<div class="empty-state">No projects match your filter.</div>'}
        </div>
      `;

      root.querySelector('#newProjBtn').onclick = () => modals.openProjectModal(null, load);
      root.querySelectorAll('[data-pstat]').forEach((b) => { b.onclick = () => { statusFilter = b.dataset.pstat; load(); }; });
      root.querySelector('#projSearch').oninput = (e) => { search = e.target.value; clearTimeout(window.__pSearch); window.__pSearch = setTimeout(load, 220); };
      root.querySelectorAll('[data-edit-proj]').forEach((b) => {
        b.onclick = () => {
          const item = data.items.find((x) => x.id === Number(b.dataset.editProj));
          if (item) modals.openProjectModal(item, load);
        };
      });
      root.querySelectorAll('[data-del-proj]').forEach((b) => {
        b.onclick = () => modals.confirmDelete('Delete project?', 'Time entries will remain unlinked.', async () => {
          await api.del(`/api/projects/${b.dataset.delProj}`);
          if (window.__horaloCache) window.__horaloCache.projects = null;
          toast('Project deleted.', 'good');
          load();
        });
      });
    };

    load();
  }

  return { renderDashboard, renderTime, renderAttendance, renderEmployees, renderProjects, clearTimerTick };
})();
