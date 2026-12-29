PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '',
  membership TEXT NOT NULL DEFAULT 'None' CHECK(membership IN ('None','Petal','Bloom','Atelier')),
  visits INTEGER NOT NULL DEFAULT 0 CHECK(visits >= 0),
  spent REAL NOT NULL DEFAULT 0 CHECK(spent >= 0),
  loyalty_points INTEGER NOT NULL DEFAULT 0 CHECK(loyalty_points >= 0),
  balance_due REAL NOT NULL DEFAULT 0 CHECK(balance_due >= 0),
  is_new INTEGER NOT NULL DEFAULT 0 CHECK(is_new IN (0,1)),
  last_seen TEXT,
  next_visit TEXT,
  birthday TEXT,
  notes TEXT DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#4a7fb5',
  initials TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
  role TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'Free' CHECK(status IN ('With a client','Free','Off today','On break')),
  month_sales REAL NOT NULL DEFAULT 0 CHECK(month_sales >= 0),
  month_goal REAL NOT NULL DEFAULT 8000 CHECK(month_goal > 0),
  today_pct INTEGER NOT NULL DEFAULT 0 CHECK(today_pct >= 0 AND today_pct <= 100),
  commission_rate REAL NOT NULL DEFAULT 0.42,
  avatar_color TEXT NOT NULL DEFAULT '#2f4050',
  initials TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
  category TEXT NOT NULL CHECK(category IN ('Cut & style','Colour','Barbering','Nails','Skin & spa','Brows & makeup','Bundle')),
  description TEXT DEFAULT '',
  price REAL NOT NULL CHECK(price >= 0),
  duration_minutes INTEGER NOT NULL DEFAULT 45 CHECK(duration_minutes > 0),
  sales_30d INTEGER NOT NULL DEFAULT 0,
  is_bundle INTEGER NOT NULL DEFAULT 0 CHECK(is_bundle IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  zone TEXT NOT NULL CHECK(zone IN ('Window row','Mirror wall','Nail bar','Quiet side')),
  status TEXT NOT NULL DEFAULT 'Free' CHECK(status IN ('Free','Busy','Cleaning','Overdue')),
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  service_name TEXT DEFAULT '',
  remaining_minutes INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  service_id INTEGER REFERENCES services(id) ON DELETE SET NULL,
  appt_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0 CHECK(value >= 0),
  status TEXT NOT NULL DEFAULT 'To confirm' CHECK(status IN ('To confirm','Confirmed','Here now','Completed','Missed','Cancelled')),
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) >= 2),
  sku TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'Retail shelf' CHECK(kind IN ('Retail shelf','Back bar')),
  stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
  reorder_level INTEGER NOT NULL DEFAULT 8 CHECK(reorder_level >= 0),
  on_order INTEGER NOT NULL DEFAULT 0 CHECK(on_order >= 0),
  cost REAL NOT NULL DEFAULT 0 CHECK(cost >= 0),
  price REAL NOT NULL DEFAULT 0 CHECK(price >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  subtotal REAL NOT NULL DEFAULT 0 CHECK(subtotal >= 0),
  tip REAL NOT NULL DEFAULT 0 CHECK(tip >= 0),
  total REAL NOT NULL DEFAULT 0 CHECK(total >= 0),
  payment_method TEXT NOT NULL DEFAULT 'Card' CHECK(payment_method IN ('Card','Cash','Pay later')),
  status TEXT NOT NULL DEFAULT 'Paid' CHECK(status IN ('Open','Paid','Refunded')),
  items_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK(length(trim(title)) >= 2),
  category TEXT NOT NULL CHECK(category IN ('Supplies','Payroll','Rent','Marketing','Utilities','Other')),
  amount REAL NOT NULL CHECK(amount > 0),
  expense_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'info',
  is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workspace_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_clients_membership ON clients(membership);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appt_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_inventory_kind ON inventory(kind);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
