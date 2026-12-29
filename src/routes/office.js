'use strict';

const express = require('../utils/httpCompat');
const { getDb } = require('../database/db');
const { parsePositiveInt } = require('../services/validation');

const router = express.Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { kind, zone } = req.query;
  const where = [];
  const params = [];
  if (kind && ['desk', 'room', 'equipment'].includes(kind)) { where.push('o.kind = ?'); params.push(kind); }
  if (zone && ['North', 'South', 'Quiet'].includes(zone)) { where.push('o.zone = ?'); params.push(zone); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT o.*, e.name AS occupant_name, e.initials AS occupant_initials, e.avatar_color AS occupant_color
    FROM office_resources o
    LEFT JOIN employees e ON e.id = o.occupant_id
    ${whereSql}
    ORDER BY o.zone ASC, o.code ASC
  `).all(...params);

  const deskSummary = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status IN ('Taken','Yours') THEN 1 ELSE 0 END) AS taken
    FROM office_resources
    WHERE kind = 'desk'
  `).get();

  res.json({ items, occupancy: deskSummary });
});

router.patch('/:id', (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid resource ID.' });
  const db = getDb();
  const existing = db.prepare('SELECT * FROM office_resources WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Resource not found.' });

  const status = String(req.body.status || existing.status);
  if (!['Free', 'Taken', 'Yours', 'Maintenance'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const occupantId = req.body.occupant_id === null ? null : (parsePositiveInt(req.body.occupant_id) || (status === 'Yours' ? 1 : existing.occupant_id));
  db.prepare(`
    UPDATE office_resources
    SET status = ?, occupant_id = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, status === 'Free' || status === 'Maintenance' ? null : occupantId, id);

  const updated = db.prepare(`
    SELECT o.*, e.name AS occupant_name, e.initials AS occupant_initials, e.avatar_color AS occupant_color
    FROM office_resources o
    LEFT JOIN employees e ON e.id = o.occupant_id
    WHERE o.id = ?
  `).get(id);
  res.json(updated);
});

module.exports = router;
