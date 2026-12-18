import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { code128Bits, code128Checksum } from '../lib/code128.mjs';
import { decodeGrayPng } from '../lib/gray-png.mjs';
import { createLedger } from '../lib/ledger.mjs';
import { startServer } from '../lib/server.mjs';
import { createTestBarcode, parseTestPayload, readTestBarcode } from '../lib/sale-barcode.mjs';
import { TEST_ACCOUNT, TEST_ROUTING } from '../lib/labels.mjs';

const ROUTING = 'CG-ROUTING';
const ACCOUNT = 'CG-ACCOUNT';
const ISSUER = { routing: ROUTING, account: ACCOUNT };
const SAMPLE_ISSUER = { routing: TEST_ROUTING, account: TEST_ACCOUNT };
const COMPANY = 'test-company-token-0123456789';
const SAMPLE = {
  serial: 'CGMO-0123456789ABCDEF',
  amount: 2500,
  storeId: 'st_0123456789abcdef',
};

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
  const session = await api('POST', '/v1/sessions', {
    body: { storeId: created.json.storeId, password: created.json.password, terminalId },
  });
  return {
    storeId: created.json.storeId,
    password: created.json.password,
    token: session.json.token,
    terminalId,
  };
}

async function issueSerial(api) {
  const created = await api('POST', '/v1/serials', { token: COMPANY, body: {} });
  return created.json.serial;
}

function bodyFor(partner, serial, amount, extra = {}) {
  return { storeId: partner.storeId, terminalId: partner.terminalId, serial, amount, ...extra };
}

test('code 128 uses the published checksum and patterns', () => {
  assert.equal(code128Checksum(103, [48, 42, 42, 17, 18, 19, 35]), 54);
  assert.equal(code128Bits('A'), '11010010000' + '10100011000' + '10001011000' + '1100011101011');
});

test('the sample barcode encodes and decodes our fields', () => {
  const written = createTestBarcode(SAMPLE, SAMPLE_ISSUER);
  const samplePath = fileURLToPath(new URL('../samples/test-barcode.png', import.meta.url));
  const saved = readFileSync(samplePath);
  assert.deepEqual(decodeGrayPng(saved).pixels, decodeGrayPng(written.png).pixels);
  const expected = { ...SAMPLE, routing: TEST_ROUTING, account: TEST_ACCOUNT };
  assert.deepEqual(readTestBarcode(saved, SAMPLE_ISSUER), expected);
  assert.deepEqual(readTestBarcode(written.png, SAMPLE_ISSUER), expected);
  const broken = Buffer.from(written.png);
  broken[Math.floor(broken.length / 2)] ^= 0xff;
  assert.throws(() => readTestBarcode(broken, SAMPLE_ISSUER));
  assert.throws(() => parseTestPayload(`CG1|${SAMPLE.serial}|2500|${SAMPLE.storeId}|OTHER-ROUTING|${TEST_ACCOUNT}`, SAMPLE_ISSUER));
});

test('a sold unpaid serial pays from the test barcode and stays unpaid', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const seller = await openStore(app.api, { name: 'North', terminalId: 'term-1' });
  const payer = await openStore(app.api, { name: 'South', terminalId: 'term-9' });
  const serial = await issueSerial(app.api);
  assert.equal((await app.api('POST', '/v1/sales', {
    token: seller.token,
    body: bodyFor(seller, serial, 2500, { payeeName: 'Jamie Cole' }),
  })).status, 200);

  const pay = await app.api('POST', '/v1/test-barcodes', {
    token: payer.token,
    body: bodyFor(payer, serial, 2500),
  });
  assert.equal(pay.status, 200);
  assert.equal(pay.json.decision, 'pay');
  assert.equal(pay.json.serial, serial);
  assert.equal(pay.json.amount, 2500);
  assert.equal(pay.json.storeId, payer.storeId);
  assert.equal(pay.json.routing, ROUTING);
  assert.equal(pay.json.account, ACCOUNT);
  assert.equal(pay.json.readBack, true);
  assert.deepEqual(readTestBarcode(Buffer.from(pay.json.pngBase64, 'base64'), ISSUER), {
    serial,
    amount: 2500,
    storeId: payer.storeId,
    routing: ROUTING,
    account: ACCOUNT,
  });
  const during = await app.api('GET', `/v1/serials/${serial}`, { token: COMPANY });
  assert.equal(during.json.payeeName, 'Jamie Cole');
  assert.equal(during.json.unpaid, true);
  assert.equal(during.json.paid, false);
  assert.equal(during.json.openPay, null);
  assert.equal(during.json.storeId, seller.storeId);

  const cash = await app.api('POST', '/v1/cash-outs', {
    token: payer.token,
    body: bodyFor(payer, serial, 2500, { routing: ROUTING, account: ACCOUNT }),
  });
  assert.equal(cash.json.decision, 'pay');
  assert.equal((await app.api('POST', `/v1/cash-outs/${serial}/confirm`, {
    token: payer.token,
    body: bodyFor(payer, serial, 2500),
  })).json.paid, true);
  const again = await app.api('POST', '/v1/test-barcodes', {
    token: payer.token,
    body: bodyFor(payer, serial, 1800),
  });
  assert.equal(again.json.decision, 'decline');
  assert.equal(again.json.reason, 'already_paid');
});

test('the test barcode uses the cash-out decline reasons', async (t) => {
  const app = await boot();
  t.after(() => app.close());
  const store = await openStore(app.api);
  const unsold = await issueSerial(app.api);
  const mismatch = await issueSerial(app.api);
  const stopped = await issueSerial(app.api);
  assert.equal((await app.api('POST', '/v1/sales', { token: store.token, body: bodyFor(store, mismatch, 2500) })).status, 200);
  assert.equal((await app.api('POST', '/v1/sales', { token: store.token, body: bodyFor(store, stopped, 2500) })).status, 200);
  assert.equal((await app.api('POST', `/v1/serials/${stopped}/stop`, { token: COMPANY })).status, 200);

  const neverSold = await app.api('POST', '/v1/test-barcodes', { token: store.token, body: bodyFor(store, unsold, 2500) });
  assert.deepEqual(
    { decision: neverSold.json.decision, reason: neverSold.json.reason, message: neverSold.json.message },
    { decision: 'decline', reason: 'never_sold', message: 'Never sold' },
  );
  const wrongAmount = await app.api('POST', '/v1/test-barcodes', { token: store.token, body: bodyFor(store, mismatch, 9999) });
  assert.equal(wrongAmount.json.reason, 'amount_mismatch');
  assert.equal(readTestBarcode(Buffer.from(wrongAmount.json.pngBase64, 'base64'), ISSUER).amount, 9999);
  assert.equal((await app.api('GET', `/v1/serials/${mismatch}`, { token: COMPANY })).json.amount, 2500);
  const stoppedScan = await app.api('POST', '/v1/test-barcodes', { token: store.token, body: bodyFor(store, stopped, 2500) });
  assert.equal(stoppedScan.json.reason, 'stopped');
  const foreign = await app.api('POST', '/v1/test-barcodes', { token: store.token, body: bodyFor(store, 'OTHER-123456', 2500) });
  assert.deepEqual(foreign.json, { decision: 'decline', reason: 'never_sold', message: 'Never sold' });

  const rejected = await app.api('POST', '/v1/test-barcodes', {
    token: store.token,
    body: bodyFor(store, mismatch, 2500, { routing: 'NOT-A-ROUTING', account: 'NOT-AN-ACCOUNT' }),
  });
  assert.equal(rejected.status, 400);
  assert.equal(JSON.stringify(rejected.json).includes('NOT-A-ROUTING'), false);
});

test('a test barcode is not written into the ledger file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  const file = join(dir, 'ledger.json');
  const ledger = await createLedger({ routing: ROUTING, account: ACCOUNT, file, now: clock(), scryptN: 1024 });
  const store = await ledger.company.createStore({ name: 'North' });
  const created = await ledger.company.createSerial();
  const session = ledger.login({ storeId: store.storeId, password: store.password, terminalId: 'term-1' });
  await ledger.sell({
    storeId: session.storeId,
    terminalId: session.terminalId,
    serial: created.serial,
    amount: 2500,
    payeeName: 'Jamie Cole',
  });
  const checked = ledger.company.getSerial(created.serial);
  createTestBarcode({ serial: created.serial, amount: 2500, storeId: checked.storeId }, ISSUER);
  const raw = readFileSync(file, 'utf8');
  assert.equal(raw.includes(ROUTING), false);
  assert.equal(raw.includes(ACCOUNT), false);
  assert.equal(raw.includes(TEST_ROUTING), false);
  assert.equal(raw.includes(TEST_ACCOUNT), false);
  assert.equal(raw.includes('Jamie Cole'), true);
});
