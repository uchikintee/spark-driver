import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { companyIssuer } from './labels.mjs';
import { cleanName, cleanPayeeName, cleanSerialKey, cleanTerminalId, decline, LedgerError, parseCents } from './money.mjs';

const SCRYPT_KEYLEN = 32;

function sameString(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function hashPassword(password, scryptN) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN, { N: scryptN, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return { salt: salt.toString('base64url'), hash: hash.toString('base64url') };
}

function verifyPassword(store, password, scryptN) {
  if (typeof password !== 'string' || password.length < 1 || password.length > 200) return false;
  const salt = Buffer.from(store.passwordSalt, 'base64url');
  const expected = Buffer.from(store.passwordHash, 'base64url');
  const actual = scryptSync(password, salt, expected.length, { N: scryptN, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function newId(prefix, bytes) {
  return prefix + randomBytes(bytes).toString('hex');
}

function newSerial() {
  return 'CGMO-' + randomBytes(8).toString('hex').toUpperCase();
}

function assertInvariant(record) {
  const paid = record.paidAt != null;
  const sold = record.soldAt != null;
  const stopped = record.stoppedAt != null;
  if (paid && stopped) throw new Error('invariant: a serial cannot be paid and stopped');
  if (paid && !sold) throw new Error('invariant: a serial cannot be paid before it is sold');
  if (sold && !Number.isSafeInteger(record.amount)) throw new Error('invariant: a sold serial needs a locked amount');
  if (!sold && record.amount != null) throw new Error('invariant: an unsold serial has no amount');
  if (record.payeeName != null && typeof record.payeeName !== 'string') throw new Error('invariant: a payee name must be text');
  if (!sold && record.payeeName != null) throw new Error('invariant: an unsold serial has no payee');
  if (record.openPay && (paid || stopped || !sold)) throw new Error('invariant: open pay only exists on a sold unpaid serial');
  const unpaid = sold && !paid && !stopped;
  if (paid && unpaid) throw new Error('invariant: a serial cannot be paid and unpaid');
}

function view(record) {
  const paid = record.paidAt != null;
  const stopped = record.stoppedAt != null;
  const sold = record.soldAt != null;
  return {
    serial: record.serial,
    amount: record.amount,
    payeeName: record.payeeName ?? null,
    sold,
    unpaid: sold && !paid && !stopped,
    paid,
    stopped,
    storeId: record.storeId,
    terminalId: record.terminalId,
    soldAt: record.soldAt,
    paidAt: record.paidAt,
    paidStoreId: record.paidStoreId,
    paidTerminalId: record.paidTerminalId,
    stoppedAt: record.stoppedAt,
    openPay: record.openPay == null ? null : {
      storeId: record.openPay.storeId,
      terminalId: record.openPay.terminalId,
      amount: record.openPay.amount,
      at: record.openPay.at,
    },
    createdAt: record.createdAt,
  };
}

function blankSerial(serial, createdAt) {
  return {
    serial,
    amount: null,
    payeeName: null,
    soldAt: null,
    storeId: null,
    terminalId: null,
    paidAt: null,
    paidStoreId: null,
    paidTerminalId: null,
    stoppedAt: null,
    openPay: null,
    createdAt,
  };
}

function requireRecordShape(record) {
  if (record == null || typeof record !== 'object') throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
  if (typeof record.serial !== 'string') throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
  assertInvariant(record);
}

/**
 * Camera Godz serial ledger.
 * Serials are created here and nowhere else. A serial becomes paid only when
 * confirmCashOut runs against an open pay on that same serial.
 */
export async function createLedger(options = {}) {
  const { routing, account } = companyIssuer(options.routing, options.account);
  const scryptN = options.scryptN ?? 16384;
  if (!Number.isInteger(scryptN) || scryptN < 1024 || (scryptN & (scryptN - 1)) !== 0) {
    throw new LedgerError(500, 'config', 'Invalid password hash cost');
  }
  const now = options.now ?? (() => new Date().toISOString());
  const file = options.file ?? null;

  const serials = new Map();
  const stores = new Map();
  const sessions = new Map();

  function snapshot() {
    return {
      version: 1,
      stores: [...stores.values()].map((store) => ({
        storeId: store.storeId,
        name: store.name,
        passwordHash: store.passwordHash,
        passwordSalt: store.passwordSalt,
        salesCollected: store.salesCollected,
        cashOutsPaid: store.cashOutsPaid,
        events: store.events,
      })),
      serials: [...serials.values()].map((record) => ({ ...record, openPay: record.openPay ? { ...record.openPay } : null })),
    };
  }

  function usesDatabase() {
    const published = (process.env.CURSOR_APP_ID?.trim() ?? '') !== '';
    const databaseUrl = process.env.DATABASE_URL?.trim() ?? '';
    return published || databaseUrl !== '';
  }

  async function persist() {
    for (const record of serials.values()) assertInvariant(record);
    const payload = snapshot();
    if (usesDatabase()) {
      const { sql } = await import('./db.mjs');
      await sql(
        'insert into ledger_snapshot (id, payload) values (1, $1) on conflict (id) do update set payload = excluded.payload',
        [JSON.stringify(payload)],
      );
      return;
    }
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(payload));
    renameSync(tmp, file);
  }

  async function load() {
    let payload;
    if (usesDatabase()) {
      const { sql } = await import('./db.mjs');
      const rows = await sql('select payload from ledger_snapshot where id = 1');
      if (rows.length === 0) return;
      payload = JSON.parse(rows[0].payload);
    } else {
      if (!file || !existsSync(file)) return;
      payload = JSON.parse(readFileSync(file, 'utf8'));
    }
    if (payload == null || payload.version !== 1 || !Array.isArray(payload.stores) || !Array.isArray(payload.serials)) {
      throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
    }
    for (const store of payload.stores) {
      if (typeof store.storeId !== 'string' || typeof store.passwordHash !== 'string' || store.passwordHash.length < 1 || typeof store.passwordSalt !== 'string' || store.passwordSalt.length < 1) {
        throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
      }
      if (!Number.isSafeInteger(store.salesCollected) || store.salesCollected < 0 || !Number.isSafeInteger(store.cashOutsPaid) || store.cashOutsPaid < 0) {
        throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
      }
      if (stores.has(store.storeId)) throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
      stores.set(store.storeId, {
        storeId: store.storeId,
        name: store.name,
        passwordHash: store.passwordHash,
        passwordSalt: store.passwordSalt,
        salesCollected: store.salesCollected,
        cashOutsPaid: store.cashOutsPaid,
        events: Array.isArray(store.events) ? store.events : [],
      });
    }
    for (const record of payload.serials) {
      if (record.payeeName === undefined) record.payeeName = null;
      requireRecordShape(record);
      if (serials.has(record.serial)) throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
      serials.set(record.serial, record);
    }
  }

  await load();

  function requireStore(storeId) {
    const store = stores.get(storeId);
    if (!store) throw new LedgerError(401, 'unauthorized', 'Store login required');
    return store;
  }

  async function createStore({ name }) {
    const storeName = cleanName(name);
    const storeId = newId('st_', 8);
    const password = randomBytes(18).toString('base64url');
    const { hash, salt } = hashPassword(password, scryptN);
    stores.set(storeId, {
      storeId,
      name: storeName,
      passwordHash: hash,
      passwordSalt: salt,
      salesCollected: 0,
      cashOutsPaid: 0,
      events: [],
    });
    await persist();
    return { storeId, name: storeName, password };
  }

  async function createSerial() {
    let serial = newSerial();
    while (serials.has(serial)) serial = newSerial();
    const record = blankSerial(serial, now());
    assertInvariant(record);
    serials.set(serial, record);
    await persist();
    return view(record);
  }

  function listSerials() {
    return [...serials.values()]
      .sort((a, b) => a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0)
      .map(view);
  }

  function getSerial(serial) {
    const record = serials.get(cleanSerialKey(serial));
    return record ? view(record) : null;
  }

  async function stop(serial) {
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 404, reason: 'not_found' };
    if (record.paidAt) return { ok: false, status: 409, reason: 'already_paid', serial: view(record) };
    record.stoppedAt = record.stoppedAt ?? now();
    record.openPay = null;
    assertInvariant(record);
    await persist();
    return { ok: true, serial: view(record) };
  }

  async function clearStop(serial) {
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 404, reason: 'not_found' };
    if (!record.stoppedAt) return { ok: false, status: 409, reason: 'not_stopped', serial: view(record) };
    record.stoppedAt = null;
    assertInvariant(record);
    await persist();
    return { ok: true, serial: view(record) };
  }

  async function clearOpenPay(serial) {
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 404, reason: 'not_found' };
    if (!record.openPay) return { ok: false, status: 409, reason: 'no_open_pay', serial: view(record) };
    record.openPay = null;
    assertInvariant(record);
    await persist();
    return { ok: true, serial: view(record) };
  }

  function login({ storeId, password, terminalId }) {
    const terminal = cleanTerminalId(terminalId);
    const store = typeof storeId === 'string' ? stores.get(storeId) : null;
    if (!store || !verifyPassword(store, password, scryptN)) {
      return { ok: false };
    }
    const token = randomBytes(32).toString('base64url');
    sessions.set(token, { storeId: store.storeId, terminalId: terminal });
    return { ok: true, token, storeId: store.storeId, terminalId: terminal };
  }

  function session(token) {
    if (typeof token !== 'string' || token.length < 16 || token.length > 256) return null;
    const found = sessions.get(token);
    return found ? { storeId: found.storeId, terminalId: found.terminalId } : null;
  }

  function nextUnsold() {
    let found = null;
    for (const record of serials.values()) {
      if (record.soldAt || record.stoppedAt) continue;
      if (!found || record.createdAt < found.createdAt) found = record;
    }
    return found ? { serial: found.serial } : null;
  }

  async function sell({ storeId, terminalId, serial, amount, payeeName }) {
    const store = requireStore(storeId);
    const terminal = cleanTerminalId(terminalId);
    const cents = parseCents(amount);
    const payee = payeeName == null ? null : cleanPayeeName(payeeName);
    const key = cleanSerialKey(serial);
    const record = serials.get(key);
    if (!record) {
      return { accepted: false, reason: 'not_ours' };
    }
    if (record.stoppedAt) {
      return { accepted: false, reason: 'stopped', serial: view(record) };
    }
    if (record.soldAt) {
      return { accepted: false, reason: 'already_sold', serial: view(record) };
    }
    const at = now();
    record.soldAt = at;
    record.amount = cents;
    record.payeeName = payee;
    record.storeId = store.storeId;
    record.terminalId = terminal;
    store.salesCollected += cents;
    store.events.push({ type: 'sale', serial: record.serial, amount: cents, terminalId: terminal, at });
    assertInvariant(record);
    await persist();
    return { accepted: true, serial: view(record) };
  }

  async function requestCashOut({ storeId, terminalId, routing: scanRouting, account: scanAccount, serial, amount }) {
    const store = requireStore(storeId);
    const terminal = cleanTerminalId(terminalId);
    const routingField = typeof scanRouting === 'string' && scanRouting.length <= 32 ? scanRouting : '';
    const accountField = typeof scanAccount === 'string' && scanAccount.length <= 32 ? scanAccount : '';
    if (!sameString(routingField, routing) || !sameString(accountField, account)) {
      return decline('not_ours');
    }
    const cents = parseCents(amount);
    if (typeof serial !== 'string' || serial.length < 1 || serial.length > 64) return decline('never_sold');
    const record = serials.get(serial);
    if (!record) return decline('never_sold');
    if (record.stoppedAt) return decline('stopped');
    if (!record.soldAt) return decline('never_sold');
    if (record.paidAt) return decline('already_paid');
    if (record.amount !== cents) return decline('amount_mismatch');
    if (record.openPay) return decline('pay_outstanding');
    const at = now();
    record.openPay = { storeId: store.storeId, terminalId: terminal, amount: cents, at };
    assertInvariant(record);
    await persist();
    return { decision: 'pay', serial: record.serial, amount: record.amount };
  }

  async function confirmCashOut({ storeId, terminalId, serial, amount }) {
    const store = requireStore(storeId);
    const terminal = cleanTerminalId(terminalId);
    const cents = parseCents(amount);
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 409, ...decline('never_sold'), confirmed: false };
    if (record.paidAt) return { ok: false, status: 409, ...decline('already_paid'), confirmed: false };
    if (record.stoppedAt) return { ok: false, status: 409, ...decline('stopped'), confirmed: false };
    if (!record.soldAt) return { ok: false, status: 409, ...decline('never_sold'), confirmed: false };
    if (!record.openPay || record.openPay.storeId !== store.storeId || record.openPay.terminalId !== terminal) {
      return { ok: false, status: 409, confirmed: false, reason: 'no_open_pay', message: 'No open pay' };
    }
    if (record.openPay.amount !== cents || record.amount !== cents) {
      return { ok: false, status: 409, ...decline('amount_mismatch'), confirmed: false };
    }
    const at = now();
    record.paidAt = at;
    record.paidStoreId = store.storeId;
    record.paidTerminalId = terminal;
    record.openPay = null;
    store.cashOutsPaid += cents;
    store.events.push({ type: 'cash_out', serial: record.serial, amount: cents, terminalId: terminal, at });
    assertInvariant(record);
    await persist();
    return { ok: true, confirmed: true, serial: view(record) };
  }

  function storeAccount(storeId) {
    const store = requireStore(storeId);
    return {
      storeId: store.storeId,
      name: store.name,
      salesCollected: store.salesCollected,
      cashOutsPaid: store.cashOutsPaid,
      events: store.events.map((event) => ({ ...event })),
    };
  }

  return {
    company: { createStore, createSerial, listSerials, getSerial, stop, clearStop, clearOpenPay },
    login,
    session,
    nextUnsold,
    sell,
    requestCashOut,
    confirmCashOut,
    account: storeAccount,
    issuer() {
      return { routing, account };
    },
  };
}
