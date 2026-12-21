import { isOurSerialFormat, LedgerError } from './money.mjs';
import { companyIssuer } from './labels.mjs';

function cell(value) {
  const text = String(value);
  if (/[",\r\n]/.test(text)) throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
  return text;
}

function isOpenItem(record) {
  return record != null
    && record.sold === true
    && record.unpaid === true
    && record.paid === false
    && record.stopped === false;
}

export function positivePayCsv(serials, issuer) {
  if (arguments.length !== 2 || !Array.isArray(serials)) {
    throw new LedgerError(400, 'test_identifiers_only', 'This route does not accept a routing or account number');
  }
  const who = companyIssuer(issuer?.routing, issuer?.account);
  const open = [];
  for (const record of serials) {
    if (!isOpenItem(record)) continue;
    if (!isOurSerialFormat(record.serial) || !Number.isSafeInteger(record.amount) || record.amount < 1 || typeof record.soldAt !== 'string') {
      throw new LedgerError(500, 'corrupt_ledger', 'Ledger file is invalid');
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
  const lines = ['routing,account,serial,amount_cents,sold_date'];
  for (const record of open) {
    lines.push([
      who.routing,
      who.account,
      record.serial,
      String(record.amount),
      record.soldAt,
    ].map(cell).join(','));
  }
  return `${lines.join('\n')}\n`;
}
