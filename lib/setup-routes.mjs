import { timingSafeEqual } from 'node:crypto';
import { issueDriverToken } from './driver-session.mjs';

const headers = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff'
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

export function publicProtocol(encrypted, forwardedProto) {
  const forwarded = String(forwardedProto || '').split(',')[0].trim().toLowerCase();
  return forwarded === 'https' || encrypted === true ? 'https' : 'http';
}

function driverAccounts(env = process.env) {
  const accounts = [
    { name: 'Driver 1', password: '12345678' },
    { name: 'Driver 2', password: '12345678' },
    { name: 'Driver 3', password: '12345678' }
  ];
  const email = String(env.LOGIN_EMAIL || '').trim().toLowerCase();
  const password = String(env.LOGIN_PASSWORD || '');
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && password) accounts.push({ name: email, password });
  return accounts;
}

function accountName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function allowedHost(hostHeader, port, localAddress = '', allow = '') {
  const host = String(hostHeader || '').trim().toLowerCase();
  const names = new Set(['localhost:' + port, '127.0.0.1:' + port, '[::1]:' + port]);
  const address = String(localAddress || '').trim().toLowerCase();
  if (address && address !== '127.0.0.1' && address !== '::1' && address !== '::') {
    names.add(address.includes(':') ? '[' + address + ']:' + port : address + ':' + port);
  }
  for (const name of String(allow || '').split(',')) {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed || /[\s/\\]/.test(trimmed)) continue;
    names.add(trimmed.includes(':') ? trimmed : trimmed + ':' + port);
    if (!trimmed.includes(':')) names.add(trimmed);
  }
  return names.has(host);
}

export function googleClientId(env = process.env) {
  const value = String(env.GOOGLE_CLIENT_ID || '').trim();
  return /^\d{6,30}-[a-z0-9_-]{6,}\.apps\.googleusercontent\.com$/i.test(value) ? value : '';
}

function sameOrigin(request, url) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  return !(origin && origin !== url.origin) && !(site && !['same-origin', 'none'].includes(site));
}

function sameText(a, b) {
  const left = Buffer.from(String(a)), right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

function validCatalogKey(value) {
  const key = String(value || '').trim();
  return /^[A-Za-z0-9_-]{16,128}$/.test(key) ? key : '';
}

export function setupStatus(env = process.env, tlsReady = false) {
  const clientId = googleClientId(env);
  return {
    catalogConfigured: Boolean(String(env.BLUECART_API_KEY || '').trim()),
    google: clientId ? 'ready' : 'not-configured',
    googleClientId: clientId || null,
    payments: 'pending',
    retailerVerification: 'pending',
    httpsReady: tlsReady === true
  };
}

export function createSetupHandler({ env = process.env, saveCatalogKey, tlsReady = false, fetchImpl = globalThis.fetch } = {}) {
  return async function handleSetup(request) {
    const url = new URL(request.url);
    if (!sameOrigin(request, url)) return json({ error: { code: 'ORIGIN_NOT_ALLOWED' } }, 403);
    if (url.pathname === '/api/setup/status') {
      if (request.method !== 'GET') return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
      return json(setupStatus(env, tlsReady));
    }
    if (url.pathname === '/api/setup/catalog-key') {
      if (request.method !== 'POST') return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
      let body;
      try { body = await request.json(); }
      catch { return json({ error: { code: 'INVALID_KEY' } }, 400); }
      const key = validCatalogKey(body?.key);
      if (!key) return json({ error: { code: 'INVALID_KEY', message: 'Enter the BlueCart key from your server provider.' } }, 400);
      try { await saveCatalogKey?.(key); }
      catch { return json({ error: { code: 'NOT_SAVED', message: 'The key could not be saved on this server.' } }, 500); }
      env.BLUECART_API_KEY = key;
      return json({ ok: true, catalogConfigured: true });
    }
    if (url.pathname === '/api/auth/login') {
      if (request.method !== 'POST') return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
      let body;
      try { body = await request.json(); }
      catch { return json({ error: { code: 'INVALID_LOGIN' } }, 400); }
      const name = accountName(body?.email || body?.name).slice(0, 80);
      const password = String(body?.password || '').trim().slice(0, 200);
      const account = driverAccounts(env).find(item => accountName(item.name) === name && sameText(password, item.password));
      if (!account) return json({ error: { code: 'INVALID_LOGIN', message: 'That name or password does not match.' } }, 401);
      return json({ ok: true, name: account.name, token: issueDriverToken(account.name) });
    }
    if (url.pathname === '/api/auth/google') {
      if (!googleClientId(env)) return json({ error: { code: 'NOT_CONFIGURED', message: 'Google Sign-In is not connected. The local driver profile remains available.' } }, 503);
      if (request.method !== 'POST') return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
      let body;
      try { body = await request.json(); }
      catch { return json({ error: { code: 'INVALID_CREDENTIAL' } }, 400); }
      const credential = String(body?.credential || '');
      if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(credential) || credential.length > 4096) return json({ error: { code: 'INVALID_CREDENTIAL' } }, 400);
      const checked = await fetchImpl('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
      if (!checked.ok) return json({ error: { code: 'INVALID_CREDENTIAL' } }, 401);
      const claims = await checked.json();
      if (claims.aud !== googleClientId(env) || claims.email_verified !== 'true' || !claims.sub) return json({ error: { code: 'INVALID_CREDENTIAL' } }, 401);
      return json({ name: String(claims.name || claims.email || 'Driver').slice(0, 80), email: String(claims.email || '').slice(0, 120), sub: String(claims.sub).slice(0, 80) });
    }
    return json({ error: { code: 'NOT_FOUND' } }, 404);
  };
}
