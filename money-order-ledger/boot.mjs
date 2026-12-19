import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createLedger } from './lib/ledger.mjs';
import { createServer } from './lib/server.mjs';

const routing = process.env.LEDGER_ROUTING || 'CG-ROUTING';
const account = process.env.LEDGER_ACCOUNT || 'CG-ACCOUNT';
const generatedToken = !process.env.COMPANY_TOKEN;
const companyToken = process.env.COMPANY_TOKEN || randomBytes(32).toString('hex');
const file = process.env.LEDGER_FILE || fileURLToPath(new URL('./data/ledger.json', import.meta.url));
const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 4181);
const pageHtml = globalThis.__PAGE_HTML__ ?? readFileSync(fileURLToPath(new URL('./public/index.html', import.meta.url)), 'utf8');
const cashOutHtml = globalThis.__CASH_HTML__ ?? readFileSync(fileURLToPath(new URL('./public/cash-out.html', import.meta.url)), 'utf8');

if (companyToken.length < 16 || /\s/.test(companyToken)) {
  console.error('Set COMPANY_TOKEN to a secret of at least 16 characters with no whitespace.');
  process.exit(1);
}
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('PORT must be an integer from 0 to 65535.');
  process.exit(1);
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
let httpServer = null;

try {
  if ((process.env.DATABASE_URL?.trim() ?? '') !== '') {
    const { migrate } = await import('./lib/migrate.mjs');
    await migrate();
  }
  const ledger = await createLedger({ routing, account, file });
  let sampleLogin = null;
  const hosted = (process.env.CURSOR_APP_ID?.trim() ?? '') !== '' || (process.env.DATABASE_URL?.trim() ?? '') !== '';
  if (generatedToken && !hosted) {
    const store = await ledger.company.createStore({ name: 'North' });
    for (let i = 0; i < 5; i += 1) await ledger.company.createSerial();
    sampleLogin = { storeId: store.storeId, terminalId: 'term-1' };
    console.log(`Sample store ${store.storeId} on terminal term-1. Password: ${store.password}`);
  }
  httpServer = createServer({ ledger, companyToken, sampleLogin, pageHtml, cashOutHtml });
} catch (error) {
  console.error(error);
  if (direct) process.exit(1);
}

export default function handler(req, res) {
  if (!httpServer) {
    const path = (req.url || '/').split('?')[0];
    if ((req.method || 'GET') === 'GET' && (path === '/' || path === '/sale' || path === '/cash-out')) {
      res.statusCode = 200;
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end(path === '/cash-out' ? cashOutHtml : pageHtml);
      return;
    }
    res.statusCode = 503;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end('{"error":"starting"}');
    return;
  }
  httpServer.emit('request', req, res);
}

if (direct && httpServer) {
  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, () => resolve());
  });
  console.log(`money-order ledger listening on http://${host}:${port}`);
}
