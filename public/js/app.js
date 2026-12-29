'use strict';

window.CoravieApp = (() => {
  const { esc, toast, applyAppearance } = window.HoraloUtils;
  const api = window.HoraloApi;

  const NAV_SECTIONS = [
    {
      title: 'Overview',
      items: [
        { path: '/dashboard', label: 'Dashboard' },
        { path: '/stations', label: "Today's stations", badge: '2' },
        { path: '/calendar', label: 'Calendar' },
        { path: '/appointments', label: 'Appointments' }
      ]
    },
    {
      title: 'Clients',
      items: [
        { path: '/clients', label: 'Clients' },
        { path: '/memberships', label: 'Memberships & loyalty' }
      ]
    },
    {
      title: 'Salon',
      items: [
        { path: '/services', label: 'Services & bundles' },
        { path: '/staff', label: 'Staff & commissions' },
        { path: '/checkout', label: 'Checkout' },
        { path: '/inventory', label: 'Inventory', badge: '4' }
      ]
    },
    {
      title: 'Money & reports',
      items: [
        { path: '/financials', label: 'Financials' },
        { path: '/reports', label: 'Reports' },
        { path: '/settings', label: 'Settings & backup' }
      ]
    }
  ];

  const badge = (s) => {
    const k = String(s || '').toLowerCase();
    if (['free', 'confirmed', 'completed', 'paid', 'atelier', 'bloom', 'petal'].includes(k)) return 'badge badge-good';
    if (['overdue', 'missed', 'cancelled', 'low'].includes(k)) return 'badge badge-bad';
    if (['cleaning', 'to confirm', 'open', 'on break'].includes(k)) return 'badge badge-warn';
    if (['busy', 'here now', 'with a client'].includes(k)) return 'badge badge-info';
    return 'badge';
  };

  const money = (n) => `$${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  function openModal(html, onBind) {
    const ov = document.getElementById('modalOverlay');
    const card = document.getElementById('modalCard');
    ov.hidden = false;
    card.innerHTML = html;
    const f = card.querySelector('input, select, textarea, button');
    if (f) f.focus();
    if (onBind) onBind(card);
  }
  function closeModal() {
    document.getElementById('modalOverlay').hidden = true;
    document.getElementById('modalCard').innerHTML = '';
  }

  function showFormErrors(form, errors = {}) {
    form.querySelectorAll('.field-error').forEach((e) => { e.textContent = ''; });
    form.querySelectorAll('.invalid').forEach((e) => e.classList.remove('invalid'));
    for (const [k, msg] of Object.entries(errors)) {
      const errEl = form.querySelector(`[data-err="${k}"]`);
      const fieldEl = form.querySelector(`[name="${k}"]`);
      if (errEl) errEl.textContent = msg;
      if (fieldEl) fieldEl.classList.add('invalid');
    }
  }

  function confirmDelete(title, message, onConfirm) {
    openModal(`
      <h2>${esc(title)}</h2>
      <p class="card-sub" style="margin:10px 0 18px">${esc(message)}</p>
      <div class="form-actions">
        <button type="button" class="btn" id="cCancel">Cancel</button>
        <button type="button" class="btn btn-danger" id="cConfirm">Delete</button>
      </div>
    `, (el) => {
      el.querySelector('#cCancel').onclick = closeModal;
      el.querySelector('#cConfirm').onclick = async () => {
        await onConfirm();
        closeModal();
      };
    });
  }

  async function openClientModal(existing = null, onSaved = () => {}) {
    const isEdit = Boolean(existing);
    openModal(`
      <h2>${isEdit ? 'Edit client' : 'New client'}</h2>
      <form id="clientForm" novalidate style="margin-top:12px">
        <div class="form-grid">
          <div class="form-field"><label>Full name *</label><input name="name" class="input" value="${esc(existing?.name || '')}" /><span class="field-error" data-err="name"></span></div>
          <div class="form-field"><label>Email *</label><input name="email" type="email" class="input" value="${esc(existing?.email || '')}" /><span class="field-error" data-err="email"></span></div>
          <div class="form-field"><label>Phone</label><input name="phone" class="input" value="${esc(existing?.phone || '')}" /></div>
          <div class="form-field"><label>Membership</label>
            <select name="membership" class="select">${['None','Petal','Bloom','Atelier'].map((m) => `<option ${existing?.membership === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
          </div>
          <div class="form-field full"><label>Notes</label><textarea name="notes" class="textarea">${esc(existing?.notes || '')}</textarea></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="mCancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save client' : 'Create client'}</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#mCancel').onclick = closeModal;
      el.querySelector('#clientForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const payload = Object.fromEntries(new FormData(form).entries());
        try {
          if (isEdit) await api.patch(`/api/clients/${existing.id}`, payload);
          else await api.post('/api/clients', payload);
          toast(isEdit ? 'Client updated.' : 'Client added.', 'good');
          closeModal();
          onSaved();
        } catch (err) {
          showFormErrors(form, err.errors);
          if (!Object.keys(err.errors || {}).length) toast(err.message, 'error');
        }
      };
    });
  }

  async function openBookingModal(onSaved = () => {}) {
    const [cl, sf, sv] = await Promise.all([api.get('/api/clients'), api.get('/api/staff'), api.get('/api/services')]);
    openModal(`
      <h2>New booking</h2>
      <form id="bookForm" novalidate style="margin-top:12px">
        <div class="form-grid">
          <div class="form-field"><label>Client *</label>
            <select name="client_id" class="select">${cl.items.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
          </div>
          <div class="form-field"><label>Service *</label>
            <select name="service_id" class="select">${sv.items.map((s) => `<option value="${s.id}">${esc(s.name)} (${money(s.price)})</option>`).join('')}</select>
          </div>
          <div class="form-field"><label>Stylist</label>
            <select name="staff_id" class="select">${sf.items.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
          </div>
          <div class="form-field"><label>Date *</label><input name="appt_date" type="date" class="input" value="2026-12-30" /><span class="field-error" data-err="appt_date"></span></div>
          <div class="form-field"><label>Start time</label><input name="start_time" type="time" class="input" value="14:00" /></div>
          <div class="form-field full"><label>Notes</label><textarea name="notes" class="textarea"></textarea></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" id="mCancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Confirm booking</button>
        </div>
      </form>
    `, (el) => {
      el.querySelector('#mCancel').onclick = closeModal;
      el.querySelector('#bookForm').onsubmit = async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        try {
          await api.post('/api/appointments', Object.fromEntries(new FormData(form).entries()));
          toast('Booking confirmed.', 'good');
          closeModal();
          onSaved();
        } catch (err) {
          showFormErrors(form, err.errors);
          toast(err.message, 'error');
        }
      };
    });
  }

  function renderSidebar(currentPath) {
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = NAV_SECTIONS.map((sec) => `
      <div class="nav-section-title">${sec.title}</div>
      ${sec.items.map((it) => {
        const active = currentPath === it.path || (it.path === '/clients' && currentPath.startsWith('/clients'));
        return `<button type="button" class="nav-item ${active ? 'active' : ''}" data-nav="${it.path}">
          <span class="nav-label">${it.label}</span>
          ${it.badge ? `<span class="nav-badge">${it.badge}</span>` : ''}
        </button>`;
      }).join('')}
    `).join('');
    nav.querySelectorAll('[data-nav]').forEach((b) => {
      b.onclick = () => {
        document.getElementById('sidebar').classList.remove('mobile-open');
        document.getElementById('sidebarBackdrop').hidden = true;
        navigate(b.dataset.nav);
      };
    });
    document.querySelectorAll('.tabbar-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.nav === currentPath);
    });
  }

  async function renderDashboard(root) {
    const d = await api.get('/api/dashboard');
    const maxTak = Math.max(100, ...d.takingsSeries.map((x) => x.value));
    const maxRev = Math.max(100, ...d.serviceMix.map((x) => x.revenue || 0));
    root.innerHTML = `
      <div class="page-header">
        <div><h1>Halcyon Row Salon</h1><p class="page-subtitle">Today on the floor · Wednesday, Dec 30, 2026</p></div>
        <div class="page-actions">
          <button type="button" class="btn" data-nav="/checkout">Checkout</button>
          <button type="button" class="btn btn-primary" id="dBookBtn">+ New booking</button>
        </div>
      </div>
      <section class="kpi-grid kpi-grid-5">
        <div class="card"><div class="kpi-label">Taken today</div><div class="kpi-value">${money(d.kpis.takenToday)}</div><div class="kpi-delta down">↓ 6.1% vs avg</div></div>
        <div class="card"><div class="kpi-label">Bookings today</div><div class="kpi-value">${d.kpis.bookingsToday}</div><div class="kpi-delta up">Active schedule</div></div>
        <div class="card"><div class="kpi-label">Chairs filled</div><div class="kpi-value">${d.kpis.chairsFilledPct}%</div><div class="kpi-delta up">Floor live</div></div>
        <div class="card"><div class="kpi-label">Month so far</div><div class="kpi-value">${money(d.kpis.monthSoFar)}</div><div class="kpi-delta up">↑ 8.6%</div></div>
        <div class="card"><div class="kpi-label">Still to pay</div><div class="kpi-value">${money(d.kpis.stillToPay)}</div><div class="card-sub">${d.kpis.openTicketsCount} open tickets</div></div>
      </section>
      <section class="dash-grid">
        <div class="card">
          <div class="card-head"><h2>Takings (7 days)</h2><span class="card-sub">Daily paid totals</span></div>
          ${d.takingsSeries.map((t) => `<div class="bar-row"><span class="bar-row-label">${t.label}</span><div class="bar-row-track"><div class="bar-row-fill" style="width:${Math.round((t.value / maxTak) * 100)}%"></div></div><span class="bar-row-val">${money(t.value)}</span></div>`).join('')}
        </div>
        <div class="card">
          <div class="card-head"><h2>Where it comes from</h2><span class="card-sub">By category</span></div>
          ${d.serviceMix.slice(0, 6).map((m) => `<div class="bar-row"><span class="bar-row-label">${esc(m.category)}</span><div class="bar-row-track"><div class="bar-row-fill" style="width:${Math.round(((m.revenue || 0) / maxRev) * 100)}%;background:var(--accent-2)"></div></div><span class="bar-row-val">${money(m.revenue)}</span></div>`).join('')}
        </div>
      </section>
      <section class="dash-grid">
        <div class="card">
          <div class="card-head"><h2>Next up</h2><button type="button" class="btn btn-sm" data-nav="/appointments">View all</button></div>
          <div class="table-wrap"><table>
            <thead><tr><th>Guest</th><th>Time</th><th>Service</th><th>With</th><th>Status</th></tr></thead>
            <tbody>${d.nextUp.map((a) => `<tr><td><strong>${esc(a.client_name)}</strong></td><td>${esc(a.start_time)}</td><td>${esc(a.service_name || 'Service')}</td><td>${esc(a.staff_name || '—')}</td><td><span class="${badge(a.status)}">${esc(a.status)}</span></td></tr>`).join('')}</tbody>
          </table></div>
        </div>
        <div class="card">
          <div class="card-head"><h2>Closest to goal</h2><button type="button" class="btn btn-sm" data-nav="/staff">Team</button></div>
          ${d.closestToGoal.map((s) => {
            const pct = Math.min(100, Math.round((s.month_sales / s.month_goal) * 100));
            return `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:var(--fs-sm);margin-bottom:4px"><strong>${esc(s.name)}</strong><span>${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;
          }).join('')}
        </div>
      </section>
    `;
    root.querySelector('#dBookBtn').onclick = () => openBookingModal(() => renderDashboard(root));
    root.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => navigate(b.dataset.nav); });
  }

  async function renderClients(root, defaultTab = 'everyone') {
    let tab = defaultTab;
    let filter = 'all';
    let q = '';
    let sort = 'spent';

    const load = async () => {
      const f = tab === 'winback' ? 'winback' : filter;
      const d = await api.get(`/api/clients?filter=${f}&q=${encodeURIComponent(q)}&sort=${sort}`);
      const c = d.counts;
      root.innerHTML = `
        <div class="page-header">
          <div><h1>Clients</h1><p class="page-subtitle">${c.all_count} guests · ${c.members_count} members · ${c.winback_count} to win back</p></div>
          <div class="page-actions">
            <a class="btn" href="/api/export/clients">Export</a>
            <button type="button" class="btn btn-primary" id="newClientBtn">+ New client</button>
          </div>
        </div>
        <div class="toolbar">
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${tab === 'everyone' ? 'active' : ''}" data-ctab="everyone">Everyone</button>
            <button type="button" class="pill-tab ${tab === 'winback' ? 'active' : ''}" data-ctab="winback">Win back (${c.winback_count})</button>
          </div>
          ${tab === 'everyone' ? `
            <div class="toolbar-group">
              <input class="input" id="clSearch" style="width:190px" placeholder="Search clients…" value="${esc(q)}" />
              <select class="select" id="clSort" style="width:130px">
                <option value="spent" ${sort === 'spent' ? 'selected' : ''}>Most spent</option>
                <option value="name" ${sort === 'name' ? 'selected' : ''}>Name A–Z</option>
                <option value="visits" ${sort === 'visits' ? 'selected' : ''}>Most visits</option>
              </select>
            </div>
          ` : ''}
        </div>
        ${tab === 'everyone' ? `
          <div class="pill-tabs" style="margin-bottom:14px">
            ${[['all', `All ${c.all_count}`], ['members', `Members ${c.members_count}`], ['new', `New ${c.new_count}`], ['topay', `To pay ${c.topay_count}`]]
              .map(([id, lbl]) => `<button type="button" class="pill-tab ${filter === id ? 'active' : ''}" data-cfilt="${id}">${lbl}</button>`).join('')}
          </div>
          <div class="card"><div class="table-wrap"><table>
            <thead><tr><th>Client</th><th>Membership</th><th>Visits</th><th>Spent</th><th>Last seen</th><th>Next visit</th><th>Actions</th></tr></thead>
            <tbody>${d.items.length ? d.items.map((x) => `
              <tr>
                <td><div style="display:flex;align-items:center;gap:9px"><span class="avatar avatar-sm" style="background:${esc(x.avatar_color)}">${esc(x.initials)}</span><div><strong>${esc(x.name)}</strong><div class="card-sub">${esc(x.email)}</div></div></div></td>
                <td><span class="${badge(x.membership)}">${esc(x.membership)}</span></td>
                <td>${x.visits}</td><td><strong>${money(x.spent)}</strong></td>
                <td>${esc(x.last_seen || '—')}</td><td>${esc(x.next_visit || '—')}</td>
                <td><div class="toolbar-group"><button type="button" class="btn btn-sm" data-cedit="${x.id}">Edit</button><button type="button" class="btn btn-sm" data-cdel="${x.id}">Delete</button></div></td>
              </tr>
            `).join('') : '<tr><td colspan="7" class="empty-state">No clients match your search.</td></tr>'}</tbody>
          </table></div></div>
        ` : `
          <div class="proj-grid">${d.items.map((x) => `
            <div class="card">
              <div class="card-head"><strong>${esc(x.name)}</strong><span class="badge badge-warn">Gone quiet</span></div>
              <p class="card-sub">Last seen ${esc(x.last_seen || '—')} · Total spent ${money(x.spent)}</p>
              <p class="card-sub" style="margin:6px 0 12px">${esc(x.notes || 'Ready for a personal check-in.')}</p>
              <div class="toolbar-group"><button type="button" class="btn btn-sm" data-book-wb="${x.id}">Book visit</button></div>
            </div>
          `).join('')}</div>
        `}
      `;
      root.querySelector('#newClientBtn').onclick = () => openClientModal(null, load);
      root.querySelectorAll('[data-ctab]').forEach((b) => { b.onclick = () => { tab = b.dataset.ctab; load(); }; });
      root.querySelectorAll('[data-cfilt]').forEach((b) => { b.onclick = () => { filter = b.dataset.cfilt; load(); }; });
      const s = root.querySelector('#clSearch');
      if (s) s.oninput = (e) => { q = e.target.value; clearTimeout(window.__cs); window.__cs = setTimeout(load, 200); };
      const so = root.querySelector('#clSort');
      if (so) so.onchange = (e) => { sort = e.target.value; load(); };
      root.querySelectorAll('[data-cedit]').forEach((b) => {
        b.onclick = () => { const it = d.items.find((x) => x.id === Number(b.dataset.cedit)); if (it) openClientModal(it, load); };
      });
      root.querySelectorAll('[data-cdel]').forEach((b) => {
        b.onclick = () => confirmDelete('Delete client?', 'Removes client record permanently from SQLite.', async () => {
          await api.del(`/api/clients/${b.dataset.cdel}`);
          toast('Client removed.', 'good');
          load();
        });
      });
      root.querySelectorAll('[data-book-wb]').forEach((b) => { b.onclick = () => openBookingModal(load); });
    };
    load();
  }

  async function renderStations(root) {
    const d = await api.get('/api/stations');
    const busy = d.items.filter((x) => x.status === 'Busy').length;
    const free = d.items.filter((x) => x.status === 'Free').length;
    const overdue = d.items.filter((x) => x.status === 'Overdue').length;
    root.innerHTML = `
      <div class="page-header"><div><h1>Today's stations</h1><p class="page-subtitle">Click any station to cycle Free → Busy → Cleaning</p></div></div>
      <section class="kpi-grid"><div class="card"><div class="kpi-label">In the chair</div><div class="kpi-value">${busy}</div></div><div class="card"><div class="kpi-label">Free now</div><div class="kpi-value">${free}</div></div><div class="card"><div class="kpi-label">Running over</div><div class="kpi-value">${overdue}</div></div><div class="card"><div class="kpi-label">Total stations</div><div class="kpi-value">${d.items.length}</div></div></section>
      <div class="desk-grid">${d.items.map((st) => `
        <button type="button" class="desk-tile status-${st.status === 'Free' ? 'Free' : st.status === 'Overdue' ? 'Maintenance' : 'Taken'}" data-st="${st.id}" data-cur="${st.status}">
          <strong>${esc(st.code)} · ${esc(st.name)}</strong>
          <span class="card-sub">${esc(st.zone)}</span>
          <span style="font-size:var(--fs-xs)">${esc(st.client_name || st.service_name || 'Available')}</span>
          <span class="${badge(st.status)}">${esc(st.status)}</span>
        </button>
      `).join('')}</div>
    `;
    root.querySelectorAll('[data-st]').forEach((b) => {
      b.onclick = async () => {
        const next = b.dataset.cur === 'Free' ? 'Busy' : b.dataset.cur === 'Busy' ? 'Cleaning' : 'Free';
        await api.patch(`/api/stations/${b.dataset.st}`, { status: next });
        toast(`Station set to ${next}.`, 'good');
        renderStations(root);
      };
    });
  }

  async function renderAppointments(root) {
    let tab = 'upcoming';
    const load = async () => {
      const d = await api.get(`/api/appointments?tab=${tab}`);
      root.innerHTML = `
        <div class="page-header"><div><h1>Appointments</h1><p class="page-subtitle">${d.items.length} bookings shown</p></div><button type="button" class="btn btn-primary" id="newApptBtn">+ New booking</button></div>
        <div class="pill-tabs" style="margin-bottom:14px">
          ${[['upcoming','Upcoming'],['past','Past'],['missed','Missed & cancelled']].map(([k,l]) => `<button type="button" class="pill-tab ${tab===k?'active':''}" data-atab="${k}">${l}</button>`).join('')}
        </div>
        <div class="card"><div class="table-wrap"><table>
          <thead><tr><th>Client</th><th>When</th><th>Service</th><th>With</th><th>Value</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${d.items.length ? d.items.map((a) => `
            <tr><td><strong>${esc(a.client_name)}</strong></td><td>${esc(a.appt_date)} · ${esc(a.start_time)}</td><td>${esc(a.service_name || '—')}</td><td>${esc(a.staff_name || '—')}</td><td>${money(a.value)}</td><td><span class="${badge(a.status)}">${esc(a.status)}</span></td>
            <td><button type="button" class="btn btn-sm" data-adone="${a.id}">Complete</button></td></tr>
          `).join('') : '<tr><td colspan="7" class="empty-state">No appointments in this tab.</td></tr>'}</tbody>
        </table></div></div>
      `;
      root.querySelector('#newApptBtn').onclick = () => openBookingModal(load);
      root.querySelectorAll('[data-atab]').forEach((b) => { b.onclick = () => { tab = b.dataset.atab; load(); }; });
      root.querySelectorAll('[data-adone]').forEach((b) => {
        b.onclick = async () => { await api.patch(`/api/appointments/${b.dataset.adone}`, { status: 'Completed' }); toast('Appointment completed.', 'good'); load(); };
      });
    };
    load();
  }

  async function renderSimpleList(root, type) {
    if (type === 'calendar') {
      const d = await api.get('/api/appointments?tab=upcoming');
      root.innerHTML = `<div class="page-header"><div><h1>Calendar</h1><p class="page-subtitle">Schedule overview · Dec 30, 2026</p></div><button type="button" class="btn btn-primary" id="calBook">+ New booking</button></div>
      <div class="proj-grid">${d.items.map((a) => `<div class="card"><strong>${esc(a.start_time)} · ${esc(a.client_name)}</strong><div class="card-sub">${esc(a.service_name)} with ${esc(a.staff_name)}</div><span class="${badge(a.status)}" style="margin-top:8px">${esc(a.status)}</span></div>`).join('')}</div>`;
      root.querySelector('#calBook').onclick = () => openBookingModal(() => renderSimpleList(root, 'calendar'));
    } else if (type === 'memberships') {
      const d = await api.get('/api/clients?filter=members');
      root.innerHTML = `<div class="page-header"><div><h1>Memberships &amp; loyalty</h1><p class="page-subtitle">${d.items.length} active members</p></div></div>
      <section class="dash-grid-3">
        ${[['Petal','$39/mo','1 monthly express blowdry + 5% retail'],['Bloom','$79/mo','1 cut or manicure + 10% retail'],['Atelier','$149/mo','Unlimited gloss & priority booking']].map(([n,p,b]) => `<div class="card"><h2>${n}</h2><div class="kpi-value">${p}</div><p class="card-sub">${b}</p></div>`).join('')}
      </section>
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Member</th><th>Plan</th><th>Points</th><th>Spent</th></tr></thead><tbody>${d.items.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td><span class="${badge(m.membership)}">${m.membership}</span></td><td>${m.loyalty_points}</td><td>${money(m.spent)}</td></tr>`).join('')}</tbody></table></div></div>`;
    } else if (type === 'services') {
      const d = await api.get('/api/services');
      root.innerHTML = `<div class="page-header"><div><h1>Services &amp; bundles</h1><p class="page-subtitle">${d.items.length} salon offerings</p></div></div>
      <div class="emp-grid">${d.items.map((s) => `<div class="card"><div class="card-head"><strong>${esc(s.name)}</strong><span class="badge">${esc(s.category)}</span></div><p class="card-sub">${esc(s.description)}</p><div class="emp-card-stats"><strong>${money(s.price)}</strong><span>${s.duration_minutes} min · ${s.sales_30d} sold</span></div></div>`).join('')}</div>`;
    } else if (type === 'staff') {
      const d = await api.get('/api/staff');
      root.innerHTML = `<div class="page-header"><div><h1>Staff &amp; commissions</h1><p class="page-subtitle">${d.items.length} stylists &amp; artists</p></div></div>
      <div class="emp-grid">${d.items.map((s) => {
        const pct = Math.min(100, Math.round((s.month_sales / s.month_goal) * 100));
        return `<div class="card"><div class="emp-card-head"><div style="display:flex;gap:10px;align-items:center"><span class="avatar" style="background:${esc(s.avatar_color)}">${esc(s.initials)}</span><div><strong>${esc(s.name)}</strong><div class="card-sub">${esc(s.role)}</div></div></div><span class="${badge(s.status)}">${esc(s.status)}</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><div class="emp-card-stats" style="border:0"><span>Month: <strong>${money(s.month_sales)}</strong></span><span>Goal: <strong>${pct}%</strong></span></div></div>`;
      }).join('')}</div>`;
    }
  }

  async function renderCheckout(root) {
    const [cl, sv, sf, tk] = await Promise.all([api.get('/api/clients'), api.get('/api/services'), api.get('/api/staff'), api.get('/api/tickets')]);
    let cart = [];
    let tipPct = 18;
    const draw = () => {
      const sub = cart.reduce((a, x) => a + x.price, 0);
      const tip = Math.round(sub * (tipPct / 100));
      const total = sub + tip;
      root.innerHTML = `
        <div class="page-header"><div><h1>Checkout</h1><p class="page-subtitle">Point-of-sale register &amp; open tickets</p></div><a class="btn" href="/api/export/tickets">Export tickets</a></div>
        <div class="dash-grid">
          <div class="card"><h2>Services catalog</h2><div class="desk-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">${sv.items.slice(0,9).map((s) => `<button type="button" class="desk-tile" data-add-svc="${s.id}"><strong>${esc(s.name)}</strong><span class="card-sub">${money(s.price)}</span></button>`).join('')}</div></div>
          <div class="card">
            <h2>Ticket</h2>
            <div class="form-field" style="margin:10px 0"><label>Client</label><select id="posClient" class="select">${cl.items.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
            <div class="form-field" style="margin:10px 0"><label>Served by</label><select id="posStaff" class="select">${sf.items.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
            <div style="min-height:60px;margin:10px 0">${cart.length ? cart.map((i, idx) => `<div style="display:flex;justify-content:space-between;font-size:var(--fs-sm);padding:4px 0"><span>${esc(i.name)}</span><span>${money(i.price)} <button type="button" class="btn btn-sm btn-ghost" data-rm="${idx}">×</button></span></div>`).join('') : '<div class="card-sub">Tap a service to add it.</div>'}</div>
            <div class="pill-tabs" style="margin-bottom:10px">${[0,15,18,20,25].map((p) => `<button type="button" class="pill-tab ${tipPct===p?'active':''}" data-tip="${p}">${p === 0 ? 'No tip' : p + '%'}</button>`).join('')}</div>
            <div style="display:flex;justify-content:space-between;font-weight:700;margin:10px 0"><span>Total</span><span>${money(total)}</span></div>
            <div class="toolbar-group"><button type="button" class="btn btn-primary" id="payCardBtn">Card ${money(total)}</button><button type="button" class="btn" id="payCashBtn">Cash</button></div>
          </div>
        </div>
        <div class="card"><div class="card-head"><h2>Recent tickets</h2></div><div class="table-wrap"><table><thead><tr><th>Client</th><th>Method</th><th>Total</th><th>Status</th></tr></thead><tbody>${tk.items.map((t) => `<tr><td>${esc(t.client_name || 'Walk-in')}</td><td>${esc(t.payment_method)}</td><td>${money(t.total)}</td><td><span class="${badge(t.status)}">${esc(t.status)}</span></td></tr>`).join('')}</tbody></table></div></div>
      `;
      root.querySelectorAll('[data-add-svc]').forEach((b) => { b.onclick = () => { const s = sv.items.find((x) => x.id === Number(b.dataset.addSvc)); if (s) { cart.push({ name: s.name, price: s.price }); draw(); } }; });
      root.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { cart.splice(Number(b.dataset.rm), 1); draw(); }; });
      root.querySelectorAll('[data-tip]').forEach((b) => { b.onclick = () => { tipPct = Number(b.dataset.tip); draw(); }; });
      const submitPay = async (method) => {
        if (!cart.length) { toast('Add a service first.', 'error'); return; }
        await api.post('/api/tickets', { client_id: root.querySelector('#posClient').value, staff_id: root.querySelector('#posStaff').value, subtotal: sub, tip, payment_method: method, items: cart });
        toast(`Ticket recorded (${method}).`, 'good');
        renderCheckout(root);
      };
      root.querySelector('#payCardBtn').onclick = () => submitPay('Card');
      root.querySelector('#payCashBtn').onclick = () => submitPay('Cash');
    };
    draw();
  }

  async function renderInventory(root) {
    const d = await api.get('/api/inventory');
    root.innerHTML = `
      <div class="page-header"><div><h1>Inventory</h1><p class="page-subtitle">${d.items.length} retail &amp; back-bar products</p></div><a class="btn" href="/api/export/inventory">Export CSV</a></div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Product</th><th>SKU</th><th>Kind</th><th>Stock</th><th>On order</th><th>Cost</th><th>Price</th><th>Actions</th></tr></thead>
        <tbody>${d.items.map((i) => `
          <tr><td><strong>${esc(i.name)}</strong></td><td>${esc(i.sku)}</td><td>${esc(i.kind)}</td>
          <td><span class="${i.stock <= i.reorder_level ? 'badge badge-bad' : 'badge badge-good'}">${i.stock}</span></td>
          <td>${i.on_order}</td><td>${money(i.cost)}</td><td>${i.price ? money(i.price) : '—'}</td>
          <td><div class="toolbar-group"><button type="button" class="btn btn-sm" data-inv="${i.id}" data-d="-1" ${i.stock <= 0 ? 'disabled' : ''} aria-label="Decrease ${esc(i.name)} stock">-</button><button type="button" class="btn btn-sm" data-inv="${i.id}" data-d="1" aria-label="Increase ${esc(i.name)} stock">+</button><button type="button" class="btn btn-sm btn-primary" data-reord="${i.id}">Reorder</button></div></td></tr>
        `).join('')}</tbody>
      </table></div></div>
    `;
    root.querySelectorAll('[data-inv]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          await api.patch(`/api/inventory/${b.dataset.inv}`, { delta: Number(b.dataset.d) });
          await renderInventory(root);
        } catch (err) {
          toast(err.message || 'Could not update stock.', 'error');
          b.disabled = false;
        }
      };
    });
    root.querySelectorAll('[data-reord]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          await api.patch(`/api/inventory/${b.dataset.reord}`, { reorder: true });
          toast('Reorder (+12 units) queued.', 'good');
          await renderInventory(root);
        } catch (err) {
          toast(err.message || 'Could not queue reorder.', 'error');
          b.disabled = false;
        }
      };
    });
  }

  async function renderFinancials(root) {
    const d = await api.get('/api/financials');
    root.innerHTML = `
      <div class="page-header"><div><h1>Financials</h1><p class="page-subtitle">Monthly revenue, costs, and profit</p></div><button type="button" class="btn btn-primary" id="logExpBtn">+ Log expense</button></div>
      <section class="kpi-grid"><div class="card"><div class="kpi-label">Income</div><div class="kpi-value">${money(d.income)}</div></div><div class="card"><div class="kpi-label">Costs</div><div class="kpi-value">${money(d.costs)}</div></div><div class="card"><div class="kpi-label">Left over</div><div class="kpi-value">${money(d.profit)}</div></div><div class="card"><div class="kpi-label">Margin</div><div class="kpi-value">${d.income ? Math.round((d.profit / d.income) * 100) : 0}%</div></div></section>
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Expense</th><th>Category</th><th>Date</th><th>Amount</th></tr></thead><tbody>${d.expenses.map((e) => `<tr><td><strong>${esc(e.title)}</strong></td><td>${esc(e.category)}</td><td>${esc(e.expense_date)}</td><td>${money(e.amount)}</td></tr>`).join('')}</tbody></table></div></div>
    `;
    root.querySelector('#logExpBtn').onclick = () => openModal(`
      <h2>Log expense</h2>
      <form id="expForm" style="margin-top:12px">
        <div class="form-grid">
          <div class="form-field full"><label>Title *</label><input name="title" class="input" /><span class="field-error" data-err="title"></span></div>
          <div class="form-field"><label>Category</label><select name="category" class="select">${['Supplies','Payroll','Rent','Marketing','Utilities','Other'].map((c) => `<option>${c}</option>`).join('')}</select></div>
          <div class="form-field"><label>Amount *</label><input name="amount" type="number" step="0.01" class="input" /><span class="field-error" data-err="amount"></span></div>
        </div>
        <div class="form-actions"><button type="button" class="btn" id="eCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
      </form>
    `, (el) => {
      el.querySelector('#eCancel').onclick = closeModal;
      el.querySelector('#expForm').onsubmit = async (ev) => {
        ev.preventDefault();
        try { await api.post('/api/expenses', Object.fromEntries(new FormData(ev.currentTarget).entries())); toast('Expense logged.', 'good'); closeModal(); renderFinancials(root); }
        catch (err) { showFormErrors(ev.currentTarget, err.errors); }
      };
    });
  }

  async function renderReports(root) {
    const d = await api.get('/api/reports');
    const maxS = Math.max(100, ...d.byStaff.map((x) => x.value));
    root.innerHTML = `
      <div class="page-header"><div><h1>Reports</h1><p class="page-subtitle">Revenue breakdown by team &amp; service category</p></div><a class="btn btn-primary" href="/api/export/clients">Export clients CSV</a></div>
      <div class="dash-grid">
        <div class="card"><h2>Sales by stylist</h2><div style="margin-top:12px">${d.byStaff.map((x) => `<div class="bar-row"><span class="bar-row-label">${esc(x.label)}</span><div class="bar-row-track"><div class="bar-row-fill" style="width:${Math.round((x.value / maxS) * 100)}%"></div></div><span class="bar-row-val">${money(x.value)}</span></div>`).join('')}</div></div>
        <div class="card"><h2>Top clients</h2><div style="margin-top:12px">${d.topClients.map((x) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)"><span>${esc(x.label)}</span><strong>${money(x.value)}</strong></div>`).join('')}</div></div>
      </div>
    `;
  }

  async function renderSettings(root, sub = 'profile') {
    let settings = await api.get('/api/settings');
    applyAppearance(settings);
    const draw = () => {
      root.innerHTML = `
        <div class="page-header"><div><h1>Settings &amp; backup</h1><p class="page-subtitle">Login-free workspace settings persisted in SQLite (no PIN or password gate)</p></div></div>
        <div class="pill-tabs" style="margin-bottom:16px">
          <button type="button" class="pill-tab ${sub==='profile'?'active':''}" data-nav="/settings">Profile</button>
          <button type="button" class="pill-tab ${sub==='appearance'?'active':''}" data-nav="/settings/appearance">Appearance</button>
        </div>
        ${sub === 'appearance' ? `
          <div class="card" style="max-width:600px">
            <h2>Appearance</h2>
            <div class="form-field" style="margin-top:12px"><label>Theme</label><div class="pill-tabs">${['light','dark'].map((t) => `<button type="button" class="pill-tab ${settings.theme===t?'active':''}" data-th="${t}">${t}</button>`).join('')}</div></div>
            <div class="form-field" style="margin-top:12px"><label>Palette</label><div class="swatch-row">${[['ink','Ink','#2a2c33'],['berry','Berry','#bc1958'],['fern','Fern','#23704a'],['terracotta','Terracotta','#b8472a'],['lagoon','Lagoon','#0b7285']].map(([id,l,h]) => `<button type="button" class="swatch-btn ${settings.palette===id?'active':''}" data-pal="${id}"><span class="swatch-dot" style="background:${h}"></span>${l}</button>`).join('')}</div></div>
            <div class="form-field" style="margin-top:12px"><label>Motion</label><div class="pill-tabs">${['full','calm'].map((m) => `<button type="button" class="pill-tab ${settings.motion===m?'active':''}" data-mo="${m}">${m}</button>`).join('')}</div></div>
          </div>
        ` : `
          <div class="card" style="max-width:600px">
            <h2>Profile &amp; salon</h2>
            <form id="setForm" style="margin-top:12px">
              <div class="form-grid">
                <div class="form-field"><label>Full name</label><input name="profile_name" class="input" value="${esc(settings.profile_name || '')}" /></div>
                <div class="form-field"><label>Role</label><input name="profile_role" class="input" value="${esc(settings.profile_role || '')}" /></div>
                <div class="form-field full"><label>Work email</label><input name="profile_email" type="email" class="input" value="${esc(settings.profile_email || '')}" /></div>
                <div class="form-field full"><label>Salon name</label><input name="salon_name" class="input" value="${esc(settings.salon_name || '')}" /></div>
              </div>
              <div class="form-actions"><button type="submit" class="btn btn-primary">Save profile</button></div>
            </form>
          </div>
        `}
      `;
      root.querySelectorAll('[data-nav]').forEach((b) => { b.onclick = () => navigate(b.dataset.nav); });
      const patch = async (p) => { settings = await api.put('/api/settings', p); applyAppearance(settings); toast('Saved.', 'good'); draw(); };
      root.querySelectorAll('[data-th]').forEach((b) => { b.onclick = () => patch({ theme: b.dataset.th }); });
      root.querySelectorAll('[data-pal]').forEach((b) => { b.onclick = () => patch({ palette: b.dataset.pal }); });
      root.querySelectorAll('[data-mo]').forEach((b) => { b.onclick = () => patch({ motion: b.dataset.mo }); });
      const f = root.querySelector('#setForm');
      if (f) f.onsubmit = async (ev) => { ev.preventDefault(); await patch(Object.fromEntries(new FormData(f).entries())); };
    };
    draw();
  }

  async function renderRoute(path) {
    const p = path === '/' ? '/dashboard' : path.replace(/\/+$/, '');
    renderSidebar(p);
    const root = document.getElementById('mainContent');
    try {
      if (p === '/dashboard') await renderDashboard(root);
      else if (p === '/clients') await renderClients(root, 'everyone');
      else if (p === '/clients/winback') await renderClients(root, 'winback');
      else if (p === '/stations') await renderStations(root);
      else if (p === '/appointments') await renderAppointments(root);
      else if (p === '/calendar') await renderSimpleList(root, 'calendar');
      else if (p === '/memberships') await renderSimpleList(root, 'memberships');
      else if (p === '/services') await renderSimpleList(root, 'services');
      else if (p === '/staff') await renderSimpleList(root, 'staff');
      else if (p === '/checkout') await renderCheckout(root);
      else if (p === '/inventory') await renderInventory(root);
      else if (p === '/financials') await renderFinancials(root);
      else if (p === '/reports') await renderReports(root);
      else if (p === '/settings/appearance') await renderSettings(root, 'appearance');
      else if (p === '/settings') await renderSettings(root, 'profile');
      else await renderDashboard(root);
    } catch (err) {
      root.innerHTML = `<div class="card empty-state"><strong>Load failed</strong><p>${esc(err.message)}</p></div>`;
    }
  }

  function navigate(path) {
    const target = path === '/' ? '/dashboard' : path;
    if (window.location.pathname !== target) window.history.pushState({}, '', target);
    renderRoute(target);
  }

  async function init() {
    try { applyAppearance(await api.get('/api/settings')); } catch (_) {}
    document.getElementById('sidebarCollapseBtn').onclick = () => document.getElementById('appShell').classList.toggle('sidebar-mini');
    document.getElementById('mobileMenuBtn').onclick = () => {
      document.getElementById('sidebar').classList.add('mobile-open');
      document.getElementById('sidebarBackdrop').hidden = false;
    };
    document.getElementById('sidebarBackdrop').onclick = () => {
      document.getElementById('sidebar').classList.remove('mobile-open');
      document.getElementById('sidebarBackdrop').hidden = true;
    };
    document.getElementById('themeToggleBtn').onclick = async () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { await api.put('/api/settings', { theme: next }); } catch (_) {}
    };
    document.getElementById('quickBookBtn').onclick = () => openBookingModal(() => renderRoute(window.location.pathname));
    document.querySelectorAll('[data-nav]').forEach((el) => { el.onclick = (e) => { e.preventDefault(); navigate(el.dataset.nav); }; });
    document.getElementById('modalOverlay').onclick = (e) => { if (e.target.id === 'modalOverlay') closeModal(); };
    document.getElementById('globalSearchTrigger').onclick = () => { document.getElementById('searchOverlay').hidden = false; document.getElementById('globalSearchInput').focus(); };
    document.getElementById('closeSearchBtn').onclick = () => { document.getElementById('searchOverlay').hidden = true; };
    document.getElementById('globalSearchInput').oninput = async (e) => {
      const q = e.target.value.trim();
      const box = document.getElementById('globalSearchResults');
      if (!q) { box.innerHTML = ''; return; }
      const r = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
      box.innerHTML = [
        ...r.clients.map((x) => `<button type="button" class="menu-item" data-snav="/clients">Client · <strong>${esc(x.name)}</strong></button>`),
        ...r.services.map((x) => `<button type="button" class="menu-item" data-snav="/services">Service · <strong>${esc(x.name)}</strong></button>`),
        ...r.staff.map((x) => `<button type="button" class="menu-item" data-snav="/staff">Staff · <strong>${esc(x.name)}</strong></button>`)
      ].join('') || '<div class="empty-state">No matches.</div>';
      box.querySelectorAll('[data-snav]').forEach((b) => { b.onclick = () => { document.getElementById('searchOverlay').hidden = true; navigate(b.dataset.snav); }; });
    };
    const notifBtn = document.getElementById('notifBtn');
    const notifPop = document.getElementById('notifPopover');
    notifBtn.onclick = async (e) => {
      e.stopPropagation();
      notifPop.hidden = !notifPop.hidden;
      if (!notifPop.hidden) {
        const n = await api.get('/api/notifications');
        document.getElementById('notifDot').hidden = n.unreadCount === 0;
        notifPop.innerHTML = `<div class="card-head"><strong>Notifications (${n.unreadCount})</strong></div>` + n.items.map((x) => `<div style="padding:6px 0;border-bottom:1px solid var(--line)"><div style="font-size:var(--fs-xs);font-weight:600">${esc(x.title)}</div><div class="card-sub">${esc(x.body)}</div></div>`).join('');
      }
    };
    document.addEventListener('click', (e) => { if (!e.target.closest('.popover-wrap')) notifPop.hidden = true; });
    window.addEventListener('popstate', () => renderRoute(window.location.pathname));
    renderRoute(window.location.pathname);
  }

  return { init, navigate };
})();

document.addEventListener('DOMContentLoaded', () => window.CoravieApp.init());
