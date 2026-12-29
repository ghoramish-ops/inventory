'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8'
};

function createExpressCompat() {
  const layers = [];
  const errMws = [];

  function parsePattern(pattern) {
    if (pattern instanceof RegExp) return { regex: pattern, keys: [] };
    if (pattern === '*') return { regex: /.*/, keys: [] };
    const keys = [];
    const cleaned = String(pattern).replace(/\/+$/, '') || '/';
    const escaped = cleaned
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/:([A-Za-z0-9_]+)/g, (_, k) => {
        keys.push(k);
        return '([^/]+)';
      });
    return { regex: new RegExp(`^${escaped === '/' ? '/' : escaped + '/?'}$`), keys };
  }

  function enhanceRes(res) {
    res.statusCode = res.statusCode || 200;
    res.status = (code) => { res.statusCode = code; return res; };
    res.set = (name, value) => { res.setHeader(name, value); return res; };
    res.type = (val) => { res.setHeader('Content-Type', MIME_TYPES[val] || val); return res; };
    res.json = (data) => {
      if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
      return res;
    };
    res.send = (data) => {
      if (typeof data === 'object' && !Buffer.isBuffer(data)) return res.json(data);
      if (!res.headersSent && !res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
      }
      res.end(data);
      return res;
    };
    res.sendFile = (filePath) => {
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      if (!res.headersSent) res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    };
    return res;
  }

  function parseCookies(header) {
    const out = {};
    if (!header) return out;
    for (const part of header.split(';')) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
    }
    return out;
  }

  const app = {
    use(a, b) {
      if (typeof a === 'string' && b && b._isRouter) {
        const base = a === '/' ? '' : a.replace(/\/+$/, '');
        for (const entry of b._stack) {
          const full = base + (entry.pattern === '/' ? '/' : entry.pattern);
          layers.push({ type: 'route', method: entry.method, compiled: parsePattern(full), handlers: entry.handlers });
        }
      } else if (typeof a === 'function') {
        if (a.length === 4) errMws.push(a);
        else layers.push({ type: 'mw', handler: a });
      }
      return app;
    },
    get(p, ...h) { layers.push({ type: 'route', method: 'GET', compiled: parsePattern(p), handlers: h.flat() }); return app; },
    post(p, ...h) { layers.push({ type: 'route', method: 'POST', compiled: parsePattern(p), handlers: h.flat() }); return app; },
    put(p, ...h) { layers.push({ type: 'route', method: 'PUT', compiled: parsePattern(p), handlers: h.flat() }); return app; },
    patch(p, ...h) { layers.push({ type: 'route', method: 'PATCH', compiled: parsePattern(p), handlers: h.flat() }); return app; },
    delete(p, ...h) { layers.push({ type: 'route', method: 'DELETE', compiled: parsePattern(p), handlers: h.flat() }); return app; },
    disable() { return app; },
    listen(port, host, cb) {
      const server = http.createServer((req, res) => {
        enhanceRes(res);
        const parsed = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
        req.path = parsed.pathname;
        req.originalUrl = req.url;
        req.query = Object.fromEntries(parsed.searchParams.entries());
        req.params = {};
        req.cookies = parseCookies(req.headers.cookie || '');
        req.ip = req.socket.remoteAddress || '127.0.0.1';
        req.get = (name) => req.headers[String(name).toLowerCase()];

        const dispatchError = (err) => {
          let eIdx = 0;
          const nextErr = (e) => {
            if (eIdx >= errMws.length) {
              res.status(e.status || 500).json({ error: e.message || 'Internal server error' });
              return;
            }
            const handler = errMws[eIdx++];
            try { handler(e, req, res, nextErr); } catch (nested) { nextErr(nested); }
          };
          nextErr(err);
        };

        let idx = 0;
        const next = (err) => {
          if (err) return dispatchError(err);
          while (idx < layers.length) {
            const layer = layers[idx++];
            if (layer.type === 'mw') {
              try {
                const out = layer.handler(req, res, next);
                if (out && typeof out.catch === 'function') out.catch(dispatchError);
              } catch (e) {
                dispatchError(e);
              }
              return;
            }
            if (layer.method !== req.method && !(layer.method === 'GET' && req.method === 'HEAD')) continue;
            const match = req.path.match(layer.compiled.regex);
            if (!match) continue;
            req.params = {};
            layer.compiled.keys.forEach((k, i) => { req.params[k] = decodeURIComponent(match[i + 1]); });
            let hIdx = 0;
            const nextH = (e2) => {
              if (e2) return dispatchError(e2);
              if (hIdx >= layer.handlers.length) return next();
              const fn = layer.handlers[hIdx++];
              try {
                const out = fn(req, res, nextH);
                if (out && typeof out.catch === 'function') out.catch(dispatchError);
              } catch (e3) {
                dispatchError(e3);
              }
            };
            return nextH();
          }
          if (!res.headersSent) res.status(404).json({ error: 'Not found' });
        };
        next();
      });
      return server.listen(port, host, cb);
    }
  };
  return app;
}

createExpressCompat.Router = () => {
  const stack = [];
  const r = {
    _isRouter: true,
    _stack: stack,
    get(p, ...h) { stack.push({ method: 'GET', pattern: p, handlers: h.flat() }); return r; },
    post(p, ...h) { stack.push({ method: 'POST', pattern: p, handlers: h.flat() }); return r; },
    put(p, ...h) { stack.push({ method: 'PUT', pattern: p, handlers: h.flat() }); return r; },
    patch(p, ...h) { stack.push({ method: 'PATCH', pattern: p, handlers: h.flat() }); return r; },
    delete(p, ...h) { stack.push({ method: 'DELETE', pattern: p, handlers: h.flat() }); return r; }
  };
  return r;
};

createExpressCompat.json = ({ limit = '1mb' } = {}) => {
  const maxBytes = typeof limit === 'number' ? limit : 1024 * 1024;
  return (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      req.body = {};
      return next();
    }
    const ctype = String(req.headers['content-type'] || '');
    if (!ctype.includes('application/json')) {
      req.body = {};
      return next();
    }
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        const err = new Error('Request payload too large');
        err.status = 413;
        req.destroy();
        return next(err);
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) { req.body = {}; return next(); }
      try { req.body = JSON.parse(raw); next(); }
      catch (_) { const err = new Error('Invalid JSON body'); err.status = 400; next(err); }
    });
    req.on('error', next);
  };
};

createExpressCompat.static = (rootDir) => {
  const resolvedRoot = path.resolve(rootDir);
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api/')) return next();
    const safeRel = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '');
    let candidate = path.join(resolvedRoot, safeRel);
    if (!candidate.startsWith(resolvedRoot)) return next();
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      candidate = path.join(candidate, 'index.html');
    }
    if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) return next();
    const ext = path.extname(candidate).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    fs.createReadStream(candidate).pipe(res);
  };
};

let expressImpl;
try {
  expressImpl = require('express');
} catch (_) {
  expressImpl = createExpressCompat;
}

module.exports = expressImpl;
