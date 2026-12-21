var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// lib/db.mjs
var db_exports = {};
__export(db_exports, {
  sql: () => sql
});
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
async function sql(text, params = []) {
  if (databaseUrl !== "") {
    cache.ledgerPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await cache.ledgerPool.query(text, params)).rows;
  }
  const building = process.env.npm_lifecycle_event === "build";
  if (published && !building) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  cache.ledgerLocal ??= startLocal().catch((error) => {
    cache.ledgerLocal = void 0;
    throw error;
  });
  return (await (await cache.ledgerLocal).query(text, params)).rows;
}
async function startLocal() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(process.env.NODE_ENV === "production" ? void 0 : ".pglite");
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set((await db.query("select name from schema_migrations")).rows.map((row) => row.name));
    const files = (await readdir("migrations").catch(() => [])).filter((name) => name.endsWith(".sql")).sort();
    for (const file2 of files.filter((name) => !done.has(name))) {
      const migration = await readFile(`migrations/${file2}`, "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file2]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => void 0);
    throw error;
  }
}
var databaseUrl, published, cache;
var init_db = __esm({
  "lib/db.mjs"() {
    databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
    published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
    cache = globalThis;
  }
});

// lib/migrate.mjs
var migrate_exports = {};
__export(migrate_exports, {
  migrate: () => migrate
});
import { readdir as readdir2, readFile as readFile2 } from "node:fs/promises";
import pg2 from "pg";
async function migrate() {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  const names = (await readdir2("migrations").catch(() => [])).filter((name) => name.endsWith(".sql")).sort();
  const files = names.length > 0 ? await Promise.all(names.map(async (name) => ({ name, sql: await readFile2(`migrations/${name}`, "utf8") }))) : embedded;
  if (url === "" || files.length === 0) return;
  const client = new pg2.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url });
  await client.connect();
  try {
    await client.query("set lock_timeout = '60s'");
    await client.query("select pg_advisory_lock(7272741)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())"
    );
    const done = new Set((await client.query("select name from schema_migrations")).rows.map((row) => row.name));
    for (const file2 of files.filter((item) => !done.has(item.name))) {
      await client.query("begin");
      try {
        await client.query(file2.sql);
        await client.query("insert into schema_migrations (name) values ($1)", [file2.name]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.end();
  }
}
var embedded;
var init_migrate = __esm({
  "lib/migrate.mjs"() {
    embedded = [{
      name: "001_ledger_snapshot.sql",
      sql: `create table ledger_snapshot (
  id integer primary key,
  payload text not null,
  constraint ledger_snapshot_one check (id = 1)
);
`
    }];
  }
});

// boot.mjs
import { fileURLToPath as fileURLToPath2, pathToFileURL } from "node:url";
import { randomBytes as randomBytes2 } from "node:crypto";

// lib/ledger.mjs
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// lib/money.mjs
var MAX_CENTS = 99999999;
var DECLINE_MESSAGE = Object.freeze({
  never_sold: "Never sold",
  already_paid: "Already paid",
  amount_mismatch: "Amount mismatch",
  stopped: "Stopped",
  not_ours: "Not our item",
  pay_outstanding: "Pay already in progress"
});
var LedgerError = class extends Error {
  constructor(status, reason, message = reason) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
};
function parseCents(value) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > MAX_CENTS) {
    throw new LedgerError(400, "invalid_amount", "Amount must be a positive integer number of cents");
  }
  return value;
}
function decline(reason) {
  const message = DECLINE_MESSAGE[reason];
  if (!message) {
    throw new Error(`Unknown decline reason: ${reason}`);
  }
  return { decision: "decline", reason, message };
}
function cleanPayeeName(name) {
  if (typeof name !== "string") {
    throw new LedgerError(400, "invalid_payee", "Payee name is required");
  }
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80 || /[\u0000-\u001f]/.test(trimmed)) {
    throw new LedgerError(400, "invalid_payee", "Payee name is required");
  }
  return trimmed;
}
function cleanName(name) {
  if (typeof name !== "string") {
    throw new LedgerError(400, "invalid_name", "Store name is required");
  }
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80 || /[\u0000-\u001f]/.test(trimmed)) {
    throw new LedgerError(400, "invalid_name", "Store name is required");
  }
  return trimmed;
}
function cleanTerminalId(terminalId) {
  if (typeof terminalId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(terminalId)) {
    throw new LedgerError(400, "invalid_terminal", "Terminal id is required");
  }
  return terminalId;
}
function cleanSerialKey(serial) {
  if (typeof serial !== "string" || serial.length < 1 || serial.length > 64) {
    throw new LedgerError(400, "invalid_serial", "Serial is required");
  }
  return serial;
}
var OUR_SERIAL = /^CGMO-[0-9A-F]{16}$/;
function isOurSerialFormat(serial) {
  return typeof serial === "string" && OUR_SERIAL.test(serial);
}

// lib/labels.mjs
var ISSUER_TEXT = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/;
function companyIssuer(routing2, account2) {
  if (typeof routing2 !== "string" || !ISSUER_TEXT.test(routing2) || typeof account2 !== "string" || !ISSUER_TEXT.test(account2)) {
    throw new LedgerError(500, "config", "LEDGER_ROUTING and LEDGER_ACCOUNT must be this company's own identifiers");
  }
  return { routing: routing2, account: account2 };
}
var BLOCKED_KEYS = /* @__PURE__ */ new Set(["routing", "account", "routingnumber", "accountnumber", "aba", "rtn"]);
function assertNoAccountFields(source) {
  const entries = source instanceof URL ? [...source.searchParams.entries()] : Object.entries(source ?? {});
  for (const [key, value] of entries) {
    const blockedKey = BLOCKED_KEYS.has(String(key).toLowerCase());
    const digitString = typeof value === "string" && /^\d{8,17}$/.test(value);
    if (blockedKey || digitString) {
      throw new LedgerError(400, "test_identifiers_only", "This route does not accept a routing or account number");
    }
  }
}

// lib/ledger.mjs
var SCRYPT_KEYLEN = 32;
function sameString(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
function hashPassword(password, scryptN) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN, { N: scryptN, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return { salt: salt.toString("base64url"), hash: hash.toString("base64url") };
}
function verifyPassword(store, password, scryptN) {
  if (typeof password !== "string" || password.length < 1 || password.length > 200) return false;
  const salt = Buffer.from(store.passwordSalt, "base64url");
  const expected = Buffer.from(store.passwordHash, "base64url");
  const actual = scryptSync(password, salt, expected.length, { N: scryptN, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
function newId(prefix, bytes) {
  return prefix + randomBytes(bytes).toString("hex");
}
function newSerial() {
  return "CGMO-" + randomBytes(8).toString("hex").toUpperCase();
}
function assertInvariant(record) {
  const paid = record.paidAt != null;
  const sold = record.soldAt != null;
  const stopped = record.stoppedAt != null;
  if (paid && stopped) throw new Error("invariant: a serial cannot be paid and stopped");
  if (paid && !sold) throw new Error("invariant: a serial cannot be paid before it is sold");
  if (sold && !Number.isSafeInteger(record.amount)) throw new Error("invariant: a sold serial needs a locked amount");
  if (!sold && record.amount != null) throw new Error("invariant: an unsold serial has no amount");
  if (record.payeeName != null && typeof record.payeeName !== "string") throw new Error("invariant: a payee name must be text");
  if (!sold && record.payeeName != null) throw new Error("invariant: an unsold serial has no payee");
  if (record.openPay && (paid || stopped || !sold)) throw new Error("invariant: open pay only exists on a sold unpaid serial");
  const unpaid = sold && !paid && !stopped;
  if (paid && unpaid) throw new Error("invariant: a serial cannot be paid and unpaid");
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
      at: record.openPay.at
    },
    createdAt: record.createdAt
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
    createdAt
  };
}
function requireRecordShape(record) {
  if (record == null || typeof record !== "object") throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
  if (typeof record.serial !== "string") throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
  assertInvariant(record);
}
async function createLedger(options = {}) {
  const { routing: routing2, account: account2 } = companyIssuer(options.routing, options.account);
  const scryptN = options.scryptN ?? 16384;
  if (!Number.isInteger(scryptN) || scryptN < 1024 || (scryptN & scryptN - 1) !== 0) {
    throw new LedgerError(500, "config", "Invalid password hash cost");
  }
  const now = options.now ?? (() => (/* @__PURE__ */ new Date()).toISOString());
  const file2 = options.file ?? null;
  const serials = /* @__PURE__ */ new Map();
  const stores = /* @__PURE__ */ new Map();
  const sessions = /* @__PURE__ */ new Map();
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
        events: store.events
      })),
      serials: [...serials.values()].map((record) => ({ ...record, openPay: record.openPay ? { ...record.openPay } : null }))
    };
  }
  function usesDatabase() {
    const published2 = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
    const databaseUrl2 = process.env.DATABASE_URL?.trim() ?? "";
    return published2 || databaseUrl2 !== "";
  }
  async function persist() {
    for (const record of serials.values()) assertInvariant(record);
    const payload = snapshot();
    if (usesDatabase()) {
      const { sql: sql2 } = await Promise.resolve().then(() => (init_db(), db_exports));
      await sql2(
        "insert into ledger_snapshot (id, payload) values (1, $1) on conflict (id) do update set payload = excluded.payload",
        [JSON.stringify(payload)]
      );
      return;
    }
    if (!file2) return;
    mkdirSync(dirname(file2), { recursive: true });
    const tmp = `${file2}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(payload));
    renameSync(tmp, file2);
  }
  async function load() {
    let payload;
    if (usesDatabase()) {
      const { sql: sql2 } = await Promise.resolve().then(() => (init_db(), db_exports));
      const rows = await sql2("select payload from ledger_snapshot where id = 1");
      if (rows.length === 0) return;
      payload = JSON.parse(rows[0].payload);
    } else {
      if (!file2 || !existsSync(file2)) return;
      payload = JSON.parse(readFileSync(file2, "utf8"));
    }
    if (payload == null || payload.version !== 1 || !Array.isArray(payload.stores) || !Array.isArray(payload.serials)) {
      throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
    }
    for (const store of payload.stores) {
      if (typeof store.storeId !== "string" || typeof store.passwordHash !== "string" || store.passwordHash.length < 1 || typeof store.passwordSalt !== "string" || store.passwordSalt.length < 1) {
        throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
      }
      if (!Number.isSafeInteger(store.salesCollected) || store.salesCollected < 0 || !Number.isSafeInteger(store.cashOutsPaid) || store.cashOutsPaid < 0) {
        throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
      }
      if (stores.has(store.storeId)) throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
      stores.set(store.storeId, {
        storeId: store.storeId,
        name: store.name,
        passwordHash: store.passwordHash,
        passwordSalt: store.passwordSalt,
        salesCollected: store.salesCollected,
        cashOutsPaid: store.cashOutsPaid,
        events: Array.isArray(store.events) ? store.events : []
      });
    }
    for (const record of payload.serials) {
      if (record.payeeName === void 0) record.payeeName = null;
      requireRecordShape(record);
      if (serials.has(record.serial)) throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
      serials.set(record.serial, record);
    }
  }
  await load();
  function requireStore2(storeId) {
    const store = stores.get(storeId);
    if (!store) throw new LedgerError(401, "unauthorized", "Store login required");
    return store;
  }
  async function createStore({ name }) {
    const storeName = cleanName(name);
    const storeId = newId("st_", 8);
    const password = randomBytes(18).toString("base64url");
    const { hash, salt } = hashPassword(password, scryptN);
    stores.set(storeId, {
      storeId,
      name: storeName,
      passwordHash: hash,
      passwordSalt: salt,
      salesCollected: 0,
      cashOutsPaid: 0,
      events: []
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
    return [...serials.values()].sort((a, b) => a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0).map(view);
  }
  function getSerial(serial) {
    const record = serials.get(cleanSerialKey(serial));
    return record ? view(record) : null;
  }
  async function stop(serial) {
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 404, reason: "not_found" };
    if (record.paidAt) return { ok: false, status: 409, reason: "already_paid", serial: view(record) };
    record.stoppedAt = record.stoppedAt ?? now();
    record.openPay = null;
    assertInvariant(record);
    await persist();
    return { ok: true, serial: view(record) };
  }
  async function clearStop(serial) {
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 404, reason: "not_found" };
    if (!record.stoppedAt) return { ok: false, status: 409, reason: "not_stopped", serial: view(record) };
    record.stoppedAt = null;
    assertInvariant(record);
    await persist();
    return { ok: true, serial: view(record) };
  }
  async function clearOpenPay(serial) {
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 404, reason: "not_found" };
    if (!record.openPay) return { ok: false, status: 409, reason: "no_open_pay", serial: view(record) };
    record.openPay = null;
    assertInvariant(record);
    await persist();
    return { ok: true, serial: view(record) };
  }
  function login({ storeId, password, terminalId }) {
    const terminal = cleanTerminalId(terminalId);
    const store = typeof storeId === "string" ? stores.get(storeId) : null;
    if (!store || !verifyPassword(store, password, scryptN)) {
      return { ok: false };
    }
    const token = randomBytes(32).toString("base64url");
    sessions.set(token, { storeId: store.storeId, terminalId: terminal });
    return { ok: true, token, storeId: store.storeId, terminalId: terminal };
  }
  function session(token) {
    if (typeof token !== "string" || token.length < 16 || token.length > 256) return null;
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
    const store = requireStore2(storeId);
    const terminal = cleanTerminalId(terminalId);
    const cents = parseCents(amount);
    const payee = payeeName == null ? null : cleanPayeeName(payeeName);
    const key = cleanSerialKey(serial);
    const record = serials.get(key);
    if (!record) {
      return { accepted: false, reason: "not_ours" };
    }
    if (record.stoppedAt) {
      return { accepted: false, reason: "stopped", serial: view(record) };
    }
    if (record.soldAt) {
      return { accepted: false, reason: "already_sold", serial: view(record) };
    }
    const at = now();
    record.soldAt = at;
    record.amount = cents;
    record.payeeName = payee;
    record.storeId = store.storeId;
    record.terminalId = terminal;
    store.salesCollected += cents;
    store.events.push({ type: "sale", serial: record.serial, amount: cents, terminalId: terminal, at });
    assertInvariant(record);
    await persist();
    return { accepted: true, serial: view(record) };
  }
  async function requestCashOut({ storeId, terminalId, routing: scanRouting, account: scanAccount, serial, amount }) {
    const store = requireStore2(storeId);
    const terminal = cleanTerminalId(terminalId);
    const routingField = typeof scanRouting === "string" && scanRouting.length <= 32 ? scanRouting : "";
    const accountField = typeof scanAccount === "string" && scanAccount.length <= 32 ? scanAccount : "";
    if (!sameString(routingField, routing2) || !sameString(accountField, account2)) {
      return decline("not_ours");
    }
    const cents = parseCents(amount);
    if (typeof serial !== "string" || serial.length < 1 || serial.length > 64) return decline("never_sold");
    const record = serials.get(serial);
    if (!record) return decline("never_sold");
    if (record.stoppedAt) return decline("stopped");
    if (!record.soldAt) return decline("never_sold");
    if (record.paidAt) return decline("already_paid");
    if (record.amount !== cents) return decline("amount_mismatch");
    if (record.openPay) return decline("pay_outstanding");
    const at = now();
    record.openPay = { storeId: store.storeId, terminalId: terminal, amount: cents, at };
    assertInvariant(record);
    await persist();
    return { decision: "pay", serial: record.serial, amount: record.amount };
  }
  async function confirmCashOut({ storeId, terminalId, serial, amount }) {
    const store = requireStore2(storeId);
    const terminal = cleanTerminalId(terminalId);
    const cents = parseCents(amount);
    const record = serials.get(cleanSerialKey(serial));
    if (!record) return { ok: false, status: 409, ...decline("never_sold"), confirmed: false };
    if (record.paidAt) return { ok: false, status: 409, ...decline("already_paid"), confirmed: false };
    if (record.stoppedAt) return { ok: false, status: 409, ...decline("stopped"), confirmed: false };
    if (!record.soldAt) return { ok: false, status: 409, ...decline("never_sold"), confirmed: false };
    if (!record.openPay || record.openPay.storeId !== store.storeId || record.openPay.terminalId !== terminal) {
      return { ok: false, status: 409, confirmed: false, reason: "no_open_pay", message: "No open pay" };
    }
    if (record.openPay.amount !== cents || record.amount !== cents) {
      return { ok: false, status: 409, ...decline("amount_mismatch"), confirmed: false };
    }
    const at = now();
    record.paidAt = at;
    record.paidStoreId = store.storeId;
    record.paidTerminalId = terminal;
    record.openPay = null;
    store.cashOutsPaid += cents;
    store.events.push({ type: "cash_out", serial: record.serial, amount: cents, terminalId: terminal, at });
    assertInvariant(record);
    await persist();
    return { ok: true, confirmed: true, serial: view(record) };
  }
  function storeAccount(storeId) {
    const store = requireStore2(storeId);
    return {
      storeId: store.storeId,
      name: store.name,
      salesCollected: store.salesCollected,
      cashOutsPaid: store.cashOutsPaid,
      events: store.events.map((event) => ({ ...event }))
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
      return { routing: routing2, account: account2 };
    }
  };
}

// lib/server.mjs
import { readFileSync as readFileSync2 } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer as createHttpServer } from "node:http";
import { timingSafeEqual as timingSafeEqual2 } from "node:crypto";

// lib/positive-pay.mjs
function cell(value) {
  const text = String(value);
  if (/[",\r\n]/.test(text)) throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
  return text;
}
function isOpenItem(record) {
  return record != null && record.sold === true && record.unpaid === true && record.paid === false && record.stopped === false;
}
function positivePayCsv(serials, issuer) {
  if (arguments.length !== 2 || !Array.isArray(serials)) {
    throw new LedgerError(400, "test_identifiers_only", "This route does not accept a routing or account number");
  }
  const who = companyIssuer(issuer?.routing, issuer?.account);
  const open = [];
  for (const record of serials) {
    if (!isOpenItem(record)) continue;
    if (!isOurSerialFormat(record.serial) || !Number.isSafeInteger(record.amount) || record.amount < 1 || typeof record.soldAt !== "string") {
      throw new LedgerError(500, "corrupt_ledger", "Ledger file is invalid");
    }
    open.push(record);
  }
  open.sort((left, right) => {
    if (left.soldAt < right.soldAt) return -1;
    if (left.soldAt > right.soldAt) return 1;
    if (left.serial < right.serial) return -1;
    if (left.serial > right.serial) return 1;
    return 0;
  });
  const lines = ["routing,account,serial,amount_cents,sold_date"];
  for (const record of open) {
    lines.push([
      who.routing,
      who.account,
      record.serial,
      String(record.amount),
      record.soldAt
    ].map(cell).join(","));
  }
  return `${lines.join("\n")}
`;
}

// lib/gray-png.mjs
import { crc32, deflateSync, inflateSync } from "node:zlib";
var SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
var MAX_PIXELS = 2e6;
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0);
  return Buffer.concat([length, typeBuf, data, crc]);
}
function encodeGrayPng({ width, height, pixels }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error("Test barcode image is invalid");
  }
  if (width * height > MAX_PIXELS || pixels.length !== width * height) {
    throw new Error("Test barcode image is invalid");
  }
  const stride = width + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    pixels.copy(raw, y * stride + 1, y * width, (y + 1) * width);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}
function decodeGrayPng(png) {
  if (!Buffer.isBuffer(png) || png.length < 8 || !png.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error("Test barcode image is invalid");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let sawHeader = false;
  const idat = [];
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > png.length) throw new Error("Test barcode image is invalid");
    const data = png.subarray(start, end);
    offset = end + 4;
    if (type === "IHDR") {
      if (data.length < 13) throw new Error("Test barcode image is invalid");
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 0 || data[10] !== 0 || data[11] !== 0 || data[12] !== 0) {
        throw new Error("Test barcode image is invalid");
      }
      sawHeader = true;
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }
  if (!sawHeader || idat.length === 0 || width < 1 || height < 1 || width * height > MAX_PIXELS) {
    throw new Error("Test barcode image is invalid");
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width + 1;
  if (raw.length !== stride * height) throw new Error("Test barcode image is invalid");
  const pixels = Buffer.alloc(width * height);
  for (let y = 0; y < height; y += 1) {
    if (raw[y * stride] !== 0) throw new Error("Test barcode image is invalid");
    raw.copy(pixels, y * width, y * stride + 1, (y + 1) * stride);
  }
  return { width, height, pixels };
}

// lib/code128.mjs
var MODULE_PX = 2;
var QUIET_MODULES = 10;
var BAR_HEIGHT = 200;
var START_B = 104;
var STOP = 106;
var WIDTHS = [
  "212222",
  "222122",
  "222221",
  "121223",
  "121322",
  "131222",
  "122213",
  "122312",
  "132212",
  "221213",
  "221312",
  "231212",
  "112232",
  "122132",
  "122231",
  "113222",
  "123122",
  "123221",
  "223211",
  "221132",
  "221231",
  "213212",
  "223112",
  "312131",
  "311222",
  "321122",
  "321221",
  "312212",
  "322112",
  "322211",
  "212123",
  "212321",
  "232121",
  "111323",
  "131123",
  "131321",
  "112313",
  "132113",
  "132311",
  "211313",
  "231113",
  "231311",
  "112133",
  "112331",
  "132131",
  "113123",
  "113321",
  "133121",
  "313121",
  "211331",
  "231131",
  "213113",
  "213311",
  "213131",
  "311123",
  "311321",
  "331121",
  "312113",
  "312311",
  "332111",
  "314111",
  "221411",
  "431111",
  "111224",
  "111422",
  "121124",
  "121421",
  "141122",
  "141221",
  "112214",
  "112412",
  "122114",
  "122411",
  "142112",
  "142211",
  "241211",
  "221114",
  "413111",
  "241112",
  "134111",
  "111242",
  "121142",
  "121241",
  "114212",
  "124112",
  "124211",
  "411212",
  "421112",
  "421211",
  "212141",
  "214121",
  "412121",
  "111143",
  "111341",
  "131141",
  "114113",
  "114311",
  "411113",
  "411311",
  "113141",
  "114131",
  "311141",
  "411131",
  "211412",
  "211214",
  "211232",
  "233111"
];
function patternBits(value) {
  const widths = WIDTHS[value];
  let bits = "";
  for (let i = 0; i < widths.length; i += 1) {
    bits += (i % 2 === 0 ? "1" : "0").repeat(Number(widths[i]));
  }
  return bits;
}
var BY_BITS = /* @__PURE__ */ new Map();
for (let value = 0; value < WIDTHS.length; value += 1) {
  const widths = WIDTHS[value];
  if (!/^[1-4]{6}$/.test(widths)) throw new Error("code128 table");
  let modules = 0;
  for (const digit of widths) modules += Number(digit);
  if (modules !== 11) throw new Error("code128 table");
  BY_BITS.set(patternBits(value), value);
}
if (WIDTHS.length !== 107 || BY_BITS.size !== 107) throw new Error("code128 table");
function code128Checksum(start, dataValues) {
  let sum = start;
  for (let i = 0; i < dataValues.length; i += 1) sum += dataValues[i] * (i + 1);
  return sum % 103;
}
function code128Bits(text) {
  if (typeof text !== "string" || text.length < 1 || text.length > 160) {
    throw new Error("Test barcode payload is invalid");
  }
  const dataValues = [];
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code < 32 || code > 126) throw new Error("Test barcode payload is invalid");
    dataValues.push(code - 32);
  }
  const values = [START_B, ...dataValues, code128Checksum(START_B, dataValues), STOP];
  let bits = "";
  for (const value of values) {
    bits += value === STOP ? `${patternBits(STOP)}11` : patternBits(value);
  }
  return bits;
}
function bitsToPixels(bits) {
  const quietPx = QUIET_MODULES * MODULE_PX;
  const width = quietPx * 2 + bits.length * MODULE_PX;
  const pixels = Buffer.alloc(width * BAR_HEIGHT, 255);
  const row = Buffer.alloc(width, 255);
  for (let i = 0; i < bits.length; i += 1) {
    if (bits[i] !== "1") continue;
    row.fill(0, quietPx + i * MODULE_PX, quietPx + (i + 1) * MODULE_PX);
  }
  for (let y = 0; y < BAR_HEIGHT; y += 1) row.copy(pixels, y * width);
  return { width, height: BAR_HEIGHT, pixels };
}
function rowRuns(row) {
  const runs = [];
  let bit = row[0] < 128 ? 1 : 0;
  let length = 0;
  for (const pixel of row) {
    const next = pixel < 128 ? 1 : 0;
    if (next === bit) {
      length += 1;
    } else {
      runs.push({ bit, length });
      bit = next;
      length = 1;
    }
  }
  if (length > 0) runs.push({ bit, length });
  return runs;
}
function bitsFromWidths(widths) {
  let bits = "";
  for (let i = 0; i < widths.length; i += 1) {
    bits += (i % 2 === 0 ? "1" : "0").repeat(widths[i]);
  }
  return bits;
}
function valuesFromRuns(runs) {
  let index = runs.length > 0 && runs[0].bit === 0 ? 1 : 0;
  const values = [];
  while (index < runs.length) {
    if (runs[index].bit !== 1) break;
    if (index + 6 > runs.length) throw new Error("Test barcode did not read back");
    const six = runs.slice(index, index + 6);
    const total = six.reduce((sum, run) => sum + run.length, 0);
    const unit = total / 11;
    const widths = six.map((run) => Math.round(run.length / unit));
    if (widths.reduce((sum, width) => sum + width, 0) !== 11) {
      throw new Error("Test barcode did not read back");
    }
    const value = BY_BITS.get(bitsFromWidths(widths));
    if (value == null) throw new Error("Test barcode did not read back");
    values.push(value);
    index += 6;
    if (value === STOP) {
      const bar = runs[index];
      if (!bar || bar.bit !== 1 || Math.round(bar.length / unit) !== 2) {
        throw new Error("Test barcode did not read back");
      }
      break;
    }
  }
  return values;
}
function decodeCode128Text(pixels, width, height) {
  if (height < 3 || width < 11) throw new Error("Test barcode did not read back");
  const mid = Math.floor(height / 2);
  const row = pixels.subarray(mid * width, (mid + 1) * width);
  const above = pixels.subarray((mid - 1) * width, mid * width);
  if (!row.equals(above)) throw new Error("Test barcode did not read back");
  const values = valuesFromRuns(rowRuns(row));
  if (values.length < 3 || values[0] !== START_B || values[values.length - 1] !== STOP) {
    throw new Error("Test barcode did not read back");
  }
  const data = values.slice(1, -2);
  const checksum = values[values.length - 2];
  if (code128Checksum(START_B, data) !== checksum) throw new Error("Test barcode did not read back");
  let text = "";
  for (const value of data) {
    if (value > 94) throw new Error("Test barcode did not read back");
    text += String.fromCharCode(value + 32);
  }
  return text;
}
function encodeCode128Png(text) {
  return encodeGrayPng(bitsToPixels(code128Bits(text)));
}
function decodeCode128Png(png) {
  const image = decodeGrayPng(png);
  return decodeCode128Text(image.pixels, image.width, image.height);
}

// lib/sale-barcode.mjs
var STORE_ID = /^st_[0-9a-f]{16}$/;
function payloadFor(serial, amount, storeId, issuer) {
  return ["CG1", serial, String(amount), storeId, issuer.routing, issuer.account].join("|");
}
function parseTestPayload(payload, issuer) {
  const who = companyIssuer(issuer?.routing, issuer?.account);
  if (typeof payload !== "string") {
    throw new LedgerError(400, "invalid_barcode", "Test barcode payload is invalid");
  }
  const parts = payload.split("|");
  if (parts.length !== 6 || parts[0] !== "CG1") {
    throw new LedgerError(400, "invalid_barcode", "Test barcode payload is invalid");
  }
  const serial = parts[1];
  const amountText = parts[2];
  const storeId = parts[3];
  const routing2 = parts[4];
  const account2 = parts[5];
  if (routing2 !== who.routing || account2 !== who.account) {
    throw new LedgerError(400, "test_identifiers_only", "The barcode routing and account must match this company");
  }
  if (!isOurSerialFormat(serial) || !STORE_ID.test(storeId) || !/^[1-9][0-9]{0,7}$/.test(amountText)) {
    throw new LedgerError(400, "invalid_barcode", "Test barcode payload is invalid");
  }
  const amount = Number(amountText);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_CENTS) {
    throw new LedgerError(400, "invalid_barcode", "Test barcode payload is invalid");
  }
  return { serial, amount, storeId, routing: routing2, account: account2 };
}
function createTestBarcode(input, issuer) {
  if (input == null || typeof input !== "object" || Array.isArray(input)) {
    throw new LedgerError(400, "invalid_barcode", "Test barcode payload is invalid");
  }
  assertNoAccountFields(input);
  for (const key of Object.keys(input)) {
    if (key !== "serial" && key !== "amount" && key !== "storeId") {
      throw new LedgerError(400, "test_identifiers_only", "This route does not accept a routing or account number");
    }
  }
  if (!isOurSerialFormat(input.serial)) {
    throw new LedgerError(400, "invalid_serial", "Serial is required");
  }
  if (typeof input.storeId !== "string" || !STORE_ID.test(input.storeId)) {
    throw new LedgerError(400, "invalid_store", "Store id is required");
  }
  const amount = parseCents(input.amount);
  const who = companyIssuer(issuer?.routing, issuer?.account);
  const payload = payloadFor(input.serial, amount, input.storeId, who);
  const png = encodeCode128Png(payload);
  let read;
  try {
    read = decodeCode128Png(png);
  } catch {
    throw new LedgerError(500, "barcode_mismatch", "Test barcode did not read back");
  }
  if (read !== payload) throw new LedgerError(500, "barcode_mismatch", "Test barcode did not read back");
  const fields = parseTestPayload(read, who);
  if (fields.serial !== input.serial || fields.amount !== amount || fields.storeId !== input.storeId) {
    throw new LedgerError(500, "barcode_mismatch", "Test barcode did not read back");
  }
  return { png, payload, fields };
}
function decideTestBarcode(view2, fields, issuer) {
  const who = companyIssuer(issuer?.routing, issuer?.account);
  if (fields == null || fields.routing !== who.routing || fields.account !== who.account || !isOurSerialFormat(fields.serial)) {
    return decline("not_ours");
  }
  if (!view2 || view2.serial !== fields.serial) return decline("never_sold");
  if (view2.stopped) return decline("stopped");
  if (!view2.sold) return decline("never_sold");
  if (view2.paid) return decline("already_paid");
  if (view2.amount !== fields.amount) return decline("amount_mismatch");
  return { decision: "pay", serial: view2.serial, amount: view2.amount };
}
function evaluateTestBarcode(getSerial, input, issuer) {
  const written = createTestBarcode(input, issuer);
  return {
    result: decideTestBarcode(getSerial(written.fields.serial), written.fields, issuer),
    fields: written.fields,
    png: written.png
  };
}

// lib/server.mjs
var PAGE_PATH = fileURLToPath(new URL("../public/index.html", import.meta.url));
var CASH_PAGE_PATH = fileURLToPath(new URL("../public/cash-out.html", import.meta.url));
var SALE_MESSAGE = Object.freeze({
  not_ours: "Not our serial",
  stopped: "Stopped",
  already_sold: "Already sold"
});
function sameSecret(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual2(a, b);
}
function send(res, status, body) {
  const payload = JSON.stringify(body);
  writeBody(res, status, "application/json; charset=utf-8", Buffer.from(payload));
}
function sendText(res, status, contentType, text, extraHeaders) {
  writeBody(res, status, contentType, Buffer.from(text), extraHeaders);
}
function writeBody(res, status, contentType, payload, extraHeaders = {}) {
  res.writeHead(status, {
    "content-type": contentType,
    "cache-control": "no-store",
    "content-length": payload.length,
    ...extraHeaders
  });
  res.end(payload);
}
function escapeAttr(value) {
  return String(value).replace(/[&"<>]/g, (character) => ({
    "&": "&amp;",
    '"': "&quot;",
    "<": "&lt;",
    ">": "&gt;"
  })[character]);
}
function sendPage(res, sampleLogin, pageHtml2, fallbackPath = PAGE_PATH) {
  let html = typeof pageHtml2 === "string" ? pageHtml2 : readFileSync2(fallbackPath, "utf8");
  if (sampleLogin) {
    html = html.replace('id="store-id"', `id="store-id" value="${escapeAttr(sampleLogin.storeId)}"`);
    html = html.replace('id="terminal-id" name="terminalId" value="term-1"', `id="terminal-id" name="terminalId" value="${escapeAttr(sampleLogin.terminalId)}"`);
  }
  writeBody(res, 200, "text/html; charset=utf-8", Buffer.from(html));
}
function clientAddress(req) {
  const forwarded = req.socket?.remoteAddress;
  return typeof forwarded === "string" && forwarded.length > 0 ? forwarded : "unknown";
}
function bearer(req) {
  const header = req.headers.authorization;
  if (typeof header !== "string") return null;
  const match2 = /^Bearer (\S+)$/.exec(header);
  if (!match2 || match2[1].length > 256) return null;
  return match2[1];
}
async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk2 of req) {
    size += chunk2.length;
    if (size > 16 * 1024) throw new LedgerError(413, "body_too_large", "Request body is too large");
    chunks.push(chunk2);
  }
  if (size === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
      throw new LedgerError(400, "invalid_json", "JSON object required");
    }
    return value;
  } catch (error) {
    if (error instanceof LedgerError) throw error;
    throw new LedgerError(400, "invalid_json", "JSON object required");
  }
}
function match(method, path) {
  if (method === "GET" && (path === "/" || path === "/sale")) return { name: "page" };
  if (method === "GET" && path === "/cash-out") return { name: "cashOutPage" };
  if (method === "GET" && path === "/v1/health") return { name: "health" };
  if (method === "POST" && path === "/v1/stores") return { name: "createStore" };
  if (method === "POST" && path === "/v1/serials") return { name: "createSerial" };
  if (method === "GET" && path === "/v1/serials") return { name: "listSerials" };
  if (method === "GET" && path === "/v1/unsold-serial") return { name: "unsoldSerial" };
  if (method === "POST" && path === "/v1/sessions") return { name: "login" };
  if (method === "POST" && path === "/v1/sales") return { name: "sale" };
  if (method === "POST" && path === "/v1/cash-outs") return { name: "cashOut" };
  if (method === "POST" && path === "/v1/test-barcodes") return { name: "testBarcode" };
  if (method === "GET" && path === "/v1/positive-pay") return { name: "positivePay" };
  if (method === "GET" && path === "/v1/account") return { name: "account" };
  let found = /^\/v1\/serials\/(CGMO-[0-9A-F]{16})\/stop$/.exec(path);
  if (found && method === "POST") return { name: "stop", serial: found[1] };
  if (found && method === "DELETE") return { name: "clearStop", serial: found[1] };
  found = /^\/v1\/serials\/(CGMO-[0-9A-F]{16})\/clear-open-pay$/.exec(path);
  if (found && method === "POST") return { name: "clearOpenPay", serial: found[1] };
  found = /^\/v1\/serials\/(CGMO-[0-9A-F]{16})$/.exec(path);
  if (found && method === "GET") return { name: "getSerial", serial: found[1] };
  found = /^\/v1\/cash-outs\/(CGMO-[0-9A-F]{16})\/confirm$/.exec(path);
  if (found && method === "POST") return { name: "confirm", serial: found[1] };
  return null;
}
function requireCompany(auth) {
  if (!auth) throw new LedgerError(401, "unauthorized", "Company login required");
  if (auth.role !== "company") throw new LedgerError(403, "company_only", "Company only");
}
function requireStore(auth) {
  if (!auth) throw new LedgerError(401, "unauthorized", "Store login required");
  if (auth.role !== "store") throw new LedgerError(403, "store_login_required", "Store login required");
}
function sameTerminal(body, auth) {
  if (body.storeId !== auth.storeId || body.terminalId !== auth.terminalId) {
    throw new LedgerError(403, "terminal_mismatch", "Store and terminal must match the signed-in terminal");
  }
}
function saleResponse(result) {
  if (!result.accepted) {
    return {
      status: 409,
      body: { accepted: false, reason: result.reason, message: SALE_MESSAGE[result.reason] || result.reason }
    };
  }
  const serial = result.serial;
  return {
    status: 200,
    body: {
      accepted: true,
      serial: serial.serial,
      amount: serial.amount,
      payeeName: serial.payeeName,
      sold: serial.sold,
      unpaid: serial.unpaid,
      paid: serial.paid,
      stopped: serial.stopped,
      storeId: serial.storeId,
      terminalId: serial.terminalId,
      soldAt: serial.soldAt
    }
  };
}
function createServer({ ledger, companyToken: companyToken2, sampleLogin = null, pageHtml: pageHtml2 = null, cashOutHtml: cashOutHtml2 = null }) {
  if (typeof companyToken2 !== "string" || companyToken2.length < 16 || /\s/.test(companyToken2)) {
    throw new LedgerError(500, "config", "COMPANY_TOKEN must be at least 16 characters with no whitespace");
  }
  const loginAttempts = /* @__PURE__ */ new Map();
  function allowLogin(req, storeId) {
    const storeKey = typeof storeId === "string" ? storeId.slice(0, 64) : "";
    const key = `${clientAddress(req)}
${storeKey}`;
    const now = Date.now();
    const recent = (loginAttempts.get(key) || []).filter((at) => now - at < 6e4);
    if (recent.length >= 8) {
      loginAttempts.set(key, recent);
      return false;
    }
    recent.push(now);
    loginAttempts.set(key, recent);
    if (loginAttempts.size > 1e3) {
      for (const [attemptKey, times] of loginAttempts) {
        if (times.every((at) => now - at >= 6e4)) loginAttempts.delete(attemptKey);
      }
    }
    return true;
  }
  return createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const route = match(req.method || "GET", url.pathname);
      if (!route) {
        send(res, 404, { error: "not_found" });
        return;
      }
      if (route.name === "page") {
        sendPage(res, sampleLogin, pageHtml2);
        return;
      }
      if (route.name === "cashOutPage") {
        sendPage(res, sampleLogin, cashOutHtml2, CASH_PAGE_PATH);
        return;
      }
      if (route.name === "health") {
        send(res, 200, { ok: true, service: "money-order-ledger" });
        return;
      }
      const token = bearer(req);
      let auth = null;
      if (token) {
        if (sameSecret(token, companyToken2)) {
          auth = { role: "company" };
        } else {
          const storeSession = ledger.session(token);
          if (storeSession) auth = { role: "store", storeId: storeSession.storeId, terminalId: storeSession.terminalId };
        }
      }
      if (route.name === "login") {
        const body = await readJson(req);
        if (!allowLogin(req, body.storeId)) {
          send(res, 429, { error: "too_many_attempts", message: "Too many sign-in attempts" });
          return;
        }
        const result = ledger.login({
          storeId: body.storeId,
          password: body.password,
          terminalId: body.terminalId
        });
        if (!result.ok) {
          send(res, 401, { error: "login_failed", message: "Login failed" });
          return;
        }
        send(res, 200, { token: result.token, storeId: result.storeId, terminalId: result.terminalId });
        return;
      }
      if (route.name === "createStore") {
        requireCompany(auth);
        const body = await readJson(req);
        send(res, 201, await ledger.company.createStore({ name: body.name }));
        return;
      }
      if (route.name === "createSerial") {
        requireCompany(auth);
        await readJson(req);
        const created = await ledger.company.createSerial();
        if (!isOurSerialFormat(created.serial)) throw new Error("serial format drifted");
        send(res, 201, created);
        return;
      }
      if (route.name === "listSerials") {
        requireCompany(auth);
        send(res, 200, { serials: ledger.company.listSerials() });
        return;
      }
      if (route.name === "getSerial") {
        requireCompany(auth);
        const serial = ledger.company.getSerial(route.serial);
        if (!serial) {
          send(res, 404, { error: "not_found" });
          return;
        }
        send(res, 200, serial);
        return;
      }
      if (route.name === "stop" || route.name === "clearStop" || route.name === "clearOpenPay") {
        requireCompany(auth);
        const result = await ledger.company[route.name](route.serial);
        if (!result.ok) {
          send(res, result.status, { ok: false, reason: result.reason });
          return;
        }
        send(res, 200, result.serial);
        return;
      }
      if (route.name === "unsoldSerial") {
        requireStore(auth);
        const next = ledger.nextUnsold();
        if (!next) {
          send(res, 409, { reason: "none_available", message: "No unsold serial is available" });
          return;
        }
        send(res, 200, { serial: next.serial });
        return;
      }
      if (route.name === "account") {
        requireStore(auth);
        send(res, 200, ledger.account(auth.storeId));
        return;
      }
      if (route.name === "sale") {
        requireStore(auth);
        const body = await readJson(req);
        sameTerminal(body, auth);
        const result = await ledger.sell({
          storeId: auth.storeId,
          terminalId: auth.terminalId,
          serial: body.serial,
          amount: body.amount,
          payeeName: body.payeeName
        });
        const response = saleResponse(result);
        send(res, response.status, response.body);
        return;
      }
      if (route.name === "cashOut") {
        requireStore(auth);
        const body = await readJson(req);
        sameTerminal(body, auth);
        const issuer = ledger.issuer();
        const result = await ledger.requestCashOut({
          storeId: auth.storeId,
          terminalId: auth.terminalId,
          routing: typeof body.routing === "string" && body.routing.length > 0 ? body.routing : issuer.routing,
          account: typeof body.account === "string" && body.account.length > 0 ? body.account : issuer.account,
          serial: body.serial,
          amount: body.amount
        });
        send(res, 200, result);
        return;
      }
      if (route.name === "positivePay") {
        requireCompany(auth);
        assertNoAccountFields(url);
        const csv = positivePayCsv(ledger.company.listSerials(), ledger.issuer());
        sendText(res, 200, "text/csv; charset=utf-8", csv, {
          "content-disposition": 'attachment; filename="positive-pay.csv"'
        });
        return;
      }
      if (route.name === "testBarcode") {
        requireStore(auth);
        const body = await readJson(req);
        assertNoAccountFields(body);
        assertNoAccountFields(url);
        sameTerminal(body, auth);
        parseCents(body.amount);
        if (!isOurSerialFormat(body.serial)) {
          send(res, 200, decline("never_sold"));
          return;
        }
        const checked = evaluateTestBarcode(
          (serial) => ledger.company.getSerial(serial),
          { serial: body.serial, amount: body.amount, storeId: auth.storeId },
          ledger.issuer()
        );
        send(res, 200, {
          ...checked.result,
          serial: checked.fields.serial,
          amount: checked.fields.amount,
          storeId: checked.fields.storeId,
          routing: checked.fields.routing,
          account: checked.fields.account,
          symbology: "code128",
          readBack: true,
          pngBase64: checked.png.toString("base64")
        });
        return;
      }
      if (route.name === "confirm") {
        requireStore(auth);
        const body = await readJson(req);
        sameTerminal(body, auth);
        if (body.serial !== route.serial) {
          throw new LedgerError(400, "invalid_serial", "Serial does not match");
        }
        const result = await ledger.confirmCashOut({
          storeId: auth.storeId,
          terminalId: auth.terminalId,
          serial: route.serial,
          amount: body.amount
        });
        if (!result.ok) {
          send(res, result.status, { confirmed: false, reason: result.reason, message: result.message });
          return;
        }
        const serial = result.serial;
        send(res, 200, {
          confirmed: true,
          serial: serial.serial,
          amount: serial.amount,
          paid: serial.paid,
          unpaid: serial.unpaid,
          paidAt: serial.paidAt
        });
        return;
      }
      send(res, 404, { error: "not_found" });
    } catch (error) {
      if (error instanceof LedgerError) {
        send(res, error.status, { error: error.reason, message: error.message });
        return;
      }
      console.error(error);
      if (!res.headersSent) send(res, 500, { error: "internal" });
    }
  });
}

// boot.mjs
var routing = process.env.LEDGER_ROUTING || "CG-ROUTING";
var account = process.env.LEDGER_ACCOUNT || "CG-ACCOUNT";
var generatedToken = !process.env.COMPANY_TOKEN;
var companyToken = process.env.COMPANY_TOKEN || randomBytes2(32).toString("hex");
var file = process.env.LEDGER_FILE || fileURLToPath2(new URL("./data/ledger.json", import.meta.url));
var host = process.env.HOST || "0.0.0.0";
var port = Number(process.env.PORT || 4181);
var pageHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Free Mason Mail Service</title>
  <style>
    body { font: 16px/1.4 sans-serif; margin: 32px; padding-bottom: 24px; max-width: 40rem; color: #111; background: #fff; }
    h1 { font-size: 1.4rem; font-weight: 650; margin: 0 0 0.25rem; }
    p.note { margin: 0 0 1rem; color: #333; }
    label { display: block; margin-top: 0.9rem; font-weight: 600; }
    input { display: block; width: 100%; box-sizing: border-box; margin-top: 0.3rem; padding: 0.45rem 0.55rem; font: inherit; border: 1px solid #222; background: #fff; }
    input[readonly] { background: #f4f4f4; }
    button { margin-top: 1.1rem; font: inherit; padding: 0.45rem 0.9rem; }
    #message { min-height: 1.4rem; margin: 1rem 0 0; }
    #barcode {
      margin-top: 1.25rem;
      padding: 1rem 1.1rem 1.15rem;
      border: 2px solid #111;
      font-family: Georgia, "Palatino Linotype", Palatino, serif;
    }
    #slip-title {
      margin: 0 0 0.7rem;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    #barcode p { margin: 0.25rem 0; }
    #barcode img { display: block; width: 100%; height: auto; margin-top: 0.7rem; }
    #payload { margin: 0.6rem 0 0; white-space: pre-line; font-family: Georgia, "Palatino Linotype", Palatino, serif; }
    #slip-note { margin: 0.75rem 0 0; }
    @media print {
      body { margin: 0.6in; max-width: none; }
      #sign-in, #sale, #message, .note, h1, #print-button { display: none !important; }
      #barcode { display: block !important; margin: 0; }
    }
  </style>
</head>
<body>
  <h1>Free Mason Mail Service</h1>
  <p class="note">Sale. Amount is the number of cents. <a href="/cash-out">Cash out</a></p>
  <form id="sign-in">
    <label for="store-id">Store id</label>
    <input id="store-id" name="storeId" autocomplete="off" required>
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required>
    <label for="terminal-id">Terminal</label>
    <input id="terminal-id" name="terminalId" value="term-1" autocomplete="off" required>
    <button id="sign-in-button" type="submit">Sign in</button>
  </form>
  <form id="sale" hidden>
    <label for="payee-name">Payee name</label>
    <input id="payee-name" name="payeeName" autocomplete="off">
    <label for="amount">Amount</label>
    <input id="amount" name="amount" inputmode="numeric" autocomplete="off">
    <label for="store">Store</label>
    <input id="store" name="store" readonly>
    <label for="serial">Serial</label>
    <input id="serial" name="serial" readonly>
    <button id="sell-button" type="submit">Sell</button>
  </form>
  <p id="message" role="status"></p>
  <div id="barcode" hidden>
    <p id="slip-title">Free Mason Mail Service</p>
    <p id="slip-payee"></p>
    <p id="slip-amount"></p>
    <p id="slip-serial"></p>
    <p id="slip-store"></p>
    <img id="barcode-image" alt="Sale barcode">
    <p id="payload"></p>
    <p id="slip-note">Pay only at a Free Mason Mail Service store.</p>
    <button id="print-button" type="button">Print</button>
  </div>
  <script>
    const signInForm = document.querySelector('#sign-in');
    const saleForm = document.querySelector('#sale');
    const message = document.querySelector('#message');
    const payeeInput = document.querySelector('#payee-name');
    const amountInput = document.querySelector('#amount');
    const storeInput = document.querySelector('#store');
    const serialInput = document.querySelector('#serial');
    let session = null;

    function show(text) {
      message.textContent = text;
    }

    async function request(path, options) {
      const response = await fetch(path, options);
      const json = await response.json();
      return { status: response.status, json };
    }

    function storeHeaders() {
      return { authorization: 'Bearer ' + session.token };
    }

    signInForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      show('');
      const result = await request('/v1/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          storeId: signInForm.storeId.value.trim(),
          password: signInForm.password.value,
          terminalId: signInForm.terminalId.value.trim(),
        }),
      });
      if (result.status !== 200) {
        show(result.json.message || 'Login failed');
        return;
      }
      session = {
        token: result.json.token,
        storeId: result.json.storeId,
        terminalId: result.json.terminalId,
      };
      const account = await request('/v1/account', { headers: storeHeaders() });
      if (account.status !== 200) {
        session = null;
        show(account.json.message || 'Login failed');
        return;
      }
      session.name = account.json.name;
      payeeInput.value = '';
      amountInput.value = '';
      storeInput.value = '';
      serialInput.value = '';
      signInForm.hidden = true;
      saleForm.hidden = false;
    });

    saleForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      show('');
      document.querySelector('#barcode').hidden = true;
      const payeeName = payeeInput.value.trim();
      const amount = Number(amountInput.value);
      if (!payeeName || !Number.isInteger(amount) || amount < 1) {
        show('Payee name and amount are required');
        return;
      }
      storeInput.value = session.name;
      const next = await request('/v1/unsold-serial', { headers: storeHeaders() });
      if (next.status !== 200) {
        show(next.json.message || 'No unsold serial is available');
        return;
      }
      serialInput.value = next.json.serial;
      const sale = await request('/v1/sales', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...storeHeaders() },
        body: JSON.stringify({
          storeId: session.storeId,
          terminalId: session.terminalId,
          serial: next.json.serial,
          amount,
          payeeName,
        }),
      });
      if (!sale.json.accepted) {
        show(sale.json.message || 'Sale was not accepted');
        return;
      }
      const barcode = await request('/v1/test-barcodes', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...storeHeaders() },
        body: JSON.stringify({
          storeId: session.storeId,
          terminalId: session.terminalId,
          serial: next.json.serial,
          amount,
        }),
      });
      if (barcode.json.decision !== 'pay' || typeof barcode.json.pngBase64 !== 'string') {
        show(barcode.json.message || 'Barcode was not written');
        return;
      }
      document.querySelector('#slip-payee').textContent = 'Payee ' + payeeName;
      document.querySelector('#slip-amount').textContent = amount + ' cents';
      document.querySelector('#slip-serial').textContent = 'Serial ' + next.json.serial;
      document.querySelector('#slip-store').textContent = 'Store ' + session.name;
      document.querySelector('#barcode-image').src = 'data:image/png;base64,' + barcode.json.pngBase64;
      document.querySelector('#payload').textContent = [
        barcode.json.serial,
        barcode.json.amount + ' cents',
        barcode.json.storeId,
      ].join('\\n');
      document.querySelector('#barcode').hidden = false;
      show('Sold');
    });

    document.querySelector('#print-button').addEventListener('click', () => window.print());
  </script>
</body>
</html>
`;
var cashOutHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Free Mason Mail Service</title>
  <style>
    body { font: 16px/1.4 sans-serif; margin: 32px; padding-bottom: 24px; max-width: 40rem; color: #111; background: #fff; }
    h1 { font-size: 1.4rem; font-weight: 650; margin: 0 0 0.25rem; }
    p.note { margin: 0 0 1rem; color: #333; }
    label { display: block; margin-top: 0.9rem; font-weight: 600; }
    input { display: block; width: 100%; box-sizing: border-box; margin-top: 0.3rem; padding: 0.45rem 0.55rem; font: inherit; border: 1px solid #222; background: #fff; }
    button { margin-top: 1.1rem; font: inherit; padding: 0.45rem 0.9rem; }
    #message { min-height: 1.4rem; margin: 1rem 0 0; }
  </style>
</head>
<body>
  <h1>Free Mason Mail Service</h1>
  <p class="note">Cash out. Amount is the number of cents. <a href="/">Sale</a></p>
  <form id="sign-in">
    <label for="store-id">Store id</label>
    <input id="store-id" name="storeId" autocomplete="off" required>
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required>
    <label for="terminal-id">Terminal</label>
    <input id="terminal-id" name="terminalId" value="term-1" autocomplete="off" required>
    <button id="sign-in-button" type="submit">Sign in</button>
  </form>
  <form id="cash-out" hidden>
    <label for="scan">Scan</label>
    <input id="scan" name="scan" autocomplete="off">
    <label for="serial">Serial</label>
    <input id="serial" name="serial" autocomplete="off">
    <label for="amount">Amount</label>
    <input id="amount" name="amount" inputmode="numeric" autocomplete="off">
    <button id="check-button" type="submit">Check</button>
  </form>
  <p id="message" role="status"></p>
  <button id="confirm-button" type="button" hidden>Confirm</button>
  <script>
    const signInForm = document.querySelector('#sign-in');
    const cashOutForm = document.querySelector('#cash-out');
    const message = document.querySelector('#message');
    const scanInput = document.querySelector('#scan');
    const serialInput = document.querySelector('#serial');
    const amountInput = document.querySelector('#amount');
    const confirmButton = document.querySelector('#confirm-button');
    let session = null;
    let pending = null;

    function show(text) {
      message.textContent = text;
    }

    async function request(path, options) {
      const response = await fetch(path, options);
      const json = await response.json();
      return { status: response.status, json };
    }

    function storeHeaders() {
      return { authorization: 'Bearer ' + session.token };
    }

    signInForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      show('');
      const result = await request('/v1/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          storeId: signInForm.storeId.value.trim(),
          password: signInForm.password.value,
          terminalId: signInForm.terminalId.value.trim(),
        }),
      });
      if (result.status !== 200) {
        show(result.json.message || 'Login failed');
        return;
      }
      session = {
        token: result.json.token,
        storeId: result.json.storeId,
        terminalId: result.json.terminalId,
      };
      serialInput.value = '';
      amountInput.value = '';
      scanInput.value = '';
      signInForm.hidden = true;
      cashOutForm.hidden = false;
      scanInput.focus();
    });

    function applyScan(text) {
      const parts = text.trim().split('|');
      if (parts.length !== 6 || parts[0] !== 'CG1') return false;
      if (!/^CGMO-[0-9A-F]{16}$/.test(parts[1]) || !/^[1-9][0-9]{0,7}$/.test(parts[2])) return false;
      serialInput.value = parts[1];
      amountInput.value = parts[2];
      scanInput.value = '';
      return true;
    }

    scanInput.addEventListener('input', () => {
      applyScan(scanInput.value);
    });

    scanInput.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!applyScan(scanInput.value) && scanInput.value.trim()) show('Scan was not read');
    });

    cashOutForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      show('');
      confirmButton.hidden = true;
      pending = null;
      const serial = serialInput.value.trim();
      const amount = Number(amountInput.value);
      if (!serial || !Number.isInteger(amount) || amount < 1) {
        show('Serial and amount are required');
        return;
      }
      const result = await request('/v1/cash-outs', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...storeHeaders() },
        body: JSON.stringify({
          storeId: session.storeId,
          terminalId: session.terminalId,
          serial,
          amount,
        }),
      });
      if (result.json.decision === 'pay') {
        pending = { serial, amount };
        confirmButton.hidden = false;
        show('Pay');
        return;
      }
      show(result.json.message || 'Declined');
    });

    confirmButton.addEventListener('click', async () => {
      if (!pending) return;
      const result = await request('/v1/cash-outs/' + pending.serial + '/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...storeHeaders() },
        body: JSON.stringify({
          storeId: session.storeId,
          terminalId: session.terminalId,
          serial: pending.serial,
          amount: pending.amount,
        }),
      });
      confirmButton.hidden = true;
      pending = null;
      if (result.json.confirmed === true && result.json.paid === true) {
        show('Paid in our records');
        return;
      }
      show(result.json.message || 'Not confirmed');
    });
  </script>
</body>
</html>
`;
if (companyToken.length < 16 || /\s/.test(companyToken)) {
  console.error("Set COMPANY_TOKEN to a secret of at least 16 characters with no whitespace.");
  process.exit(1);
}
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error("PORT must be an integer from 0 to 65535.");
  process.exit(1);
}
var direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
var httpServer = null;
try {
  if ((process.env.DATABASE_URL?.trim() ?? "") !== "") {
    const { migrate: migrate2 } = await Promise.resolve().then(() => (init_migrate(), migrate_exports));
    await migrate2();
  }
  const ledger = await createLedger({ routing, account, file });
  let sampleLogin = null;
  const hosted = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "" || (process.env.DATABASE_URL?.trim() ?? "") !== "";
  if (generatedToken && !hosted) {
    const store = await ledger.company.createStore({ name: "North" });
    for (let i = 0; i < 5; i += 1) await ledger.company.createSerial();
    sampleLogin = { storeId: store.storeId, terminalId: "term-1" };
    console.log(`Sample store ${store.storeId} on terminal term-1. Password: ${store.password}`);
  }
  httpServer = createServer({ ledger, companyToken, sampleLogin, pageHtml, cashOutHtml });
} catch (error) {
  console.error(error);
  if (direct) process.exit(1);
}
function handler(req, res) {
  if (!httpServer) {
    const path = (req.url || "/").split("?")[0];
    if ((req.method || "GET") === "GET" && (path === "/" || path === "/sale" || path === "/cash-out")) {
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(path === "/cash-out" ? cashOutHtml : pageHtml);
      return;
    }
    res.statusCode = 503;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end('{"error":"starting"}');
    return;
  }
  httpServer.emit("request", req, res);
}
if (direct && httpServer) {
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, host, () => resolve());
  });
  console.log(`money-order ledger listening on http://${host}:${port}`);
}
export {
  handler as default
};
