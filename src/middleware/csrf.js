'use strict';

const crypto = require('node:crypto');
const config = require('../config');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const COOKIE_NAME = 'horalo_csrf';

function issueCsrfToken(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; SameSite=Lax; HttpOnly=false`
  );
  return token;
}

function getCookieToken(req) {
  if (req.cookies && req.cookies[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const header = String(req.headers.cookie || '');
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === COOKIE_NAME) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return '';
}

function csrfProtection(req, res, next) {
  if (!req.path.startsWith('/api/')) return next();

  if (SAFE_METHODS.has(req.method)) {
    if (!getCookieToken(req)) {
      issueCsrfToken(res);
    }
    return next();
  }

  // Allow CSRF token endpoint itself
  if (req.path === '/api/csrf-token') return next();

  const cookieToken = getCookieToken(req);
  const headerToken = String(req.headers[config.csrfHeaderName] || '');

  // If browser sends matching double-submit cookie & header, verify timing-safe.
  if (cookieToken && headerToken && cookieToken.length === headerToken.length) {
    const a = Buffer.from(cookieToken);
    const b = Buffer.from(headerToken);
    if (crypto.timingSafeEqual(a, b)) return next();
  }

  // Also allow same-origin non-cookie API tests only if explicit header absent? No — enforce CSRF properly!
  return res.status(403).json({
    error: 'Invalid or missing CSRF token. Refresh the page and try again.'
  });
}

module.exports = { csrfProtection, issueCsrfToken, getCookieToken, COOKIE_NAME };
