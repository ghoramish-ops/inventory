'use strict';

const { getDb } = require('./db');

const CLIENTS = [
  ['Amara Osei', 'amara.osei@example.com', '+1 (555) 310-1101', 'Atelier', 34, 4820, 1240, 0, 0, '2026-12-26', '2027-01-04', '2027-01-12', 'Prefers oat milk latte; warm balayage formula.', '#4a7fb5', 'AO'],
  ['Sienna Brooks', 'sienna.b@example.com', '+1 (555) 310-1102', 'Bloom', 28, 3490, 890, 48, 0, '2026-12-22', '2027-01-03', '2027-01-19', 'Sensitive scalp — fragrance-free shampoo.', '#bc1958', 'SB'],
  ['Nadia Benali', 'nadia.b@example.com', '+1 (555) 310-1103', 'Atelier', 22, 3180, 760, 0, 0, '2026-12-18', '2027-01-08', '2027-02-02', 'Likes glossy berry gel nails.', '#23704a', 'NB'],
  ['Camille Laurent', 'camille.l@example.com', '+1 (555) 310-1104', 'Bloom', 19, 2640, 620, 0, 0, '2026-12-12', '2027-01-06', '2027-01-09', 'Books with Maya on Thursdays.', '#b8472a', 'CL'],
  ['Hannah Sato', 'hannah.s@example.com', '+1 (555) 310-1105', 'Petal', 14, 1890, 430, 0, 0, '2026-12-27', '2027-01-14', '2027-03-11', '', '#0b7285', 'HS'],
  ['Tessa Gallagher', 'tessa.g@example.com', '+1 (555) 310-1106', 'Bloom', 16, 2120, 510, 48, 0, '2026-12-19', null, '2027-01-25', 'Open balance from retail mask.', '#6d597a', 'TG'],
  ['Maya Kapoor', 'maya.k@example.com', '+1 (555) 310-1107', 'None', 9, 1140, 220, 0, 0, '2026-09-14', null, '2027-01-05', 'Win-back: loved autumn gloss.', '#355c7d', 'MK'],
  ['Zoe Lindholm', 'zoe.l@example.com', '+1 (555) 310-1108', 'Petal', 11, 1360, 310, 0, 0, '2026-10-02', null, '2027-02-14', 'Win-back: overdue for trim.', '#7f5539', 'ZL'],
  ['Priya Nair', 'priya.n@example.com', '+1 (555) 310-1109', 'None', 2, 240, 60, 0, 1, '2026-12-28', '2027-01-10', '2027-04-08', 'New client from referral.', '#3c6e71', 'PN'],
  ['Elena Ruiz', 'elena.r@example.com', '+1 (555) 310-1110', 'None', 1, 145, 35, 0, 1, '2026-12-29', null, '2027-05-03', 'Interested in Bloom plan.', '#5c4b51', 'ER'],
  ['Olivia Mercer', 'olivia.m@example.com', '+1 (555) 310-1111', 'None', 7, 890, 180, 0, 0, '2026-08-29', null, '2027-01-16', 'Win-back: last seen for facial.', '#4a5568', 'OM'],
  ['Grace Kim', 'grace.k@example.com', '+1 (555) 310-1112', 'None', 5, 620, 110, 0, 0, '2026-09-05', null, '2027-01-29', 'Win-back: brow lamination due.', '#2f4858', 'GK'],
  ['Clara Hoffman', 'clara.h@example.com', '+1 (555) 310-1113', 'None', 6, 780, 150, 0, 0, '2026-09-19', null, '2027-02-20', 'Win-back: balayage touch-up.', '#8b3a20', 'CH'],
  ['Devon Brooks', 'devon.b@example.com', '+1 (555) 310-1114', 'Petal', 12, 980, 260, 0, 0, '2026-12-20', '2027-01-05', '2027-06-11', 'Skin fade every 3 weeks.', '#1f4a3a', 'DB'],
  ['Lila Chen', 'lila.c@example.com', '+1 (555) 310-1115', 'Atelier', 25, 3940, 990, 0, 0, '2026-12-27', '2027-01-07', '2027-01-11', 'VIP guest.', '#1c3d63', 'LC']
];

const STAFF = [
  ['Imani Castellane', 'Owner & Creative Director', 'imani@halcyonrow.co', 'With a client', 9240, 10000, 82, 0.5, '#2f4050', 'IC'],
  ['Maya Delacroix', 'Senior Colourist', 'maya@halcyonrow.co', 'With a client', 7820, 8500, 76, 0.45, '#bc1958', 'MD'],
  ['Sofia Alvarez', 'Lead Stylist', 'sofia@halcyonrow.co', 'With a client', 6940, 8000, 68, 0.42, '#4a7fb5', 'SA'],
  ['Noah Bennett', 'Master Barber', 'noah@halcyonrow.co', 'Free', 5410, 6500, 60, 0.42, '#23704a', 'NB'],
  ['Chloe Moreau', 'Nail Artist', 'chloe@halcyonrow.co', 'With a client', 4320, 5200, 72, 0.4, '#b8472a', 'CM'],
  ['Amina Yusuf', 'Esthetician', 'amina@halcyonrow.co', 'With a client', 5180, 6000, 64, 0.44, '#0b7285', 'AY'],
  ['Liam Hart', 'Stylist', 'liam@halcyonrow.co', 'Free', 3690, 5500, 44, 0.38, '#5c4b51', 'LH'],
  ['Rania Haddad', 'Brow & Makeup Artist', 'rania@halcyonrow.co', 'Off today', 3240, 4800, 0, 0.4, '#6d597a', 'RH'],
  ['Jules Park', 'Junior Stylist', 'jules@halcyonrow.co', 'Free', 2480, 4000, 38, 0.35, '#465362', 'JP']
];

const SERVICES = [
  ['Signature Cut & Blowout', 'Cut & style', 'Precision wash, tailored cut, and glossy blowout finish.', 85, 60, 84, 0],
  ['Silk Press & Finish', 'Cut & style', 'Smooth tension blowout and hydrating thermal seal.', 95, 75, 42, 0],
  ['Express Blowdry', 'Cut & style', 'Quick wash and bouncy round-brush styling.', 55, 35, 61, 0],
  ['Dimensional Balayage', 'Colour', 'Hand-painted brightness with custom gloss toner.', 220, 150, 39, 0],
  ['Root Touch-Up & Gloss', 'Colour', 'Seamless regrowth coverage and mirror-shine glaze.', 135, 90, 53, 0],
  ['Classic Skin Fade', 'Barbering', 'Clean taper fade, beard edge, and hot towel finish.', 48, 35, 72, 0],
  ['Gel Manicure', 'Nails', 'Cuticle care, structured base, and high-gloss gel polish.', 52, 45, 91, 0],
  ['Spa Pedicure', 'Nails', 'Mineral soak, exfoliation, massage, and gel finish.', 68, 60, 58, 0],
  ['Hydra Glow Facial', 'Skin & spa', 'Deep hydration cleanse, LED light, and sculpting mask.', 140, 60, 47, 0],
  ['Brow Lamination & Tint', 'Brows & makeup', 'Soft lifted brows with custom tint and shaping.', 65, 40, 63, 0],
  ['Bridal & Event Glam', 'Brows & makeup', 'Full-face editorial makeup and lash application.', 125, 65, 21, 0],
  ['Glow & Gloss Ritual', 'Bundle', 'Root gloss, express blowdry, and gel manicure bundle.', 195, 130, 31, 1],
  ['Weekend Reset Bundle', 'Bundle', 'Hydra Glow Facial paired with Spa Pedicure.', 185, 115, 26, 1]
];

const INVENTORY = [
  ['Silk Gloss Serum 100ml', 'HR-RET-01', 'Retail shelf', 24, 10, 0, 14, 38],
  ['Botanical Scalp Mask', 'HR-RET-02', 'Retail shelf', 5, 10, 12, 16, 44],
  ['Rose Mist Leave-In', 'HR-RET-03', 'Retail shelf', 19, 8, 0, 11, 29],
  ['Velvet Cuticle Oil', 'HR-RET-04', 'Retail shelf', 4, 8, 16, 6, 18],
  ['Clarifying Shampoo 1L', 'HR-BB-01', 'Back bar', 3, 6, 0, 22, 0],
  ['Tone & Shine Developer', 'HR-BB-02', 'Back bar', 14, 8, 0, 18, 0],
  ['Keratin Bond Ampoules', 'HR-BB-03', 'Back bar', 11, 6, 0, 26, 0],
  ['Cotton Towel Pack', 'HR-BB-04', 'Back bar', 32, 12, 0, 9, 0]
];

function seedDatabase(force = false) {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM clients').get();
  if (!force && countRow && countRow.count > 0) {
    return { seeded: false, clients: countRow.count };
  }

  db.transaction(() => {
    const insC = db.prepare(`
      INSERT OR IGNORE INTO clients
        (name, email, phone, membership, visits, spent, loyalty_points, balance_due, is_new, last_seen, next_visit, birthday, notes, avatar_color, initials)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of CLIENTS) insC.run(...c);

    const insS = db.prepare(`
      INSERT OR IGNORE INTO staff
        (name, role, email, status, month_sales, month_goal, today_pct, commission_rate, avatar_color, initials)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of STAFF) insS.run(...s);

    if (db.prepare('SELECT COUNT(*) AS c FROM services').get().c === 0) {
      const insSvc = db.prepare(`
        INSERT INTO services (name, category, description, price, duration_minutes, sales_30d, is_bundle)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const svc of SERVICES) insSvc.run(...svc);
    }

    if (db.prepare('SELECT COUNT(*) AS c FROM stations').get().c === 0) {
      const insSt = db.prepare(`
        INSERT OR IGNORE INTO stations (code, name, zone, status, client_id, staff_id, service_name, remaining_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insSt.run('W-1', 'Chair 1', 'Window row', 'Busy', 1, 1, 'Dimensional Balayage', 42);
      insSt.run('W-2', 'Chair 2', 'Window row', 'Busy', 2, 2, 'Root Touch-Up & Gloss', 28);
      insSt.run('W-3', 'Chair 3', 'Window row', 'Free', null, null, '', 0);
      insSt.run('M-1', 'Chair 4', 'Mirror wall', 'Busy', 3, 3, 'Signature Cut & Blowout', 18);
      insSt.run('M-2', 'Chair 5', 'Mirror wall', 'Cleaning', null, 4, 'Sanitizing station', 5);
      insSt.run('M-3', 'Chair 6', 'Mirror wall', 'Free', null, null, '', 0);
      insSt.run('N-1', 'Nail Table 1', 'Nail bar', 'Busy', 4, 5, 'Gel Manicure', 22);
      insSt.run('N-2', 'Nail Table 2', 'Nail bar', 'Free', null, null, '', 0);
      insSt.run('Q-1', 'Suite 1', 'Quiet side', 'Busy', 5, 6, 'Hydra Glow Facial', 34);
      insSt.run('Q-2', 'Suite 2', 'Quiet side', 'Overdue', 6, 7, 'Express Blowdry', 0);
    }

    if (db.prepare('SELECT COUNT(*) AS c FROM appointments').get().c === 0) {
      const insA = db.prepare(`
        INSERT INTO appointments (client_id, staff_id, service_id, appt_date, start_time, value, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insA.run(1, 1, 4, '2026-12-30', '10:00', 220, 'Here now', 'Balayage refresh');
      insA.run(2, 2, 5, '2026-12-30', '11:30', 135, 'Here now', 'Gloss finish');
      insA.run(3, 3, 1, '2026-12-30', '13:00', 85, 'Confirmed', '');
      insA.run(4, 5, 7, '2026-12-30', '14:00', 52, 'To confirm', '');
      insA.run(5, 6, 9, '2026-12-30', '15:00', 140, 'Confirmed', 'First facial this month');
      insA.run(14, 4, 6, '2026-12-30', '16:15', 48, 'To confirm', '');
      insA.run(15, 1, 12, '2026-12-31', '10:30', 195, 'Confirmed', 'Glow & Gloss Ritual');
      insA.run(9, 2, 3, '2027-01-02', '12:00', 55, 'To confirm', 'New guest welcome');
      insA.run(10, 5, 8, '2026-12-27', '14:00', 68, 'Completed', '');
      insA.run(7, 3, 1, '2026-12-20', '15:30', 85, 'Missed', 'Follow up for rebook');
    }

    if (db.prepare('SELECT COUNT(*) AS c FROM inventory').get().c === 0) {
      const insI = db.prepare(`
        INSERT OR IGNORE INTO inventory (name, sku, kind, stock, reorder_level, on_order, cost, price)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of INVENTORY) insI.run(...item);
    }

    if (db.prepare('SELECT COUNT(*) AS c FROM tickets').get().c === 0) {
      const insT = db.prepare(`
        INSERT INTO tickets (client_id, staff_id, subtotal, tip, total, payment_method, status, items_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insT.run(2, 2, 48, 0, 48, 'Pay later', 'Open', JSON.stringify([{ name: 'Botanical Scalp Mask', price: 48 }]));
      insT.run(6, 3, 48, 0, 48, 'Pay later', 'Open', JSON.stringify([{ name: 'Classic Skin Fade', price: 48 }]));
      insT.run(1, 1, 220, 40, 260, 'Card', 'Paid', JSON.stringify([{ name: 'Dimensional Balayage', price: 220 }]));
      insT.run(5, 6, 140, 25, 165, 'Card', 'Paid', JSON.stringify([{ name: 'Hydra Glow Facial', price: 140 }]));
      insT.run(15, 3, 85, 15, 100, 'Cash', 'Paid', JSON.stringify([{ name: 'Signature Cut & Blowout', price: 85 }]));
    }

    if (db.prepare('SELECT COUNT(*) AS c FROM expenses').get().c === 0) {
      const insE = db.prepare(`
        INSERT INTO expenses (title, category, amount, expense_date, notes)
        VALUES (?, ?, ?, ?, ?)
      `);
      insE.run('Halcyon Row Studio Lease', 'Rent', 6400, '2026-12-01', 'Monthly lease');
      insE.run('Back bar colour restock', 'Supplies', 1240, '2026-12-10', 'Quarterly colour order');
      insE.run('Team payroll & commissions', 'Payroll', 18600, '2026-12-15', 'Mid-month cycle');
      insE.run('Instagram local campaign', 'Marketing', 850, '2026-12-18', 'Holiday gift card push');
      insE.run('Electric & water utility', 'Utilities', 900, '2026-12-22', '');
    }

    if (db.prepare('SELECT COUNT(*) AS c FROM notifications').get().c === 0) {
      const insN = db.prepare('INSERT INTO notifications (title, body, category, is_read) VALUES (?, ?, ?, ?)');
      insN.run('3 retail & back-bar items low', 'Botanical Scalp Mask, Velvet Cuticle Oil, and Clarifying Shampoo need reorder.', 'inventory', 0);
      insN.run('2 open checkout tickets', 'Sienna Brooks and Tessa Gallagher have $96 total still to pay.', 'checkout', 0);
      insN.run('5 win-back clients overdue', 'Reach out to guests who haven\'t visited in 90+ days.', 'clients', 0);
      insN.run('Suite 2 running over', 'Express Blowdry at Suite 2 is past scheduled finish.', 'stations', 0);
    }

    const defaults = {
      profile_name: 'Imani Castellane',
      profile_role: 'Owner',
      profile_email: 'imani@halcyonrow.co',
      salon_name: 'Halcyon Row Salon',
      salon_phone: '+1 (555) 204-8810',
      salon_address: '412 Halcyon Row, Suite B',
      theme: 'light',
      palette: 'ink',
      density: 'comfortable',
      motion: 'full',
      radius: '10',
      text_scale: '1',
      heading_font: 'Urbanist'
    };
    const insSet = db.prepare('INSERT OR IGNORE INTO workspace_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaults)) insSet.run(k, v);
  })();

  return { seeded: true, clients: CLIENTS.length };
}

if (require.main === module) {
  console.log('Seed complete:', seedDatabase(process.argv.includes('--force')));
}

module.exports = { seedDatabase };
