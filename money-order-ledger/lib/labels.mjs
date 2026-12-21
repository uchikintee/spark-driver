import { LedgerError } from './money.mjs';

export const TEST_ROUTING = 'TEST-ROUTING';
export const TEST_ACCOUNT = 'TEST-ACCOUNT';

const ISSUER_TEXT = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/;

export function companyIssuer(routing, account) {
  if (typeof routing !== 'string' || !ISSUER_TEXT.test(routing) || typeof account !== 'string' || !ISSUER_TEXT.test(account)) {
    throw new LedgerError(500, 'config', 'LEDGER_ROUTING and LEDGER_ACCOUNT must be this company\'s own identifiers');
  }
  return { routing, account };
}

const BLOCKED_KEYS = new Set(['routing', 'account', 'routingnumber', 'accountnumber', 'aba', 'rtn']);

export function assertNoAccountFields(source) {
  const entries = source instanceof URL ? [...source.searchParams.entries()] : Object.entries(source ?? {});
  for (const [key, value] of entries) {
    const blockedKey = BLOCKED_KEYS.has(String(key).toLowerCase());
    const digitString = typeof value === 'string' && /^\d{8,17}$/.test(value);
    if (blockedKey || digitString) {
      throw new LedgerError(400, 'test_identifiers_only', 'This route does not accept a routing or account number');
    }
  }
}
