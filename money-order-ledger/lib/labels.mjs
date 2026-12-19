import { LedgerError } from './money.mjs';

export const TEST_ROUTING = 'TEST-ROUTING';
export const TEST_ACCOUNT = 'TEST-ACCOUNT';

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
