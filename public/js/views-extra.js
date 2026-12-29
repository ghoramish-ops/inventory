'use strict';

window.HoraloViewsExtra = (() => {
  const { esc, badgeClass, toast, applyAppearance } = window.HoraloUtils;
  const api = window.HoraloApi;
  const modals = window.HoraloModals;

  async function renderTasks(root) {
    window.HoraloViews.clearTimerTick();
    let tab = 'board';
    let priorityFilter = '';

    const load = async () => {
      const qs = new URLSearchParams();
      if (priorityFilter) qs.set('priority', priorityFilter);
      const data = await api.get(`/api/tasks?${qs.toString()}`);
      const cols = ['To do', 'In progress', 'Review', 'Done'];

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Tasks</h1>
            <p class="page-subtitle">${data.items.length} tasks tracked across sprint columns</p>
          </div>
          <button type="button" class="btn btn-primary" id="newTaskBtn">+ New task</button>
        </div>

        <div class="toolbar">
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${tab === 'board' ? 'active' : ''}" data-tab="board">Board</button>
            <button type="button" class="pill-tab ${tab === 'list' ? 'active' : ''}" data-tab="list">List</button>
          </div>
          <select class="select" id="prioFilterSel" style="width:150px">
            <option value="">Any priority</option>
            ${['Urgent', 'High', 'Medium', 'Low'].map((p) => `<option ${priorityFilter === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
        </div>

        ${tab === 'board' ? `
          <div class="kanban-wrap">
            ${cols.map((col) => {
              const items = data.items.filter((t) => t.column_status === col);
              return `
                <div class="kanban-col">
                  <div class="kanban-col-head">
                    <span>${col} (${items.length})</span>
                    <button type="button" class="btn btn-sm btn-ghost" data-add-col="${col}" aria-label="Add task to ${col}">+</button>
                  </div>
                  ${items.map((t) => `
                    <div class="task-card">
                      <div style="display:flex;justify-content:space-between;gap:6px;align-items:center">
                        <span class="card-sub">${esc(t.project_name || 'General')}</span>
                        <span class="${badgeClass(t.priority)}">${esc(t.priority)}</span>
                      </div>
                      <div class="task-card-title">${esc(t.title)}</div>
                      <div class="task-card-foot">
                        <span>${esc(t.assignee_name || 'Unassigned')} · ${t.estimate_hours}h</span>
                        <div class="toolbar-group" style="gap:4px">
                          <button type="button" class="btn btn-sm btn-ghost" data-edit-task="${t.id}">Edit</button>
                          <button type="button" class="btn btn-sm btn-ghost" data-del-task="${t.id}">×</button>
                        </div>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="card"><div class="table-wrap"><table>
            <thead><tr><th>Task</th><th>Project</th><th>Assignee</th><th>Column</th><th>Priority</th><th>Due</th><th>Actions</th></tr></thead>
            <tbody>
              ${data.items.map((t) => `
                <tr>
                  <td><strong>${esc(t.title)}</strong></td>
                  <td>${esc(t.project_name || 'General')}</td>
                  <td>${esc(t.assignee_name || 'Unassigned')}</td>
                  <td><span class="${badgeClass(t.column_status)}">${esc(t.column_status)}</span></td>
                  <td><span class="${badgeClass(t.priority)}">${esc(t.priority)}</span></td>
                  <td>${esc(t.due_date || '—')}</td>
                  <td><button type="button" class="btn btn-sm" data-edit-task="${t.id}">Edit</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table></div></div>
        `}
      `;

      root.querySelector('#newTaskBtn').onclick = () => modals.openTaskModal('To do', null, load);
      root.querySelectorAll('[data-add-col]').forEach((b) => { b.onclick = () => modals.openTaskModal(b.dataset.addCol, null, load); });
      root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; load(); }; });
      root.querySelector('#prioFilterSel').onchange = (e) => { priorityFilter = e.target.value; load(); };
      root.querySelectorAll('[data-edit-task]').forEach((b) => {
        b.onclick = () => {
          const item = data.items.find((x) => x.id === Number(b.dataset.editTask));
          if (item) modals.openTaskModal(item.column_status, item, load);
        };
      });
      root.querySelectorAll('[data-del-task]').forEach((b) => {
        b.onclick = () => modals.confirmDelete('Delete task?', 'This removes the task from SQLite.', async () => {
          await api.del(`/api/tasks/${b.dataset.delTask}`);
          toast('Task deleted.', 'good');
          load();
        });
      });
    };
    load();
  }

  async function renderOffice(root) {
    window.HoraloViews.clearTimerTick();
    let tab = 'desk';
    let zone = '';

    const load = async () => {
      const qs = new URLSearchParams({ kind: tab });
      if (zone) qs.set('zone', zone);
      const data = await api.get(`/api/office?${qs.toString()}`);
      const occ = data.occupancy;
      const pct = occ.total ? Math.round((occ.taken / occ.total) * 100) : 0;

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Office Management</h1>
            <p class="page-subtitle">Click any desk, room, or equipment tile to toggle its reservation</p>
          </div>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${tab === 'desk' ? 'active' : ''}" data-kind="desk">Desks</button>
            <button type="button" class="pill-tab ${tab === 'room' ? 'active' : ''}" data-kind="room">Rooms</button>
            <button type="button" class="pill-tab ${tab === 'equipment' ? 'active' : ''}" data-kind="equipment">Equipment</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${zone === '' ? 'active' : ''}" data-zone="">All zones</button>
            ${['North', 'South', 'Quiet'].map((z) => `<button type="button" class="pill-tab ${zone === z ? 'active' : ''}" data-zone="${z}">${z}</button>`).join('')}
          </div>
          <div class="toolbar-group card-sub">
            <span class="badge badge-good">Free</span>
            <span class="badge">Taken</span>
            <span class="badge badge-warn">Maintenance</span>
          </div>
        </div>

        <div class="office-layout">
          <div class="card">
            <h2>${tab === 'desk' ? 'Studio Floor Plan' : tab === 'room' ? 'Meeting Rooms' : 'Shared Equipment'}</h2>
            <div class="desk-grid">
              ${data.items.map((o) => `
                <button type="button" class="desk-tile status-${esc(o.status)}" data-toggle-res="${o.id}" data-cur-status="${esc(o.status)}">
                  <strong style="font-size:var(--fs-xs)">${esc(o.code)}</strong>
                  <span style="font-size:var(--fs-xs)">${esc(o.occupant_name || o.name)}</span>
                  <span style="font-size:var(--fs-2xs);opacity:0.75">${esc(o.zone)} · ${esc(o.status)}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="card">
            <h2>Occupancy</h2>
            <p class="card-sub" style="margin:6px 0 12px">${occ.taken || 0} of ${occ.total || 0} desks taken</p>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <p class="card-sub" style="margin-top:16px">Clicking a free resource books it as <strong>Yours</strong> and persists in SQLite.</p>
          </div>
        </div>
      `;

      root.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { tab = b.dataset.kind; load(); }; });
      root.querySelectorAll('[data-zone]').forEach((b) => { b.onclick = () => { zone = b.dataset.zone; load(); }; });
      root.querySelectorAll('[data-toggle-res]').forEach((b) => {
        b.onclick = async () => {
          const cur = b.dataset.curStatus;
          const next = cur === 'Free' ? 'Yours' : cur === 'Yours' ? 'Free' : cur === 'Taken' ? 'Free' : 'Free';
          await api.patch(`/api/office/${b.dataset.toggleRes}`, { status: next, occupant_id: next === 'Yours' ? 1 : null });
          toast(`Resource updated to ${next}.`, 'good');
          load();
        };
      });
    };
    load();
  }

  async function renderLeave(root) {
    window.HoraloViews.clearTimerTick();
    let tab = 'requests';
    let statusFilter = 'Pending';

    const load = async () => {
      const data = await api.get(`/api/leave${tab === 'requests' && statusFilter ? `?status=${statusFilter}` : ''}`);
      const a = data.allowance;
      const pct = Math.min(100, Math.round(((a.used + a.pending) / a.total) * 100));

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Leave &amp; Holidays</h1>
            <p class="page-subtitle">${data.counts.pending} pending requests · ${data.holidays.length} upcoming holidays</p>
          </div>
          <button type="button" class="btn btn-primary" id="newLeaveBtn">+ Request leave</button>
        </div>

        <div class="dash-grid">
          <div class="card">
            <div class="toolbar">
              <div class="pill-tabs">
                <button type="button" class="pill-tab ${tab === 'requests' ? 'active' : ''}" data-tab="requests">Requests (${data.counts.pending})</button>
                <button type="button" class="pill-tab ${tab === 'holidays' ? 'active' : ''}" data-tab="holidays">Holidays</button>
              </div>
              ${tab === 'requests' ? `
                <div class="pill-tabs">
                  ${['Pending', 'Approved', 'Declined'].map((s) => `
                    <button type="button" class="pill-tab ${statusFilter === s ? 'active' : ''}" data-lstat="${s}">${s} · ${data.counts[s.toLowerCase()] || 0}</button>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            ${tab === 'holidays' ? `
              <div class="table-wrap"><table>
                <thead><tr><th>Holiday</th><th>Date</th><th>Region</th><th>Type</th></tr></thead>
                <tbody>
                  ${data.holidays.map((h) => `<tr><td><strong>${esc(h.name)}</strong></td><td>${esc(h.holiday_date)}</td><td>${esc(h.region)}</td><td><span class="badge">${esc(h.kind)}</span></td></tr>`).join('')}
                </tbody>
              </table></div>
            ` : `
              <div style="display:flex;flex-direction:column;gap:12px">
                ${data.items.length ? data.items.map((lv) => `
                  <div class="card" style="background:var(--well);border:0">
                    <div class="toolbar" style="margin-bottom:6px">
                      <div>
                        <strong>${esc(lv.employee_name)}</strong>
                        <span class="card-sub"> · ${esc(lv.team)}</span>
                      </div>
                      <span class="${badgeClass(lv.status)}">${esc(lv.status)}</span>
                    </div>
                    <div style="font-size:var(--fs-sm)">${esc(lv.leave_type)} · ${esc(lv.start_date)} to ${esc(lv.end_date)} (${lv.days_count} day${lv.days_count === 1 ? '' : 's'})</div>
                    ${lv.reason ? `<p class="card-sub" style="margin:6px 0 0">“${esc(lv.reason)}”</p>` : ''}
                    ${lv.status === 'Pending' ? `
                      <div class="toolbar-group" style="margin-top:10px">
                        <button type="button" class="btn btn-sm btn-primary" data-lv-approve="${lv.id}">Approve</button>
                        <button type="button" class="btn btn-sm" data-lv-decline="${lv.id}">Decline</button>
                      </div>
                    ` : ''}
                  </div>
                `).join('') : '<div class="empty-state">No leave requests in this status.</div>'}
              </div>
            `}
          </div>

          <div class="card">
            <h2>Allowance</h2>
            <div class="kpi-value">${a.left} days</div>
            <p class="card-sub" style="margin-bottom:12px">Left this year out of ${a.total} days</p>
            <div class="progress-track"><div class="progress-fill good" style="width:${pct}%"></div></div>
            <div style="display:flex;justify-content:space-between;font-size:var(--fs-xs);margin-top:12px">
              <span>Used: <strong>${a.used}d</strong></span>
              <span>Pending: <strong>${a.pending}d</strong></span>
            </div>
          </div>
        </div>
      `;

      root.querySelector('#newLeaveBtn').onclick = () => modals.openLeaveModal(load);
      root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; load(); }; });
      root.querySelectorAll('[data-lstat]').forEach((b) => { b.onclick = () => { statusFilter = b.dataset.lstat; load(); }; });
      root.querySelectorAll('[data-lv-approve]').forEach((b) => {
        b.onclick = async () => { await api.patch(`/api/leave/${b.dataset.lvApprove}`, { status: 'Approved' }); toast('Leave approved.', 'good'); load(); };
      });
      root.querySelectorAll('[data-lv-decline]').forEach((b) => {
        b.onclick = async () => { await api.patch(`/api/leave/${b.dataset.lvDecline}`, { status: 'Declined' }); toast('Leave declined.'); load(); };
      });
    };
    load();
  }

  async function renderReports(root) {
    window.HoraloViews.clearTimerTick();
    let mode = 'person';
    const data = await api.get('/api/reports');

    const draw = () => {
      const list = mode === 'person' ? data.byPerson : mode === 'project' ? data.byProject : data.byTeam;
      const maxH = Math.max(10, ...list.map((x) => Number(x.hours) || 0));

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Reports</h1>
            <p class="page-subtitle">Tracked hours analytics and safe CSV / JSON export</p>
          </div>
          <div class="page-actions">
            <a class="btn" href="/api/reports/export?dataset=time_entries&format=csv">Export CSV</a>
            <a class="btn btn-primary" href="/api/reports/export?dataset=time_entries&format=json">Export JSON</a>
          </div>
        </div>

        <div class="kpi-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div class="card"><div class="kpi-label">Productive hours</div><div class="kpi-value">${data.summary.productiveHours.toLocaleString()}h</div></div>
          <div class="card"><div class="kpi-label">Idle hours</div><div class="kpi-value">${data.summary.idleHours.toLocaleString()}h</div></div>
        </div>

        <div class="card">
          <div class="card-head">
            <h2>Hours breakdown</h2>
            <div class="pill-tabs">
              <button type="button" class="pill-tab ${mode === 'person' ? 'active' : ''}" data-rmode="person">By person</button>
              <button type="button" class="pill-tab ${mode === 'project' ? 'active' : ''}" data-rmode="project">By project</button>
              <button type="button" class="pill-tab ${mode === 'team' ? 'active' : ''}" data-rmode="team">By team</button>
            </div>
          </div>
          ${list.map((item) => `
            <div class="bar-row">
              <span class="bar-row-label">${esc(item.label)}</span>
              <div class="bar-row-track"><div class="bar-row-fill" style="width:${Math.round((item.hours / maxH) * 100)}%;${item.color ? `background:${esc(item.color)}` : ''}"></div></div>
              <span class="bar-row-val">${item.hours}h</span>
            </div>
          `).join('')}
        </div>
      `;

      root.querySelectorAll('[data-rmode]').forEach((b) => { b.onclick = () => { mode = b.dataset.rmode; draw(); }; });
    };
    draw();
  }

  async function renderSettings(root, sub = 'profile') {
    window.HoraloViews.clearTimerTick();
    let settings = await api.get('/api/settings');
    applyAppearance(settings);

    const draw = () => {
      const palettes = [
        ['graphite', 'Graphite', '#161616'],
        ['pine', 'Pine', '#1f4a3a'],
        ['harbour', 'Harbour', '#1c3d63'],
        ['terracotta', 'Terracotta', '#8b3a20'],
        ['ochre', 'Ochre', '#5e430f']
      ];

      root.innerHTML = `
        <div class="page-header">
          <div>
            <h1>Settings</h1>
            <p class="page-subtitle">Workspace preferences saved directly in SQLite — no login required</p>
          </div>
        </div>

        <div class="pill-tabs" style="margin-bottom:16px">
          ${[['profile', 'Profile'], ['workspace', 'Workspace'], ['notifications', 'Notifications'], ['appearance', 'Appearance'], ['data', 'Data']]
            .map(([k, lbl]) => `<button type="button" class="pill-tab ${sub === k ? 'active' : ''}" data-nav="/settings/${k}">${lbl}</button>`).join('')}
        </div>

        ${sub === 'appearance' ? `
          <div class="settings-layout">
            <div class="card">
              <h2>Appearance</h2>
              <div class="form-field" style="margin-top:14px">
                <label>Theme</label>
                <div class="pill-tabs">
                  ${['light', 'dark', 'system'].map((t) => `<button type="button" class="pill-tab ${settings.theme === t ? 'active' : ''}" data-set-theme="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
                </div>
              </div>
              <div class="form-field" style="margin-top:14px">
                <label>Palette</label>
                <div class="swatch-row">
                  ${palettes.map(([id, label, hex]) => `
                    <button type="button" class="swatch-btn ${settings.palette === id ? 'active' : ''}" data-set-palette="${id}">
                      <span class="swatch-dot" style="background:${hex}"></span>${label}
                    </button>
                  `).join('')}
                </div>
              </div>
              <div class="form-field" style="margin-top:14px">
                <label>Density</label>
                <div class="pill-tabs">
                  ${['comfortable', 'compact'].map((d) => `<button type="button" class="pill-tab ${settings.density === d ? 'active' : ''}" data-set-density="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}
                </div>
              </div>
              <div class="form-field" style="margin-top:14px">
                <label>Motion</label>
                <div class="pill-tabs">
                  ${['full', 'calm'].map((m) => `<button type="button" class="pill-tab ${settings.motion === m ? 'active' : ''}" data-set-motion="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}
                </div>
              </div>
              <div class="form-field" style="margin-top:14px">
                <label for="radiusRange">Roundness (${settings.radius || 16}px)</label>
                <input id="radiusRange" type="range" min="6" max="24" value="${esc(settings.radius || 16)}" />
              </div>
            </div>
            <div class="card">
              <h2>Live preview</h2>
              <p class="card-sub" style="margin:6px 0 14px">Updates instantly across the entire workspace.</p>
              <div class="kpi-value">3,078h</div>
              <div class="progress-track" style="margin:12px 0"><div class="progress-fill" style="width:74%"></div></div>
              <button type="button" class="btn btn-primary">Sample action</button>
            </div>
          </div>
        ` : sub === 'data' ? `
          <div class="card" style="max-width:620px">
            <h2>Data &amp; Export</h2>
            <p class="card-sub" style="margin:6px 0 16px">Download your SQLite records in CSV or JSON, or restore seed data.</p>
            <div class="toolbar-group">
              <a class="btn" href="/api/reports/export?dataset=time_entries&format=csv">Time entries CSV</a>
              <a class="btn" href="/api/reports/export?dataset=employees&format=csv">Employees CSV</a>
              <a class="btn" href="/api/reports/export?dataset=projects&format=csv">Projects CSV</a>
              <button type="button" class="btn" id="resetDemoBtn">Re-run demo seed</button>
            </div>
          </div>
        ` : `
          <div class="card" style="max-width:640px">
            <h2>${sub === 'workspace' ? 'Workspace' : sub === 'notifications' ? 'Notifications' : 'Profile'}</h2>
            <form id="settingsForm" novalidate style="margin-top:14px">
              <div class="form-grid">
                ${sub === 'profile' ? `
                  <div class="form-field">
                    <label for="st-name">Full name</label>
                    <input id="st-name" name="profile_name" class="input" value="${esc(settings.profile_name || '')}" />
                  </div>
                  <div class="form-field">
                    <label for="st-title">Title</label>
                    <input id="st-title" name="profile_title" class="input" value="${esc(settings.profile_title || '')}" />
                  </div>
                  <div class="form-field">
                    <label for="st-email">Work email</label>
                    <input id="st-email" name="profile_email" type="email" class="input" value="${esc(settings.profile_email || '')}" />
                  </div>
                  <div class="form-field">
                    <label for="st-phone">Phone</label>
                    <input id="st-phone" name="profile_phone" class="input" value="${esc(settings.profile_phone || '')}" />
                  </div>
                ` : sub === 'workspace' ? `
                  <div class="form-field">
                    <label for="st-ws">Workspace name</label>
                    <input id="st-ws" name="workspace_name" class="input" value="${esc(settings.workspace_name || '')}" />
                  </div>
                  <div class="form-field">
                    <label for="st-tz">Timezone</label>
                    <input id="st-tz" name="workspace_timezone" class="input" value="${esc(settings.workspace_timezone || '')}" />
                  </div>
                  <div class="form-field">
                    <label for="st-wk">Week starts</label>
                    <select id="st-wk" name="workspace_week_start" class="select">
                      <option ${settings.workspace_week_start === 'Monday' ? 'selected' : ''}>Monday</option>
                      <option ${settings.workspace_week_start === 'Sunday' ? 'selected' : ''}>Sunday</option>
                    </select>
                  </div>
                  <div class="form-field">
                    <label for="st-hrs">Standard workday (hours)</label>
                    <input id="st-hrs" name="workspace_workday_hours" type="number" class="input" value="${esc(settings.workspace_workday_hours || '8')}" />
                  </div>
                ` : `
                  <div class="form-field full"><label><input type="checkbox" name="notif_approvals" ${settings.notif_approvals === 'true' ? 'checked' : ''} /> Timesheet approval alerts</label></div>
                  <div class="form-field full"><label><input type="checkbox" name="notif_leave" ${settings.notif_leave === 'true' ? 'checked' : ''} /> Leave request alerts</label></div>
                  <div class="form-field full"><label><input type="checkbox" name="notif_budget" ${settings.notif_budget === 'true' ? 'checked' : ''} /> Project budget warning (80%)</label></div>
                  <div class="form-field full"><label><input type="checkbox" name="notif_digest" ${settings.notif_digest === 'true' ? 'checked' : ''} /> Weekly summary digest</label></div>
                `}
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save settings</button>
              </div>
            </form>
          </div>
        `}
      `;

      root.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => window.HoraloApp.navigate(b.dataset.nav); });

      const savePatch = async (patch) => {
        settings = await api.put('/api/settings', patch);
        applyAppearance(settings);
        toast('Preferences saved.', 'good');
        draw();
      };

      root.querySelectorAll('[data-set-theme]').forEach((b) => { b.onclick = () => savePatch({ theme: b.dataset.setTheme }); });
      root.querySelectorAll('[data-set-palette]').forEach((b) => { b.onclick = () => savePatch({ palette: b.dataset.setPalette }); });
      root.querySelectorAll('[data-set-density]').forEach((b) => { b.onclick = () => savePatch({ density: b.dataset.setDensity }); });
      root.querySelectorAll('[data-set-motion]').forEach((b) => { b.onclick = () => savePatch({ motion: b.dataset.setMotion }); });
      const rr = root.querySelector('#radiusRange');
      if (rr) rr.onchange = (e) => savePatch({ radius: e.target.value });

      const resetBtn = root.querySelector('#resetDemoBtn');
      if (resetBtn) resetBtn.onclick = async () => {
        await api.post('/api/settings/reset-demo', {});
        toast('Demo seed verified.', 'good');
      };

      const form = root.querySelector('#settingsForm');
      if (form) form.onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(form);
        const payload = Object.fromEntries(fd.entries());
        if (sub === 'notifications') {
          payload.notif_approvals = form.querySelector('[name="notif_approvals"]').checked ? 'true' : 'false';
          payload.notif_leave = form.querySelector('[name="notif_leave"]').checked ? 'true' : 'false';
          payload.notif_budget = form.querySelector('[name="notif_budget"]').checked ? 'true' : 'false';
          payload.notif_digest = form.querySelector('[name="notif_digest"]').checked ? 'true' : 'false';
        }
        try {
          settings = await api.put('/api/settings', payload);
          applyAppearance(settings);
          toast('Settings saved.', 'good');
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    };
    draw();
  }

  return { renderTasks, renderOffice, renderLeave, renderReports, renderSettings };
})();
