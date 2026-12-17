import { fileURLToPath } from 'node:url';
import { createLedger } from './lib/ledger.mjs';
import { startServer } from './lib/server.mjs';

const companyToken = process.env.COMPANY_TOKEN;
const routing = process.env.LEDGER_ROUTING;
const account = process.env.LEDGER_ACCOUNT;
const file = process.env.LEDGER_FILE || fileURLToPath(new URL('./data/ledger.json', import.meta.url));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4181);

if (!companyToken || companyToken.length < 16 || /\s/.test(companyToken)) {
  console.error('Set COMPANY_TOKEN to a secret of at least 16 characters with no whitespace.');
  process.exit(1);
}
if (!routing || !account) {
  console.error('Set LEDGER_ROUTING and LEDGER_ACCOUNT to this company\'s own routing and account identifiers.');
  process.exit(1);
}
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('PORT must be an integer from 0 to 65535.');
  process.exit(1);
}

const ledger = createLedger({ routing, account, file });
const running = await startServer({ ledger, companyToken, host, port });
console.log(`money-order ledger listening on ${running.url}`);
