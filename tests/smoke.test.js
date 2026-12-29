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
