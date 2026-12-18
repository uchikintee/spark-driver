import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createHttpServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { decline, isOurSerialFormat, LedgerError, parseCents } from './money.mjs';
import { positivePayCsv } from './positive-pay.mjs';
import { evaluateTestBarcode } from './sale-barcode.mjs';
import { assertNoAccountFields } from './labels.mjs';

const PAGE_PATH = fileURLToPath(new URL('../public/index.html', import.meta.url));
const CASH_PAGE_PATH = fileURLToPath(new URL('../public/cash-out.html', import.meta.url));

const SALE_MESSAGE = Object.freeze({
  not_ours: 'Not our serial',
  stopped: 'Stopped',
  already_sold: 'Already sold',
});

function sameSecret(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  writeBody(res, status, 'application/json; charset=utf-8', Buffer.from(payload));
}

function sendText(res, status, contentType, text, extraHeaders) {
  writeBody(res, status, contentType, Buffer.from(text), extraHeaders);
}

function writeBody(res, status, contentType, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
    'content-length': payload.length,
    ...extraHeaders,
  });
  res.end(payload);
}

function escapeAttr(value) {
  return String(value).replace(/[&"<>]/g, (character) => ({
    '&': '&amp;',
    '"': '&quot;',
    '<': '&lt;',
    '>': '&gt;',
  })[character]);
}

function sendPage(res, sampleLogin, pageHtml, fallbackPath = PAGE_PATH) {
  let html = typeof pageHtml === 'string' ? pageHtml : readFileSync(fallbackPath, 'utf8');
  if (sampleLogin) {
    html = html.replace('id="store-id"', `id="store-id" value="${escapeAttr(sampleLogin.storeId)}"`);
    html = html.replace('id="terminal-id" name="terminalId" value="term-1"', `id="terminal-id" name="terminalId" value="${escapeAttr(sampleLogin.terminalId)}"`);
  }
  writeBody(res, 200, 'text/html; charset=utf-8', Buffer.from(html));
}

function clientAddress(req) {
  const forwarded = req.socket?.remoteAddress;
  return typeof forwarded === 'string' && forwarded.length > 0 ? forwarded : 'unknown';
}

function bearer(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = /^Bearer (\S+)$/.exec(header);
  if (!match || match[1].length > 256) return null;
  return match[1];
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16 * 1024) throw new LedgerError(413, 'body_too_large', 'Request body is too large');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value == null || typeof value !== 'object' || Array.isArray(value)) {
      throw new LedgerError(400, 'invalid_json', 'JSON object required');
    }
    return value;
  } catch (error) {
    if (error instanceof LedgerError) throw error;
    throw new LedgerError(400, 'invalid_json', 'JSON object required');
  }
}

function match(method, path) {
  if (method === 'GET' && (path === '/' || path === '/sale')) return { name: 'page' };
  if (method === 'GET' && path === '/cash-out') return { name: 'cashOutPage' };
  if (method === 'GET' && path === '/v1/health') return { name: 'health' };
  if (method === 'POST' && path === '/v1/stores') return { name: 'createStore' };
  if (method === 'POST' && path === '/v1/serials') return { name: 'createSerial' };
  if (method === 'GET' && path === '/v1/serials') return { name: 'listSerials' };
  if (method === 'GET' && path === '/v1/unsold-serial') return { name: 'unsoldSerial' };
  if (method === 'POST' && path === '/v1/sessions') return { name: 'login' };
  if (method === 'POST' && path === '/v1/sales') return { name: 'sale' };
  if (method === 'POST' && path === '/v1/cash-outs') return { name: 'cashOut' };
  if (method === 'POST' && path === '/v1/test-barcodes') return { name: 'testBarcode' };
  if (method === 'GET' && path === '/v1/positive-pay') return { name: 'positivePay' };
  if (method === 'GET' && path === '/v1/account') return { name: 'account' };
  let found = /^\/v1\/serials\/(CGMO-[0-9A-F]{16})\/stop$/.exec(path);
  if (found && method === 'POST') return { name: 'stop', serial: found[1] };
  if (found && method === 'DELETE') return { name: 'clearStop', serial: found[1] };
  found = /^\/v1\/serials\/(CGMO-[0-9A-F]{16})\/clear-open-pay$/.exec(path);
  if (found && method === 'POST') return { name: 'clearOpenPay', serial: found[1] };
  found = /^\/v1\/serials\/(CGMO-[0-9A-F]{16})$/.exec(path);
  if (found && method === 'GET') return { name: 'getSerial', serial: found[1] };
  found = /^\/v1\/cash-outs\/(CGMO-[0-9A-F]{16})\/confirm$/.exec(path);
  if (found && method === 'POST') return { name: 'confirm', serial: found[1] };
  return null;
}

function requireCompany(auth) {
  if (!auth) throw new LedgerError(401, 'unauthorized', 'Company login required');
  if (auth.role !== 'company') throw new LedgerError(403, 'company_only', 'Company only');
}

function requireStore(auth) {
  if (!auth) throw new LedgerError(401, 'unauthorized', 'Store login required');
  if (auth.role !== 'store') throw new LedgerError(403, 'store_login_required', 'Store login required');
}

function sameTerminal(body, auth) {
  if (body.storeId !== auth.storeId || body.terminalId !== auth.terminalId) {
    throw new LedgerError(403, 'terminal_mismatch', 'Store and terminal must match the signed-in terminal');
  }
}

function saleResponse(result) {
  if (!result.accepted) {
    return {
      status: 409,
      body: { accepted: false, reason: result.reason, message: SALE_MESSAGE[result.reason] || result.reason },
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
      soldAt: serial.soldAt,
    },
  };
}

export function createServer({ ledger, companyToken, sampleLogin = null, pageHtml = null, cashOutHtml = null }) {
  if (typeof companyToken !== 'string' || companyToken.length < 16 || /\s/.test(companyToken)) {
    throw new LedgerError(500, 'config', 'COMPANY_TOKEN must be at least 16 characters with no whitespace');
  }

  const loginAttempts = new Map();

  function allowLogin(req, storeId) {
    const storeKey = typeof storeId === 'string' ? storeId.slice(0, 64) : '';
    const key = `${clientAddress(req)}\n${storeKey}`;
    const now = Date.now();
    const recent = (loginAttempts.get(key) || []).filter((at) => now - at < 60_000);
    if (recent.length >= 8) {
      loginAttempts.set(key, recent);
      return false;
    }
    recent.push(now);
    loginAttempts.set(key, recent);
    if (loginAttempts.size > 1000) {
      for (const [attemptKey, times] of loginAttempts) {
        if (times.every((at) => now - at >= 60_000)) loginAttempts.delete(attemptKey);
      }
    }
    return true;
  }

  return createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const route = match(req.method || 'GET', url.pathname);
      if (!route) {
        send(res, 404, { error: 'not_found' });
        return;
      }
      if (route.name === 'page') {
        sendPage(res, sampleLogin, pageHtml);
        return;
      }

      if (route.name === 'cashOutPage') {
        sendPage(res, sampleLogin, cashOutHtml, CASH_PAGE_PATH);
        return;
      }

      if (route.name === 'health') {
        send(res, 200, { ok: true, service: 'money-order-ledger' });
        return;
      }

      const token = bearer(req);
      let auth = null;
      if (token) {
        if (sameSecret(token, companyToken)) {
          auth = { role: 'company' };
        } else {
          const storeSession = ledger.session(token);
          if (storeSession) auth = { role: 'store', storeId: storeSession.storeId, terminalId: storeSession.terminalId };
        }
      }

      if (route.name === 'login') {
        const body = await readJson(req);
        if (!allowLogin(req, body.storeId)) {
          send(res, 429, { error: 'too_many_attempts', message: 'Too many sign-in attempts' });
          return;
        }
        const result = ledger.login({
          storeId: body.storeId,
          password: body.password,
          terminalId: body.terminalId,
        });
        if (!result.ok) {
          send(res, 401, { error: 'login_failed', message: 'Login failed' });
          return;
        }
        send(res, 200, { token: result.token, storeId: result.storeId, terminalId: result.terminalId });
        return;
      }

      if (route.name === 'createStore') {
        requireCompany(auth);
        const body = await readJson(req);
        send(res, 201, await ledger.company.createStore({ name: body.name }));
        return;
      }

      if (route.name === 'createSerial') {
        requireCompany(auth);
        await readJson(req);
        const created = await ledger.company.createSerial();
        if (!isOurSerialFormat(created.serial)) throw new Error('serial format drifted');
        send(res, 201, created);
        return;
      }

      if (route.name === 'listSerials') {
        requireCompany(auth);
        send(res, 200, { serials: ledger.company.listSerials() });
        return;
      }

      if (route.name === 'getSerial') {
        requireCompany(auth);
        const serial = ledger.company.getSerial(route.serial);
        if (!serial) {
          send(res, 404, { error: 'not_found' });
          return;
        }
        send(res, 200, serial);
        return;
      }

      if (route.name === 'stop' || route.name === 'clearStop' || route.name === 'clearOpenPay') {
        requireCompany(auth);
        const result = await ledger.company[route.name](route.serial);
        if (!result.ok) {
          send(res, result.status, { ok: false, reason: result.reason });
          return;
        }
        send(res, 200, result.serial);
        return;
      }

      if (route.name === 'unsoldSerial') {
        requireStore(auth);
        const next = ledger.nextUnsold();
        if (!next) {
          send(res, 409, { reason: 'none_available', message: 'No unsold serial is available' });
          return;
        }
        send(res, 200, { serial: next.serial });
        return;
      }

      if (route.name === 'account') {
        requireStore(auth);
        send(res, 200, ledger.account(auth.storeId));
        return;
      }

      if (route.name === 'sale') {
        requireStore(auth);
        const body = await readJson(req);
        sameTerminal(body, auth);
        const result = await ledger.sell({
          storeId: auth.storeId,
          terminalId: auth.terminalId,
          serial: body.serial,
          amount: body.amount,
          payeeName: body.payeeName,
        });
        const response = saleResponse(result);
        send(res, response.status, response.body);
        return;
      }

      if (route.name === 'cashOut') {
        requireStore(auth);
        const body = await readJson(req);
        sameTerminal(body, auth);
        const issuer = ledger.issuer();
        const result = await ledger.requestCashOut({
          storeId: auth.storeId,
          terminalId: auth.terminalId,
          routing: typeof body.routing === 'string' && body.routing.length > 0 ? body.routing : issuer.routing,
          account: typeof body.account === 'string' && body.account.length > 0 ? body.account : issuer.account,
          serial: body.serial,
          amount: body.amount,
        });
        send(res, 200, result);
        return;
      }

      if (route.name === 'positivePay') {
        requireCompany(auth);
        assertNoAccountFields(url);
        const csv = positivePayCsv(ledger.company.listSerials(), ledger.issuer());
        sendText(res, 200, 'text/csv; charset=utf-8', csv, {
          'content-disposition': 'attachment; filename="positive-pay.csv"',
        });
        return;
      }

      if (route.name === 'testBarcode') {
        requireStore(auth);
        const body = await readJson(req);
        assertNoAccountFields(body);
        assertNoAccountFields(url);
        sameTerminal(body, auth);
        parseCents(body.amount);
        if (!isOurSerialFormat(body.serial)) {
          send(res, 200, decline('never_sold'));
          return;
        }
        const checked = evaluateTestBarcode(
          (serial) => ledger.company.getSerial(serial),
          { serial: body.serial, amount: body.amount, storeId: auth.storeId },
          ledger.issuer(),
        );
        send(res, 200, {
          ...checked.result,
          serial: checked.fields.serial,
          amount: checked.fields.amount,
          storeId: checked.fields.storeId,
          routing: checked.fields.routing,
          account: checked.fields.account,
          symbology: 'code128',
          readBack: true,
          pngBase64: checked.png.toString('base64'),
        });
        return;
      }

      if (route.name === 'confirm') {
        requireStore(auth);
        const body = await readJson(req);
        sameTerminal(body, auth);
        if (body.serial !== route.serial) {
          throw new LedgerError(400, 'invalid_serial', 'Serial does not match');
        }
        const result = await ledger.confirmCashOut({
          storeId: auth.storeId,
          terminalId: auth.terminalId,
          serial: route.serial,
          amount: body.amount,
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
          paidAt: serial.paidAt,
        });
        return;
      }

      send(res, 404, { error: 'not_found' });
    } catch (error) {
      if (error instanceof LedgerError) {
        send(res, error.status, { error: error.reason, message: error.message });
        return;
      }
      console.error(error);
      if (!res.headersSent) send(res, 500, { error: 'internal' });
    }
  });
}

export function startServer(options) {
  const server = createServer(options);
  const host = options.host || '127.0.0.1';
  const port = options.port ?? 0;
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      resolve({
        server,
        url: `http://${host}:${address.port}`,
        close() {
          return new Promise((done, fail) => {
            server.close((error) => error ? fail(error) : done());
            server.closeAllConnections();
          });
        },
      });
    });
  });
}
