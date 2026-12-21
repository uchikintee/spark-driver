import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDriverToken } from './driver-session.mjs';

const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' };
const defaultFile = fileURLToPath(new URL('../data/shared-orders.json', import.meta.url));
const MAX_ORDERS = 300;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

function text(value, max) {
  return String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
}

function shrink(value, depth = 0) {
  if (value == null || depth > 6) return null;
  if (typeof value === 'string') {
    if (value.startsWith('data:')) return '';
    return value.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 1000);
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 80).map(item => shrink(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).slice(0, 40)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      out[key] = shrink(value[key], depth + 1);
    }
    return out;
  }
  return null;
}

export function sanitizeOrder(input) {
  const orderId = text(input?.orderId, 80);
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{3,79}$/.test(orderId)) return null;
  const receipt = shrink(input) || {};
  receipt.orderId = orderId;
  receipt.kind = receipt.kind === 'trip-summary' ? 'trip-summary' : 'independent';
  receipt.status = 'saved';
  receipt.paymentStatus = 'not-processed';
  receipt.driverName = text(receipt.driverName, 80) || 'Driver';
  receipt.customerName = text(receipt.customerName, 120);
  receipt.store = text(receipt.store, 160) || 'Location not selected';
  receipt.createdAt = /^\d{4}-\d{2}-\d{2}T/.test(String(receipt.createdAt || '')) ? text(receipt.createdAt, 40) : new Date().toISOString();
  delete receipt.transaction;
  delete receipt.exitPass;
  delete receipt.connected;
  return receipt;
}

function sameOrigin(request, url) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  return !(origin && origin !== url.origin) && !(site && !['same-origin', 'none'].includes(site));
}

export function createOrderLedger(file = process.env.ORDER_LEDGER_FILE || defaultFile) {
  let orders = [];
  let loaded = false;
  let chain = Promise.resolve();
  const enqueue = job => {
    const run = chain.then(job, job);
    chain = run.then(() => {}, () => {});
    return run;
  };
  async function load() {
    if (loaded) return;
    loaded = true;
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'));
      orders = Array.isArray(parsed) ? parsed.map(sanitizeOrder).filter(Boolean).slice(0, MAX_ORDERS) : [];
    } catch (error) {
      if (error.code !== 'ENOENT') orders = [];
    }
  }
  async function persist() {
    await mkdir(dirname(file), { recursive: true });
    const next = file + '.tmp';
    await writeFile(next, JSON.stringify(orders), { mode: 0o600 });
    await rename(next, file);
  }
  async function merge(incoming) {
    await load();
    const seen = new Set(orders.map(order => order.orderId));
    for (const item of incoming) {
      const order = sanitizeOrder(item);
      if (!order || seen.has(order.orderId)) continue;
      orders.push(order);
      seen.add(order.orderId);
    }
    orders.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    if (orders.length > MAX_ORDERS) orders = orders.slice(0, MAX_ORDERS);
    await persist();
    return orders.map(order => ({ ...order }));
  }
  return {
    merge: incoming => enqueue(() => merge(incoming)),
    list: () => enqueue(async () => { await load(); return orders.map(order => ({ ...order })); })
  };
}

let ledger;
let ledgerFile;
function currentLedger() {
  const file = process.env.ORDER_LEDGER_FILE || defaultFile;
  if (!ledger || ledgerFile !== file) {
    ledger = createOrderLedger(file);
    ledgerFile = file;
  }
  return ledger;
}

export async function handleSharedOrders(request) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/orders') return json({ error: { code: 'NOT_FOUND' } }, 404);
  if (!sameOrigin(request, url)) return json({ error: { code: 'ORIGIN_NOT_ALLOWED' } }, 403);
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  const driver = readDriverToken(request.headers.get('authorization'));
  if (!driver) return json({ error: { code: 'SIGN_IN', message: 'Sign in as Driver 1, Driver 2, Driver 3, or your email to see shared orders.' } }, 401);
  if (request.method === 'GET' || request.method === 'HEAD') {
    const orders = await currentLedger().list();
    return json({ orders });
  }
  let body;
  try { body = await request.json(); }
  catch { return json({ error: { code: 'INVALID_ORDERS' } }, 400); }
  const incoming = Array.isArray(body?.orders) ? body.orders.slice(0, 40) : [];
  try {
    const orders = await currentLedger().merge(incoming);
    return json({ orders, driver });
  } catch {
    return json({ error: { code: 'NOT_SAVED', message: 'The shared order list could not be saved.' } }, 500);
  }
}
