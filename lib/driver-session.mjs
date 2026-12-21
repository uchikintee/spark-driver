import { createHmac, timingSafeEqual } from 'node:crypto';

const SECRET = process.env.ORDER_SYNC_SECRET || 'driver-kit-shared-orders-v1';

function knownDriver(name) {
  return name === 'Driver 1' || name === 'Driver 2' || name === 'Driver 3' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(name || ''));
}
const HALF_YEAR = 180 * 24 * 60 * 60 * 1000;

export function issueDriverToken(name, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ name, exp: now + HALF_YEAR })).toString('base64url');
  const sig = createHmac('sha256', SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}

export function readDriverToken(header, now = Date.now()) {
  const match = String(header || '').match(/^Bearer\s+([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/);
  if (!match) return null;
  const expected = createHmac('sha256', SECRET).update(match[1]).digest('base64url');
  const left = Buffer.from(match[2]);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  let body;
  try { body = JSON.parse(Buffer.from(match[1], 'base64url').toString()); }
  catch { return null; }
  if (!body || !knownDriver(body.name)) return null;
  if (!Number.isFinite(body.exp) || body.exp < now) return null;
  return body.name;
}
