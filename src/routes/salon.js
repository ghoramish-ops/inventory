'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { seedDatabase } = require('../database/seed');
const { cleanStr, parsePositiveInt, EMAIL_RE } = require('../services/validation');
const { toCsv } = require('../services/exportService');

const router = express.Router();

function makeInitials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || 'HR';
}

/* Dashboard */
router.get('/dashboard', (_req, res) => {
  const db = getDb();
  const paidToday = db.prepare("SELECT COALESCE(SUM(total), 0) AS s FROM tickets WHERE status = 'Paid'").get().s;
  const openTickets = db.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(total), 0) AS s FROM tickets WHERE status = 'Open'").get();
  const apptCount = db.prepare("SELECT COUNT(*) AS c FROM appointments WHERE appt_date = date('now')").get().c;
  const busyStations = db.prepare("SELECT COUNT(*) AS c FROM stations WHERE status IN ('Busy','Overdue')").get().c;
  const totalStations = db.prepare('SELECT COUNT(*) AS c FROM stations').get().c || 1;
  const lowStock = db.prepare('SELECT COUNT(*) AS c FROM inventory WHERE stock <= reorder_level').get().c;
  const monthIncome = db.prepare("SELECT COALESCE(SUM(month_sales), 0) AS s FROM staff").get().s;

  const nextUp = db.prepare(`
    SELECT a.*, c.name AS client_name, c.initials, c.avatar_color, s.name AS staff_name, sv.name AS service_name
    FROM appointments a
    JOIN clients c ON c.id = a.client_id
    LEFT JOIN staff s ON s.id = a.staff_id
    LEFT JOIN services sv ON sv.id = a.service_id
    WHERE a.status IN ('To confirm','Confirmed','Here now')
    ORDER BY a.appt_date ASC, a.start_time ASC
    LIMIT 6
  `).all();

  const stations = db.prepare(`
    SELECT st.*, c.name AS client_name, sf.name AS staff_name
    FROM stations st
    LEFT JOIN clients c ON c.id = st.client_id
    LEFT JOIN staff sf ON sf.id = st.staff_id
    ORDER BY st.code ASC
  `).all();

  const closestToGoal = db.prepare(`
    SELECT id, name, role, month_sales, month_goal, initials, avatar_color
    FROM staff
    ORDER BY (month_sales / month_goal) DESC
    LIMIT 4
  `).all();

  res.json({
    kpis: {
      takenToday: Math.round(paidToday),
      bookingsToday: apptCount,
      chairsFilledPct: Math.round((busyStations / totalStations) * 100),
      monthSoFar: Math.round(monthIncome),
      stillToPay: Math.round(openTickets.s),
      openTicketsCount: openTickets.c,
      lowStockCount: lowStock
    },
    takingsSeries: [
      { label: 'Dec 24', value: 1840 },
      { label: 'Dec 25', value: 620 },
      { label: 'Dec 26', value: 1490 },
      { label: 'Dec 27', value: 2110 },
      { label: 'Dec 28', value: 1780 },
      { label: 'Dec 29', value: 2340 },
      { label: 'Dec 30', value: Math.max(670, Math.round(paidToday)) }
    ],
    serviceMix: db.prepare(`
      SELECT category, SUM(sales_30d * price) AS revenue
      FROM services
      GROUP BY category
      ORDER BY revenue DESC
    `).all(),
    nextUp,
    stations,
    closestToGoal
  });
});

/* Clients CRUD */
router.get('/clients', (req, res) => {
  const db = getDb();
  const { q, filter = 'all', sort = 'spent', order = 'desc' } = req.query;
  const where = [];
  const params = [];

  if (filter === 'members') where.push("membership != 'None'");
  else if (filter === 'new') where.push('is_new = 1');
  else if (filter === 'topay') where.push('balance_due > 0');
  else if (filter === 'winback') where.push("(last_seen IS NULL OR last_seen < date('now', '-75 days'))");

  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');
    params.push(like, like, like);
  }

  const sortCol = { name: 'name', spent: 'spent', visits: 'visits', last_seen: 'last_seen' }[sort] || 'spent';
  const dir = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`SELECT * FROM clients ${whereSql} ORDER BY ${sortCol} ${dir}`).all(...params);

  const counts = db.prepare(`
    SELECT
      COUNT(*) AS all_count,
      SUM(CASE WHEN membership != 'None' THEN 1 ELSE 0 END) AS members_count,
      SUM(CASE WHEN is_new = 1 THEN 1 ELSE 0 END) AS new_count,
      SUM(CASE WHEN balance_due > 0 THEN 1 ELSE 0 END) AS topay_count,
      SUM(CASE WHEN last_seen IS NULL OR last_seen < date('now', '-75 days') THEN 1 ELSE 0 END) AS winback_count
    FROM clients
  `).get();

  res.json({ items, counts });
});

router.post('/clients', (req, res) => {
  const name = cleanStr(req.body.name, 120);
  const email = cleanStr(req.body.email, 160).toLowerCase();
  const phone = cleanStr(req.body.phone, 40);
  const membership = cleanStr(req.body.membership || 'None', 20);
  const notes = cleanStr(req.body.notes, 500);
  const errors = {};
  if (name.length < 2) errors.name = 'Client name must be at least 2 characters.';
  if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address.';
  if (!['None', 'Petal', 'Bloom', 'Atelier'].includes(membership)) errors.membership = 'Choose a valid plan.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });

  const db = getDb();
  if (db.prepare('SELECT id FROM clients WHERE email = ?').get(email)) {
    return res.status(400).json({ error: 'Validation failed.', errors: { email: 'A client with this email already exists.' } });
  }
  const palette = ['#4a7fb5', '#bc1958', '#23704a', '#b8472a', '#0b7285', '#6d597a'];
  const color = palette[Math.floor(Math.random() * palette.length)];
  const info = db.prepare(`
    INSERT INTO clients (name, email, phone, membership, is_new, notes, avatar_color, initials, last_seen)
    VALUES (?, ?, ?, ?, 1, ?, ?, ?, date('now'))
  `).run(name, email, phone, membership, notes, color, makeInitials(name));
  res.status(201).json(db.prepare('SELECT * FROM clients WHERE id = ?').get(info.lastInsertRowid));
});

router.patch('/clients/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid client ID.' });
  const db = getDb();
  const ex = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  if (!ex) return res.status(404).json({ error: 'Client not found.' });

  const name = req.body.name !== undefined ? cleanStr(req.body.name, 120) : ex.name;
  const email = req.body.email !== undefined ? cleanStr(req.body.email, 160).toLowerCase() : ex.email;
  const phone = req.body.phone !== undefined ? cleanStr(req.body.phone, 40) : ex.phone;
  const membership = req.body.membership !== undefined ? cleanStr(req.body.membership, 20) : ex.membership;
  const notes = req.body.notes !== undefined ? cleanStr(req.body.notes, 500) : ex.notes;
  const errors = {};
  if (name.length < 2) errors.name = 'Client name must be at least 2 characters.';
  if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });

  db.prepare(`
    UPDATE clients SET name = ?, email = ?, phone = ?, membership = ?, notes = ?, initials = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(name, email, phone, membership, notes, makeInitials(name), id);
  res.json(db.prepare('SELECT * FROM clients WHERE id = ?').get(id));
});

router.delete('/clients/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid client ID.' });
  const info = getDb().prepare('DELETE FROM clients WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Client not found.' });
  res.json({ deleted: true, id });
});

/* Stations */
router.get('/stations', (_req, res) => {
  const items = getDb().prepare(`
    SELECT st.*, c.name AS client_name, sf.name AS staff_name
    FROM stations st
    LEFT JOIN clients c ON c.id = st.client_id
    LEFT JOIN staff sf ON sf.id = st.staff_id
    ORDER BY st.zone ASC, st.code ASC
  `).all();
  res.json({ items });
});

router.patch('/stations/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid station ID.' });
  const status = cleanStr(req.body.status || 'Free', 20);
  if (!['Free', 'Busy', 'Cleaning', 'Overdue'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const db = getDb();
  const info = db.prepare(`
    UPDATE stations SET status = ?, remaining_minutes = ?, service_name = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, status === 'Free' ? 0 : Number(req.body.remaining_minutes || 30), status === 'Free' ? '' : cleanStr(req.body.service_name || 'Walk-in service', 100), id);
  if (!info.changes) return res.status(404).json({ error: 'Station not found.' });
  res.json(db.prepare('SELECT * FROM stations WHERE id = ?').get(id));
});

/* Appointments */
router.get('/appointments', (req, res) => {
  const db = getDb();
  const tab = String(req.query.tab || 'upcoming');
  const where = [];
  if (tab === 'upcoming') where.push("a.status IN ('To confirm','Confirmed','Here now')");
  else if (tab === 'past') where.push("a.status = 'Completed'");
  else if (tab === 'missed') where.push("a.status IN ('Missed','Cancelled')");
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT a.*, c.name AS client_name, c.initials, c.avatar_color, s.name AS staff_name, sv.name AS service_name
    FROM appointments a
    JOIN clients c ON c.id = a.client_id
    LEFT JOIN staff s ON s.id = a.staff_id
    LEFT JOIN services sv ON sv.id = a.service_id
    ${whereSql}
    ORDER BY a.appt_date ASC, a.start_time ASC
  `).all();
  res.json({ items });
});

router.post('/appointments', (req, res) => {
  const clientId = parsePositiveInt(req.body.client_id);
  const staffId = req.body.staff_id ? parsePositiveInt(req.body.staff_id) : 1;
  const serviceId = req.body.service_id ? parsePositiveInt(req.body.service_id) : 1;
  const apptDate = cleanStr(req.body.appt_date, 20);
  const startTime = cleanStr(req.body.start_time || '10:00', 10);
  const notes = cleanStr(req.body.notes, 300);
  const errors = {};
  if (!clientId) errors.client_id = 'Select a client.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(apptDate)) errors.appt_date = 'Valid date required.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });

  const db = getDb();
  const svc = db.prepare('SELECT price FROM services WHERE id = ?').get(serviceId);
  const value = svc ? svc.price : 65;
  const info = db.prepare(`
    INSERT INTO appointments (client_id, staff_id, service_id, appt_date, start_time, value, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'Confirmed', ?)
  `).run(clientId, staffId, serviceId, apptDate, startTime, value, notes);
  res.status(201).json(db.prepare('SELECT * FROM appointments WHERE id = ?').get(info.lastInsertRowid));
});

router.patch('/appointments/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  const status = cleanStr(req.body.status, 30);
  if (!id || !['To confirm', 'Confirmed', 'Here now', 'Completed', 'Missed', 'Cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Valid appointment ID and status required.' });
  }
  const db = getDb();
  db.prepare("UPDATE appointments SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  res.json(db.prepare('SELECT * FROM appointments WHERE id = ?').get(id));
});

router.delete('/appointments/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid appointment ID.' });
  getDb().prepare('DELETE FROM appointments WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

/* Services & Staff */
router.get('/services', (_req, res) => {
  res.json({ items: getDb().prepare('SELECT * FROM services ORDER BY is_bundle ASC, category ASC, name ASC').all() });
});

router.post('/services', (req, res) => {
  const name = cleanStr(req.body.name, 120);
  const category = cleanStr(req.body.category || 'Cut & style', 40);
  const price = Number(req.body.price);
  const duration = Number(req.body.duration_minutes || 45);
  const description = cleanStr(req.body.description, 300);
  const errors = {};
  if (name.length < 2) errors.name = 'Service name required.';
  if (!Number.isFinite(price) || price < 0) errors.price = 'Valid price required.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });
  const db = getDb();
  const info = db.prepare('INSERT INTO services (name, category, description, price, duration_minutes, is_bundle) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name, category, description, price, Math.max(10, duration), category === 'Bundle' ? 1 : 0);
  res.status(201).json(db.prepare('SELECT * FROM services WHERE id = ?').get(info.lastInsertRowid));
});

router.patch('/services/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid service ID.' });
  const db = getDb();
  const ex = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  if (!ex) return res.status(404).json({ error: 'Service not found.' });
  const isActive = req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : ex.is_active;
  db.prepare('UPDATE services SET is_active = ? WHERE id = ?').run(isActive, id);
  res.json(db.prepare('SELECT * FROM services WHERE id = ?').get(id));
});

router.get('/staff', (_req, res) => {
  res.json({ items: getDb().prepare('SELECT * FROM staff ORDER BY month_sales DESC').all() });
});

/* Inventory */
router.get('/inventory', (req, res) => {
  const db = getDb();
  const kind = req.query.kind ? String(req.query.kind) : '';
  if (kind && !['Retail shelf', 'Back bar'].includes(kind)) {
    return res.status(400).json({ error: 'Invalid inventory kind.' });
  }
  const items = kind
    ? db.prepare('SELECT * FROM inventory WHERE kind = ? ORDER BY stock ASC, name ASC').all(kind)
    : db.prepare('SELECT * FROM inventory ORDER BY stock ASC, name ASC').all();
  res.json({ items });
});

router.post('/inventory', (req, res) => {
  const name = cleanStr(req.body.name, 120);
  const sku = cleanStr(req.body.sku, 40) || `HR-${Date.now().toString().slice(-5)}`;
  const kind = req.body.kind || 'Retail shelf';
  const stock = req.body.stock === undefined ? 0 : Number(req.body.stock);
  const cost = req.body.cost === undefined ? 0 : Number(req.body.cost);
  const price = req.body.price === undefined ? 0 : Number(req.body.price);
  const errors = {};
  if (name.length < 2) errors.name = 'Product name must be at least 2 characters.';
  if (!sku) errors.sku = 'SKU is required.';
  if (!['Retail shelf', 'Back bar'].includes(kind)) errors.kind = 'Choose a valid inventory kind.';
  if (!Number.isSafeInteger(stock) || stock < 0) errors.stock = 'Stock must be a non-negative whole number.';
  if (!Number.isFinite(cost) || cost < 0) errors.cost = 'Cost must be a non-negative number.';
  if (!Number.isFinite(price) || price < 0) errors.price = 'Price must be a non-negative number.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });

  const db = getDb();
  if (db.prepare('SELECT id FROM inventory WHERE sku = ?').get(sku)) {
    return res.status(409).json({ error: 'A product with this SKU already exists.', errors: { sku: 'SKU must be unique.' } });
  }
  const info = db.prepare('INSERT INTO inventory (name, sku, kind, stock, cost, price) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name, sku, kind, stock, cost, price);
  res.status(201).json(db.prepare('SELECT * FROM inventory WHERE id = ?').get(info.lastInsertRowid));
});

router.patch('/inventory/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid inventory ID.' });
  const db = getDb();
  const ex = db.prepare('SELECT * FROM inventory WHERE id = ?').get(id);
  if (!ex) return res.status(404).json({ error: 'Product not found.' });

  const hasDelta = req.body.delta !== undefined;
  const hasStock = req.body.stock !== undefined;
  const reorder = req.body.reorder === true;
  if (Number(hasDelta) + Number(hasStock) + Number(reorder) !== 1) {
    return res.status(400).json({ error: 'Provide exactly one stock adjustment or reorder action.' });
  }

  let stock = ex.stock;
  let onOrder = ex.on_order;
  if (hasDelta) {
    const delta = Number(req.body.delta);
    if (!Number.isSafeInteger(delta)) {
      return res.status(400).json({ error: 'Stock adjustment must be a whole number.' });
    }
    stock = ex.stock + delta;
    if (!Number.isSafeInteger(stock) || stock < 0) {
      return res.status(400).json({ error: 'Stock cannot be negative or exceed the supported range.' });
    }
  } else if (hasStock) {
    stock = Number(req.body.stock);
    if (!Number.isSafeInteger(stock) || stock < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative whole number.' });
    }
  } else {
    onOrder += 12;
    if (!Number.isSafeInteger(onOrder)) {
      return res.status(400).json({ error: 'On-order quantity exceeds the supported range.' });
    }
  }

  db.prepare("UPDATE inventory SET stock = ?, on_order = ?, updated_at = datetime('now') WHERE id = ?").run(stock, onOrder, id);
  res.json(db.prepare('SELECT * FROM inventory WHERE id = ?').get(id));
});

/* Checkout Tickets */
router.get('/tickets', (_req, res) => {
  const items = getDb().prepare(`
    SELECT t.*, c.name AS client_name, s.name AS staff_name
    FROM tickets t
    LEFT JOIN clients c ON c.id = t.client_id
    LEFT JOIN staff s ON s.id = t.staff_id
    ORDER BY t.id DESC
  `).all();
  res.json({ items });
});

router.post('/tickets', (req, res) => {
  const clientId = req.body.client_id ? parsePositiveInt(req.body.client_id) : null;
  const staffId = req.body.staff_id ? parsePositiveInt(req.body.staff_id) : 1;
  const subtotal = Math.max(0, Number(req.body.subtotal) || 0);
  const tip = Math.max(0, Number(req.body.tip) || 0);
  const total = subtotal + tip;
  const method = ['Card', 'Cash', 'Pay later'].includes(req.body.payment_method) ? req.body.payment_method : 'Card';
  const status = method === 'Pay later' ? 'Open' : 'Paid';
  const itemsJson = JSON.stringify(Array.isArray(req.body.items) ? req.body.items : []);
  if (subtotal <= 0) return res.status(400).json({ error: 'Add at least one item to the ticket.' });

  const db = getDb();
  const info = db.prepare(`
    INSERT INTO tickets (client_id, staff_id, subtotal, tip, total, payment_method, status, items_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(clientId, staffId, subtotal, tip, total, method, status, itemsJson);
  if (clientId && status === 'Paid') {
    db.prepare('UPDATE clients SET spent = spent + ?, visits = visits + 1, loyalty_points = loyalty_points + ? WHERE id = ?')
      .run(total, Math.round(total), clientId);
  }
  res.status(201).json(db.prepare('SELECT * FROM tickets WHERE id = ?').get(info.lastInsertRowid));
});

/* Financials & Expenses */
router.get('/financials', (_req, res) => {
  const db = getDb();
  const income = db.prepare('SELECT COALESCE(SUM(month_sales), 0) AS s FROM staff').get().s;
  const expenses = db.prepare('SELECT * FROM expenses ORDER BY expense_date DESC').all();
  const costs = expenses.reduce((sum, e) => sum + e.amount, 0);
  const byCategory = db.prepare('SELECT category, SUM(amount) AS total FROM expenses GROUP BY category ORDER BY total DESC').all();
  const byMethod = db.prepare("SELECT payment_method, SUM(total) AS total FROM tickets WHERE status = 'Paid' GROUP BY payment_method").all();
  res.json({ income: Math.round(income), costs: Math.round(costs), profit: Math.round(income - costs), expenses, byCategory, byMethod });
});

router.post('/expenses', (req, res) => {
  const title = cleanStr(req.body.title, 120);
  const category = cleanStr(req.body.category || 'Supplies', 30);
  const amount = Number(req.body.amount);
  const expenseDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.expense_date || '')) ? req.body.expense_date : new Date().toISOString().slice(0, 10);
  const notes = cleanStr(req.body.notes, 300);
  const errors = {};
  if (title.length < 2) errors.title = 'Expense title required.';
  if (!Number.isFinite(amount) || amount <= 0) errors.amount = 'Amount must be positive.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });
  const db = getDb();
  const info = db.prepare('INSERT INTO expenses (title, category, amount, expense_date, notes) VALUES (?, ?, ?, ?, ?)')
    .run(title, category, amount, expenseDate, notes);
  res.status(201).json(db.prepare('SELECT * FROM expenses WHERE id = ?').get(info.lastInsertRowid));
});

/* Reports & Safe CSV Export */
router.get('/reports', (_req, res) => {
  const db = getDb();
  res.json({
    byCategory: db.prepare('SELECT category AS label, SUM(sales_30d * price) AS value FROM services GROUP BY category ORDER BY value DESC').all(),
    byStaff: db.prepare('SELECT name AS label, month_sales AS value FROM staff ORDER BY month_sales DESC').all(),
    topClients: db.prepare('SELECT name AS label, spent AS value FROM clients ORDER BY spent DESC LIMIT 6').all()
  });
});

router.get('/export/:dataset', (req, res) => {
  const db = getDb();
  const ds = String(req.params.dataset || 'clients');
  let rows = [];
  let cols = [];
  if (ds === 'clients') {
    rows = db.prepare('SELECT id, name, email, phone, membership, visits, spent, balance_due, last_seen FROM clients ORDER BY spent DESC').all();
    cols = [
      { key: 'id', label: 'ID' }, { key: 'name', label: 'Client' }, { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' }, { key: 'membership', label: 'Membership' },
      { key: 'visits', label: 'Visits' }, { key: 'spent', label: 'Spent' }, { key: 'last_seen', label: 'Last Seen' }
    ];
  } else if (ds === 'inventory') {
    rows = db.prepare('SELECT id, sku, name, kind, stock, cost, price FROM inventory ORDER BY name').all();
    cols = [
      { key: 'id', label: 'ID' }, { key: 'sku', label: 'SKU' }, { key: 'name', label: 'Product' },
      { key: 'kind', label: 'Kind' }, { key: 'stock', label: 'Stock' }, { key: 'cost', label: 'Cost' }, { key: 'price', label: 'Price' }
    ];
  } else {
    rows = db.prepare('SELECT id, client_id, subtotal, tip, total, payment_method, status, created_at FROM tickets ORDER BY id DESC').all();
    cols = [
      { key: 'id', label: 'ID' }, { key: 'subtotal', label: 'Subtotal' }, { key: 'tip', label: 'Tip' },
      { key: 'total', label: 'Total' }, { key: 'payment_method', label: 'Method' }, { key: 'status', label: 'Status' }
    ];
  }
  const csv = toCsv(rows, cols);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="coravie-${ds}.csv"`);
  res.send(csv);
});

/* Settings, Notifications & Search */
router.get('/settings', (_req, res) => {
  const rows = getDb().prepare('SELECT key, value FROM workspace_settings').all();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

router.put('/settings', (req, res) => {
  const db = getDb();
  const upsert = db.prepare(`
    INSERT INTO workspace_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  const allowed = ['profile_name','profile_role','profile_email','salon_name','salon_phone','salon_address','theme','palette','density','motion','radius','text_scale','heading_font'];
  for (const [k, v] of Object.entries(req.body || {})) {
    if (allowed.includes(k)) upsert.run(k, String(v).slice(0, 200));
  }
  const rows = db.prepare('SELECT key, value FROM workspace_settings').all();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

router.post('/settings/reset-demo', (_req, res) => {
  res.json({ reset: true, ...seedDatabase(true) });
});

router.get('/notifications', (_req, res) => {
  const db = getDb();
  const items = db.prepare('SELECT * FROM notifications ORDER BY is_read ASC, id DESC LIMIT 20').all();
  const unreadCount = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0').get().c;
  res.json({ items, unreadCount });
});

router.post('/notifications/mark-all-read', (_req, res) => {
  getDb().prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
  res.json({ updated: true, unreadCount: 0 });
});

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ clients: [], services: [], staff: [] });
  const like = `%${q}%`;
  const db = getDb();
  res.json({
    clients: db.prepare('SELECT id, name, email, membership FROM clients WHERE name LIKE ? OR email LIKE ? LIMIT 5').all(like, like),
    services: db.prepare('SELECT id, name, category, price FROM services WHERE name LIKE ? OR category LIKE ? LIMIT 5').all(like, like),
    staff: db.prepare('SELECT id, name, role FROM staff WHERE name LIKE ? OR role LIKE ? LIMIT 5').all(like, like)
  });
});

module.exports = router;
