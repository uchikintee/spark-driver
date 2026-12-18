import { decodeCode128Png, encodeCode128Png } from './code128.mjs';
import { decline, isOurSerialFormat, LedgerError, MAX_CENTS, parseCents } from './money.mjs';
import { assertNoAccountFields, TEST_ACCOUNT, TEST_ROUTING } from './labels.mjs';

const STORE_ID = /^st_[0-9a-f]{16}$/;

function payloadFor(serial, amount, storeId) {
  return ['CG1', serial, String(amount), storeId, TEST_ROUTING, TEST_ACCOUNT].join('|');
}

export function parseTestPayload(payload) {
  if (typeof payload !== 'string') {
    throw new LedgerError(400, 'invalid_barcode', 'Test barcode payload is invalid');
  }
  const parts = payload.split('|');
  if (parts.length !== 6 || parts[0] !== 'CG1') {
    throw new LedgerError(400, 'invalid_barcode', 'Test barcode payload is invalid');
  }
  const serial = parts[1];
  const amountText = parts[2];
  const storeId = parts[3];
  const routing = parts[4];
  const account = parts[5];
  if (routing !== TEST_ROUTING || account !== TEST_ACCOUNT) {
    throw new LedgerError(400, 'test_identifiers_only', 'Only the fixed test routing and account are allowed');
  }
  if (!isOurSerialFormat(serial) || !STORE_ID.test(storeId) || !/^[1-9][0-9]{0,7}$/.test(amountText)) {
    throw new LedgerError(400, 'invalid_barcode', 'Test barcode payload is invalid');
  }
  const amount = Number(amountText);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_CENTS) {
    throw new LedgerError(400, 'invalid_barcode', 'Test barcode payload is invalid');
  }
  return { serial, amount, storeId, routing, account };
}

export function createTestBarcode(input) {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) {
    throw new LedgerError(400, 'invalid_barcode', 'Test barcode payload is invalid');
  }
  assertNoAccountFields(input);
  for (const key of Object.keys(input)) {
    if (key !== 'serial' && key !== 'amount' && key !== 'storeId') {
      throw new LedgerError(400, 'test_identifiers_only', 'This route does not accept a routing or account number');
    }
  }
  if (!isOurSerialFormat(input.serial)) {
    throw new LedgerError(400, 'invalid_serial', 'Serial is required');
  }
  if (typeof input.storeId !== 'string' || !STORE_ID.test(input.storeId)) {
    throw new LedgerError(400, 'invalid_store', 'Store id is required');
  }
  const amount = parseCents(input.amount);
  const payload = payloadFor(input.serial, amount, input.storeId);
  const png = encodeCode128Png(payload);
  let read;
  try {
    read = decodeCode128Png(png);
  } catch {
    throw new LedgerError(500, 'barcode_mismatch', 'Test barcode did not read back');
  }
  if (read !== payload) throw new LedgerError(500, 'barcode_mismatch', 'Test barcode did not read back');
  const fields = parseTestPayload(read);
  if (fields.serial !== input.serial || fields.amount !== amount || fields.storeId !== input.storeId) {
    throw new LedgerError(500, 'barcode_mismatch', 'Test barcode did not read back');
  }
  return { png, payload, fields };
}

export function readTestBarcode(png) {
  let text;
  try {
    text = decodeCode128Png(png);
  } catch (error) {
    if (error instanceof LedgerError) throw error;
    throw new LedgerError(400, 'invalid_barcode', 'Test barcode image is invalid');
  }
  return parseTestPayload(text);
}

export function decideTestBarcode(view, fields) {
  if (
    fields == null
    || fields.routing !== TEST_ROUTING
    || fields.account !== TEST_ACCOUNT
    || !isOurSerialFormat(fields.serial)
  ) {
    return decline('not_ours');
  }
  if (!view || view.serial !== fields.serial) return decline('never_sold');
  if (view.stopped) return decline('stopped');
  if (!view.sold) return decline('never_sold');
  if (view.paid) return decline('already_paid');
  if (view.amount !== fields.amount) return decline('amount_mismatch');
  return { decision: 'pay', serial: view.serial, amount: view.amount };
}

export function evaluateTestBarcode(getSerial, input) {
  const written = createTestBarcode(input);
  return {
    result: decideTestBarcode(getSerial(written.fields.serial), written.fields),
    fields: written.fields,
    png: written.png,
  };
}
