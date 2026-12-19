import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLedger } from '../lib/ledger.mjs';
import { startServer } from '../lib/server.mjs';
import { positivePayCsv } from '../lib/positive-pay.mjs';
import { TEST_ACCOUNT, TEST_ROUTING } from '../lib/labels.mjs';

const ROUTING = 'CG-ROUTING';
const ACCOUNT = 'CG-ACCOUNT';
const ISSUER = { routing: ROUTING, account: ACCOUNT };
const COMPANY = 'test-company-token-0123456789';

function clock() {
  let tick = 0;
  return () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)).toISOString();
}

async function boot() {
  const ledger = await createLedger({ routing: ROUTING, account: ACCOUNT, now: clock(), scryptN: 1024 });
  const running = await startServer({ ledger, companyToken: COMPANY });
  async function api(method, path, { token, body } = {}) {
    const response = await fetch(running.url + path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let json = null;
    if (text && (response.headers.get('content-type') || '').includes('json')) json = JSON.parse(text);
    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      text,
      json,
    };
  }
  return { api, close: () => running.close() };
}

async function openStore(api) {
  const created = await api('POST', '/v1/stores', { token: COMPANY, body: { name: 'North' } });
  const session = await api('POST', '/v1/sessions', {
    body: { storeId: created.json.storeId, password: created.json.password, terminalId: 'term-1' },
  });
  return { storeId: created.json.storeId, token: session.json.token, terminalId: 'term-1' };
}

async function issueSerial(api) {
  const created = await api('POST', '/v1/serials', { token: COMPANY, body: {} });
  return created.json.serial;
}

function sale(partner, serial, amount) {
  return { storeId: partner.storeId, terminalId: partner.terminalId, serial, amount };
}

test('positive pay lists a sold unpaid serial and omits paid or stopped', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const unpaid = await issueSerial(app.api);
  const openPay = await issueSerial(app.api);
  const paid = await issueSerial(app.api);
  const stopped = await issueSerial(app.api);
  const unsold = await issueSerial(app.api);
  const unpaidSale = await app.api('POST', '/v1/sales', { token: store.token, body: sale(store, unpaid, 2500) });
  const openSale = await app.api('POST', '/v1/sales', { token: store.token, body: sale(store, openPay, 2600) });
  assert.equal((await app.api('POST', '/v1/sales', { token: store.token, body: sale(store, paid, 1800) })).status, 200);
  assert.equal((await app.api('POST', '/v1/sales', { token: store.token, body: sale(store, stopped, 1900) })).status, 200);
  assert.equal((await app.api('POST', '/v1/cash-outs', {
    token: store.token,
    body: { ...sale(store, openPay, 2600), routing: ROUTING, account: ACCOUNT },
  })).json.decision, 'pay');
  assert.equal((await app.api('POST', '/v1/cash-outs', {
    token: store.token,
    body: { ...sale(store, paid, 1800), routing: ROUTING, account: ACCOUNT },
  })).json.decision, 'pay');
  assert.equal((await app.api('POST', `/v1/cash-outs/${paid}/confirm`, {
    token: store.token,
    body: sale(store, paid, 1800),
  })).json.paid, true);
  assert.equal((await app.api('POST', `/v1/serials/${stopped}/stop`, { token: COMPANY })).status, 200);

  const denied = await app.api('GET', '/v1/positive-pay', { token: store.token });
  assert.equal(denied.status, 403);
  const anonymous = await app.api('GET', '/v1/positive-pay');
  assert.equal(anonymous.status, 401);

  const csv = await app.api('GET', '/v1/positive-pay', { token: COMPANY });
  assert.equal(csv.status, 200);
  assert.match(csv.contentType, /^text\/csv/);
  assert.deepEqual(csv.text.trimEnd().split('\n'), [
    'routing,account,serial,amount_cents,sold_date',
    `${ROUTING},${ACCOUNT},${unpaid},2500,${unpaidSale.json.soldAt}`,
    `${ROUTING},${ACCOUNT},${openPay},2600,${openSale.json.soldAt}`,
  ]);
  assert.equal(csv.text.includes(paid), false);
  assert.equal(csv.text.includes(stopped), false);
  assert.equal(csv.text.includes(unsold), false);
  const still = await app.api('GET', `/v1/serials/${unpaid}`, { token: COMPANY });
  assert.equal(still.json.unpaid, true);
  assert.equal(still.json.paid, false);
});

test('positive pay refuses an account number and does not store the test labels', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  const file = join(dir, 'ledger.json');
  const ledger = await createLedger({ routing: ROUTING, account: ACCOUNT, file, now: clock(), scryptN: 1024 });
  const store = await ledger.company.createStore({ name: 'North' });
  const created = await ledger.company.createSerial();
  const session = ledger.login({ storeId: store.storeId, password: store.password, terminalId: 'term-1' });
  const saleResult = await ledger.sell({
    storeId: session.storeId,
    terminalId: session.terminalId,
    serial: created.serial,
    amount: 2500,
  });
  const csv = positivePayCsv([{
    ...saleResult.serial,
    routing: 'NOT-A-ROUTING',
    account: 'NOT-AN-ACCOUNT',
  }], ISSUER);
  assert.equal(csv.includes('NOT-A-ROUTING'), false);
  assert.equal(csv.includes('NOT-AN-ACCOUNT'), false);
  assert.match(csv, new RegExp(`^routing,account,serial,amount_cents,sold_date\\n${ROUTING},${ACCOUNT},${created.serial},2500,`));
  const raw = readFileSync(file, 'utf8');
  assert.equal(raw.includes(ROUTING), false);
  assert.equal(raw.includes(ACCOUNT), false);
  assert.equal(raw.includes(TEST_ROUTING), false);
  assert.equal(raw.includes(TEST_ACCOUNT), false);
  assert.throws(() => positivePayCsv(saleResult, 'NOT-A-ROUTING'));
});
