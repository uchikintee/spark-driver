import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLedger } from '../lib/ledger.mjs';
import { startServer } from '../lib/server.mjs';

const ROUTING = 'CG-ROUTING';
const ACCOUNT = 'CG-ACCOUNT';
const COMPANY = 'test-company-token-0123456789';

function clock() {
  let tick = 0;
  return () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)).toISOString();
}

async function boot() {
  const ledger = await createLedger({
    routing: ROUTING,
    account: ACCOUNT,
    now: clock(),
    scryptN: 1024,
  });
  const running = await startServer({ ledger, companyToken: COMPANY });
  async function api(method, path, { token, body } = {}) {
    const response = await fetch(running.url + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, json: text ? JSON.parse(text) : null };
  }
  return { api, close: () => running.close() };
}

async function openStore(api, { name = 'North', terminalId = 'term-1' } = {}) {
  const created = await api('POST', '/v1/stores', { token: COMPANY, body: { name } });
  assert.equal(created.status, 201);
  const session = await api('POST', '/v1/sessions', {
    body: { storeId: created.json.storeId, password: created.json.password, terminalId },
  });
  assert.equal(session.status, 200);
  assert.equal(session.json.terminalId, terminalId);
  return {
    storeId: created.json.storeId,
    password: created.json.password,
    token: session.json.token,
    terminalId,
  };
}

async function issueSerial(api) {
  const created = await api('POST', '/v1/serials', {
    token: COMPANY,
    body: { serial: 'NOT-OURS', paid: true, amount: 1 },
  });
  assert.equal(created.status, 201);
  assert.match(created.json.serial, /^CGMO-[0-9A-F]{16}$/);
  assert.equal(created.json.sold, false);
  assert.equal(created.json.unpaid, false);
  assert.equal(created.json.paid, false);
  assert.equal(created.json.stopped, false);
  assert.equal(created.json.amount, null);
  return created.json.serial;
}

function saleBody(partner, serial, amount) {
  return {
    storeId: partner.storeId,
    terminalId: partner.terminalId,
    serial,
    amount,
    paid: true,
  };
}

function scanBody(partner, serial, amount, routing = ROUTING, account = ACCOUNT) {
  return {
    storeId: partner.storeId,
    terminalId: partner.terminalId,
    routing,
    account,
    serial,
    amount,
    paid: true,
  };
}

async function sell(api, partner, serial, amount) {
  return api('POST', '/v1/sales', { token: partner.token, body: saleBody(partner, serial, amount) });
}

async function cashOut(api, partner, serial, amount, routing, account) {
  return api('POST', '/v1/cash-outs', {
    token: partner.token,
    body: scanBody(partner, serial, amount, routing, account),
  });
}

async function confirm(api, partner, serial, amount) {
  return api('POST', `/v1/cash-outs/${serial}/confirm`, {
    token: partner.token,
    body: saleBody(partner, serial, amount),
  });
}

test('a created serial starts unsold', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const serial = await issueSerial(app.api);
  const read = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(read.status, 200);
  assert.equal(read.json.sold, false);
  assert.equal(read.json.unpaid, false);
  assert.equal(read.json.paid, false);
  assert.equal(read.json.stopped, false);
  assert.equal(read.json.amount, null);
  const missing = await app.api('GET', '/v1/unsold-serial');
  assert.equal(missing.status, 401);
});

test('a sale then cash-out confirm marks the serial paid', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const seller = await openStore(app.api, { name: 'North', terminalId: 'term-1' });
  const payer = await openStore(app.api, { name: 'South', terminalId: 'term-9' });
  const serial = await issueSerial(app.api);
  const sale = await sell(app.api, seller, serial, 2500);
  assert.equal(sale.status, 200);
  assert.deepEqual(sale.json, {
    accepted: true,
    serial,
    amount: 2500,
    payeeName: null,
    sold: true,
    unpaid: true,
    paid: false,
    stopped: false,
    storeId: seller.storeId,
    terminalId: 'term-1',
    soldAt: sale.json.soldAt,
  });
  assert.equal(typeof sale.json.soldAt, 'string');

  const pay = await cashOut(app.api, payer, serial, 2500);
  assert.deepEqual(pay.json, { decision: 'pay', serial, amount: 2500 });
  const during = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(during.json.paid, false);
  assert.equal(during.json.unpaid, true);
  assert.equal(during.json.openPay.terminalId, 'term-9');

  const wrongAmount = await confirm(app.api, payer, serial, 2499);
  assert.equal(wrongAmount.status, 409);
  assert.equal(wrongAmount.json.reason, 'amount_mismatch');
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.paid, false);

  const done = await confirm(app.api, payer, serial, 2500);
  assert.equal(done.status, 200);
  assert.equal(done.json.confirmed, true);
  assert.equal(done.json.paid, true);
  assert.equal(done.json.unpaid, false);
  assert.equal(done.json.amount, 2500);

  const after = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(after.json.paid, true);
  assert.equal(after.json.unpaid, false);
  assert.equal(after.json.openPay, null);
  assert.notEqual(after.json.paidAt, null);

  const sellerAccount = await app.api('GET', '/v1/account', { token: seller.token });
  assert.equal(sellerAccount.json.salesCollected, 2500);
  assert.equal(sellerAccount.json.cashOutsPaid, 0);
  const payerAccount = await app.api('GET', '/v1/account', { token: payer.token });
  assert.equal(payerAccount.json.salesCollected, 0);
  assert.equal(payerAccount.json.cashOutsPaid, 2500);
  assert.equal(payerAccount.json.events[0].type, 'cash_out');
});

test('cash-out declines never sold when the serial was not sold', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const serial = await issueSerial(app.api);
  const result = await cashOut(app.api, store, serial, 2500);
  assert.equal(result.status, 200);
  assert.deepEqual(result.json, { decision: 'decline', reason: 'never_sold', message: 'Never sold' });
  const view = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(view.json.sold, false);
  assert.equal(view.json.paid, false);
  assert.equal(view.json.openPay, null);
});

test('cash-out declines already paid after confirm', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const serial = await issueSerial(app.api);
  assert.equal((await sell(app.api, store, serial, 1800)).status, 200);
  assert.equal((await cashOut(app.api, store, serial, 1800)).json.decision, 'pay');
  const first = await confirm(app.api, store, serial, 1800);
  assert.equal(first.json.confirmed, true);
  const again = await cashOut(app.api, store, serial, 1800);
  assert.deepEqual(again.json, { decision: 'decline', reason: 'already_paid', message: 'Already paid' });
  const mismatch = await cashOut(app.api, store, serial, 1801);
  assert.equal(mismatch.json.reason, 'already_paid');
  const view = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(view.json.paidAt, first.json.paidAt);
  const account = await app.api('GET', '/v1/account', { token: store.token });
  assert.equal(account.json.cashOutsPaid, 1800);
});

test('cash-out declines an amount mismatch and leaves the locked amount', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const serial = await issueSerial(app.api);
  assert.equal((await sell(app.api, store, serial, 2500)).status, 200);
  const secondSale = await sell(app.api, store, serial, 9999);
  assert.equal(secondSale.status, 409);
  assert.equal(secondSale.json.reason, 'already_sold');
  const mismatch = await cashOut(app.api, store, serial, 9999);
  assert.deepEqual(mismatch.json, { decision: 'decline', reason: 'amount_mismatch', message: 'Amount mismatch' });
  const view = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(view.json.amount, 2500);
  assert.equal(view.json.unpaid, true);
  assert.equal(view.json.paid, false);
  assert.equal(view.json.openPay, null);
});

test('cash-out declines a stopped serial and a store cannot set or clear the stop', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const serial = await issueSerial(app.api);
  assert.equal((await sell(app.api, store, serial, 2500)).status, 200);

  const storeStop = await app.api('POST', `/v1/serials/${serial}/stop`, { token: store.token });
  assert.equal(storeStop.status, 403);
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.stopped, false);

  const companyStop = await app.api('POST', `/v1/serials/${serial}/stop`, { token: COMPANY });
  assert.equal(companyStop.status, 200);
  assert.equal(companyStop.json.stopped, true);
  assert.equal(companyStop.json.unpaid, false);
  assert.equal(companyStop.json.paid, false);

  const storeClear = await app.api('DELETE', `/v1/serials/${serial}/stop`, { token: store.token });
  assert.equal(storeClear.status, 403);
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.stopped, true);

  const declined = await cashOut(app.api, store, serial, 2500);
  assert.deepEqual(declined.json, { decision: 'decline', reason: 'stopped', message: 'Stopped' });
  const confirmStopped = await confirm(app.api, store, serial, 2500);
  assert.equal(confirmStopped.json.confirmed, false);
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.paid, false);

  const cleared = await app.api('DELETE', `/v1/serials/${serial}/stop`, { token: COMPANY });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.stopped, false);
  assert.equal(cleared.json.unpaid, true);
});

test('a second terminal on the same store can sell and cash out', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const created = await app.api('POST', '/v1/stores', { token: COMPANY, body: { name: 'North' } });
  const terminalA = await app.api('POST', '/v1/sessions', {
    body: { storeId: created.json.storeId, password: created.json.password, terminalId: 'term-a' },
  });
  const terminalB = await app.api('POST', '/v1/sessions', {
    body: { storeId: created.json.storeId, password: created.json.password, terminalId: 'term-b' },
  });
  const partnerA = { storeId: created.json.storeId, token: terminalA.json.token, terminalId: 'term-a' };
  const partnerB = { storeId: created.json.storeId, token: terminalB.json.token, terminalId: 'term-b' };
  const first = await issueSerial(app.api);
  const second = await issueSerial(app.api);

  assert.equal((await sell(app.api, partnerA, first, 1500)).json.terminalId, 'term-a');
  assert.equal((await sell(app.api, partnerB, second, 2500)).json.terminalId, 'term-b');
  assert.equal((await cashOut(app.api, partnerB, first, 1500)).json.decision, 'pay');
  assert.equal((await confirm(app.api, partnerB, first, 1500)).json.paid, true);
  assert.equal((await cashOut(app.api, partnerA, second, 2500)).json.decision, 'pay');
  assert.equal((await confirm(app.api, partnerA, second, 2500)).json.paid, true);

  const account = await app.api('GET', '/v1/account', { token: partnerA.token });
  assert.equal(account.json.salesCollected, 4000);
  assert.equal(account.json.cashOutsPaid, 4000);
  const soldBy = await app.api('GET', `/v1/serials/${first}`, { token: COMPANY });
  assert.equal(soldBy.json.terminalId, 'term-a');
  assert.equal(soldBy.json.paidTerminalId, 'term-b');
});

test('pay does not mark the serial paid until that cash-out is confirmed', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api, { terminalId: 'term-1' });
  const other = await app.api('POST', '/v1/sessions', {
    body: { storeId: store.storeId, password: store.password, terminalId: 'term-2' },
  });
  const partnerB = { storeId: store.storeId, token: other.json.token, terminalId: 'term-2' };
  const serial = await issueSerial(app.api);
  assert.equal((await sell(app.api, store, serial, 2500)).status, 200);

  const early = await confirm(app.api, store, serial, 2500);
  assert.equal(early.status, 409);
  assert.equal(early.json.reason, 'no_open_pay');
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.paid, false);

  assert.equal((await cashOut(app.api, store, serial, 2500)).json.decision, 'pay');
  const second = await cashOut(app.api, partnerB, serial, 2500);
  assert.deepEqual(second.json, {
    decision: 'decline',
    reason: 'pay_outstanding',
    message: 'Pay already in progress',
  });
  const hijack = await confirm(app.api, partnerB, serial, 2500);
  assert.equal(hijack.json.reason, 'no_open_pay');
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.paid, false);

  const direct = await app.api('POST', `/v1/serials/${serial}/paid`, {
    token: COMPANY,
    body: { paid: true },
  });
  assert.equal(direct.status, 404);
  assert.equal((await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY })).json.unpaid, true);

  const cleared = await app.api('POST', `/v1/serials/${serial}/clear-open-pay`, { token: COMPANY });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.unpaid, true);
  assert.equal(cleared.json.paid, false);
  assert.equal(cleared.json.openPay, null);
  const storeClear = await app.api('POST', `/v1/serials/${serial}/clear-open-pay`, { token: store.token });
  assert.equal(storeClear.status, 403);

  assert.equal((await cashOut(app.api, store, serial, 2500)).json.decision, 'pay');
  assert.equal((await confirm(app.api, store, serial, 2500)).json.paid, true);
});

test('a serial this system did not create cannot be sold or paid', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const before = await app.api('GET', '/v1/serials', { token: COMPANY });
  const foreign = 'WU-123456';
  const sale = await sell(app.api, store, foreign, 2500);
  assert.equal(sale.status, 409);
  assert.equal(sale.json.reason, 'not_ours');
  const scan = await cashOut(app.api, store, foreign, 2500);
  assert.deepEqual(scan.json, { decision: 'decline', reason: 'never_sold', message: 'Never sold' });
  const after = await app.api('GET', '/v1/serials', { token: COMPANY });
  assert.deepEqual(after.json.serials, before.json.serials);
  const printed = await app.api('POST', '/v1/print', {
    token: store.token,
    body: { serial: foreign, amount: 2500 },
  });
  assert.equal(printed.status, 404);
  const blank = await app.api('GET', '/v1/unsold-serial', { token: store.token });
  assert.equal(blank.status, 409);
  assert.equal(blank.json.reason, 'none_available');
});

test('a foreign routing or account is declined and the serial stays unpaid', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const serial = await issueSerial(app.api);
  assert.equal((await sell(app.api, store, serial, 2500)).status, 200);
  const wrongRouting = await cashOut(app.api, store, serial, 2500, 'OTHER-ROUTING', ACCOUNT);
  assert.deepEqual(wrongRouting.json, { decision: 'decline', reason: 'not_ours', message: 'Not our item' });
  const wrongAccount = await cashOut(app.api, store, serial, 2500, ROUTING, 'OTHER-ACCOUNT');
  assert.equal(wrongAccount.json.reason, 'not_ours');
  const view = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(view.json.unpaid, true);
  assert.equal(view.json.paid, false);
  assert.equal(view.json.openPay, null);
});

test('a stop during an open pay cannot be confirmed', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const serial = await issueSerial(app.api);
  assert.equal((await sell(app.api, store, serial, 2500)).status, 200);
  assert.equal((await cashOut(app.api, store, serial, 2500)).json.decision, 'pay');
  assert.equal((await app.api('POST', `/v1/serials/${serial}/stop`, { token: COMPANY })).status, 200);
  const confirmed = await confirm(app.api, store, serial, 2500);
  assert.equal(confirmed.json.reason, 'stopped');
  const view = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(view.json.paid, false);
  assert.equal(view.json.stopped, true);
  assert.equal(view.json.openPay, null);
});

test('a terminal cannot sell as a different store', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const other = await openStore(app.api, { name: 'East', terminalId: 'term-1' });
  const serial = await issueSerial(app.api);
  const spoofed = await app.api('POST', '/v1/sales', {
    token: store.token,
    body: { storeId: other.storeId, terminalId: 'term-1', serial, amount: 2500 },
  });
  assert.equal(spoofed.status, 403);
  const view = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(view.json.sold, false);
  const storeList = await app.api('GET', '/v1/serials', { token: store.token });
  assert.equal(storeList.status, 403);
});

test('open pay and paid state survive a restart without the store password', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  const file = join(dir, 'ledger.json');
  const options = { routing: ROUTING, account: ACCOUNT, file, now: clock(), scryptN: 1024 };
  const first = await createLedger(options);
  const store = await first.company.createStore({ name: 'North' });
  const created = await first.company.createSerial();
  const session = first.login({ storeId: store.storeId, password: store.password, terminalId: 'term-1' });
  assert.equal(session.ok, true);
  const sale = await first.sell({
    storeId: session.storeId,
    terminalId: session.terminalId,
    serial: created.serial,
    amount: 2500,
  });
  assert.equal(sale.accepted, true);
  const pay = await first.requestCashOut({
    storeId: session.storeId,
    terminalId: session.terminalId,
    routing: ROUTING,
    account: ACCOUNT,
    serial: created.serial,
    amount: 2500,
  });
  assert.equal(pay.decision, 'pay');

  const reloaded = await createLedger(options);
  assert.equal(reloaded.session(session.token), null);
  const again = reloaded.login({ storeId: store.storeId, password: store.password, terminalId: 'term-1' });
  const blocked = await reloaded.requestCashOut({
    storeId: again.storeId,
    terminalId: again.terminalId,
    routing: ROUTING,
    account: ACCOUNT,
    serial: created.serial,
    amount: 2500,
  });
  assert.equal(blocked.reason, 'pay_outstanding');
  const confirmed = await reloaded.confirmCashOut({
    storeId: again.storeId,
    terminalId: again.terminalId,
    serial: created.serial,
    amount: 2500,
  });
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.serial.paid, true);
  assert.equal(confirmed.serial.unpaid, false);

  const persisted = await createLedger(options);
  const view = persisted.company.getSerial(created.serial);
  assert.equal(view.paid, true);
  assert.equal(view.unpaid, false);
  const raw = readFileSync(file, 'utf8');
  assert.equal(raw.includes(store.password), false);
  assert.equal(raw.includes('westernunion'), false);
});

test('the service does not call another issuer or mark a serial paid on its own', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = ['boot.mjs', ...readdirSync(join(root, 'lib')).map((name) => join('lib', name))];
  const source = files.map((name) => readFileSync(join(root, name), 'utf8')).join('\n');
  for (const banned of ['westernunion', 'moneygram', 'usps.com', 'fetch(', 'http.request', 'https.request', 'pdf', 'micr']) {
    assert.equal(source.toLowerCase().includes(banned), false, banned);
  }
  assert.equal((source.match(/paidAt\s*=/g) || []).length, 1);
  assert.equal(source.includes('function markPaid'), false);
});

test('the pages do not contain a store password', async () => {
  const ledger = await createLedger({ routing: ROUTING, account: ACCOUNT, now: clock(), scryptN: 1024 });
  const running = await startServer({
    ledger,
    companyToken: COMPANY,
    sampleLogin: { storeId: 'st_example', password: 'super-secret-password', terminalId: 'term-9' },
  });
  const sale = await fetch(running.url + '/').then((response) => response.text());
  const cashOut = await fetch(running.url + '/cash-out').then((response) => response.text());
  await running.close();
  assert.equal(sale.includes('super-secret-password'), false);
  assert.equal(cashOut.includes('super-secret-password'), false);
  assert.match(sale, /id="store-id" value="st_example"/);
  assert.match(sale, /id="terminal-id" name="terminalId" value="term-9"/);
  assert.equal(sale.includes('value="super-secret-password"'), false);
});

test('sign-in stops after eight attempts in a minute', async () => {
  const app = await boot();
  const created = await app.api('POST', '/v1/stores', { token: COMPANY, body: { name: 'North' } });
  assert.equal(created.status, 201);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const failed = await app.api('POST', '/v1/sessions', {
      body: { storeId: created.json.storeId, password: 'wrong-password', terminalId: 'term-1' },
    });
    assert.equal(failed.status, 401);
  }
  const blocked = await app.api('POST', '/v1/sessions', {
    body: { storeId: created.json.storeId, password: created.json.password, terminalId: 'term-1' },
  });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.json.message, 'Too many sign-in attempts');
  await app.close();
});
