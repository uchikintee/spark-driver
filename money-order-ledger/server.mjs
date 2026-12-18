import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createLedger } from './lib/ledger.mjs';
import { startServer } from './lib/server.mjs';

const routing = process.env.LEDGER_ROUTING || 'CG-ROUTING';
const account = process.env.LEDGER_ACCOUNT || 'CG-ACCOUNT';
const generatedToken = !process.env.COMPANY_TOKEN;
const companyToken = process.env.COMPANY_TOKEN || randomBytes(32).toString('hex');
const file = process.env.LEDGER_FILE || fileURLToPath(new URL('./data/ledger.json', import.meta.url));
const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 4181);

if (companyToken.length < 16 || /\s/.test(companyToken)) {
  console.error('Set COMPANY_TOKEN to a secret of at least 16 characters with no whitespace.');
  process.exit(1);
}
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('PORT must be an integer from 0 to 65535.');
  process.exit(1);
}

if ((process.env.DATABASE_URL?.trim() ?? '') !== '') {
  const { migrate } = await import('./lib/migrate.mjs');
  await migrate();
}
const ledger = await createLedger({ routing, account, file });
let sampleLogin = null;
if (generatedToken) {
  const store = await ledger.company.createStore({ name: 'North' });
  for (let i = 0; i < 5; i += 1) await ledger.company.createSerial();
  sampleLogin = { storeId: store.storeId, password: store.password, terminalId: 'term-1' };
}
const running = await startServer({ ledger, companyToken, host, port, sampleLogin });
console.log(`money-order ledger listening on ${running.url}`);
