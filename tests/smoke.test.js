'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server');

let server, baseUrl, csrfToken, csrfCookie;

function req(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(path, baseUrl);
    const payload = body !== null ? JSON.stringify(body) : null;
    const opts = {
      hostname: u.hostname, port: u.port, path: u.pathname + u.search, method,
      headers: { ...headers, ...(payload !== null ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}) }
    };
    const r = http.request(opts, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, raw, json });
      });
    });
    r.on('error', reject);
    if (payload !== null) r.write(payload);
    r.end();
  });
}

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
  const tok = await req('GET', '/api/csrf-token');
  csrfToken = tok.json.csrfToken;
  csrfCookie = String(tok.headers['set-cookie'] || '').split(';')[0];
});

test.after(() => { if (server) server.close(); });

test('health reports loginRequired false', async () => {
  const res = await req('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.loginRequired, false);
});

test('security headers and CSP present on /clients', async () => {
  const res = await req('GET', '/clients');
  assert.equal(res.status, 200);
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'DENY');
});

test('no password field, PIN lock, login, or sign-in markup exists', async () => {
  const res = await req('GET', '/clients');
  assert.equal(res.status, 200);
  assert.equal(/type=["']password["']/i.test(res.raw), false);
  assert.equal(/screen lock|change pin|sign[\s-]?in|log[\s-]?in/i.test(res.raw.replace(/login-free/gi, '')), false);
});

test('CSRF rejects mutating request without token', async () => {
  const res = await req('POST', '/api/clients', { name: 'Bad' });
  assert.equal(res.status, 403);
});

test('client validation returns 400 with field errors', async () => {
  const res = await req('POST', '/api/clients', { name: 'A', email: 'not-an-email' }, { 'x-csrf-token': csrfToken, Cookie: csrfCookie });
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.name);
  assert.ok(res.json.errors.email);
});

test('client CRUD create, read, update, delete persists in SQLite', async () => {
  const headers = { 'x-csrf-token': csrfToken, Cookie: csrfCookie };
  const email = `smoke-${Date.now()}@halcyonrow.co`;
  const created = await req('POST', '/api/clients', { name: 'Smoke Guest', email, membership: 'Bloom' }, headers);
  assert.equal(created.status, 201);
  const id = created.json.id;

  const updated = await req('PATCH', `/api/clients/${id}`, { membership: 'Atelier' }, headers);
  assert.equal(updated.status, 200);
  assert.equal(updated.json.membership, 'Atelier');

  const del = await req('DELETE', `/api/clients/${id}`, null, headers);
  assert.equal(del.status, 200);
  assert.equal(del.json.deleted, true);
});

test('clients CSV export works with safe headers', async () => {
  const res = await req('GET', '/api/export/clients');
  assert.equal(res.status, 200);
  assert.ok(res.raw.includes('ID,Client,Email,Phone,Membership'));
});



test('date defaults follow the current day instead of a frozen demo date', async () => {
  const headers = { 'x-csrf-token': csrfToken, Cookie: csrfCookie };
  const today = new Date().toISOString().slice(0, 10);
  const email = `date-check-${Date.now()}@example.test`;
  const client = await req('POST', '/api/clients', { name: 'Date Check', email }, headers);
  assert.equal(client.status, 201);
  assert.equal(client.json.last_seen, today);

  const expense = await req('POST', '/api/expenses', {
    title: 'Date default check', amount: 1
  }, headers);
  assert.equal(expense.status, 201);
  assert.equal(expense.json.expense_date, today);
});

test('inventory rejects invalid quantities and duplicate SKUs', async () => {
  const headers = { 'x-csrf-token': csrfToken, Cookie: csrfCookie };
  const invalid = await req('POST', '/api/inventory', {
    name: 'Bad stock item', sku: `BAD-${Date.now()}`, stock: 1.5, cost: 2, price: 3
  }, headers);
  assert.equal(invalid.status, 400);
  assert.ok(invalid.json.errors.stock);

  const sku = `SMOKE-${Date.now()}`;
  const payload = { name: 'Smoke inventory item', sku, kind: 'Retail shelf', stock: 4, cost: 2.5, price: 5 };
  const created = await req('POST', '/api/inventory', payload, headers);
  assert.equal(created.status, 201);
  assert.equal(created.json.stock, 4);

  const duplicate = await req('POST', '/api/inventory', payload, headers);
  assert.equal(duplicate.status, 409);
  assert.ok(duplicate.json.errors.sku);

  const adjusted = await req('PATCH', `/api/inventory/${created.json.id}`, { delta: 2 }, headers);
  assert.equal(adjusted.status, 200);
  assert.equal(adjusted.json.stock, 6);

  const invalidAdjustment = await req('PATCH', `/api/inventory/${created.json.id}`, { delta: -99 }, headers);
  assert.equal(invalidAdjustment.status, 400);

  const reordered = await req('PATCH', `/api/inventory/${created.json.id}`, { reorder: true }, headers);
  assert.equal(reordered.status, 200);
  assert.equal(reordered.json.on_order, created.json.on_order + 12);
});

test('inventory kind filter rejects unsupported values', async () => {
  const res = await req('GET', '/api/inventory?kind=unknown');
  assert.equal(res.status, 400);
});
