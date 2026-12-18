export const MAX_CENTS = 99_999_999;

export const DECLINE_MESSAGE = Object.freeze({
  never_sold: 'Never sold',
  already_paid: 'Already paid',
  amount_mismatch: 'Amount mismatch',
  stopped: 'Stopped',
  not_ours: 'Not our item',
  pay_outstanding: 'Pay already in progress',
});

export class LedgerError extends Error {
  constructor(status, reason, message = reason) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

export function parseCents(value) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > MAX_CENTS) {
    throw new LedgerError(400, 'invalid_amount', 'Amount must be a positive integer number of cents');
  }
  return value;
}

export function decline(reason) {
  const message = DECLINE_MESSAGE[reason];
  if (!message) {
    throw new Error(`Unknown decline reason: ${reason}`);
  }
  return { decision: 'decline', reason, message };
}

export function cleanPayeeName(name) {
  if (typeof name !== 'string') {
    throw new LedgerError(400, 'invalid_payee', 'Payee name is required');
  }
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80 || /[\u0000-\u001f]/.test(trimmed)) {
    throw new LedgerError(400, 'invalid_payee', 'Payee name is required');
  }
  return trimmed;
}

export function cleanName(name) {
  if (typeof name !== 'string') {
    throw new LedgerError(400, 'invalid_name', 'Store name is required');
  }
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80 || /[\u0000-\u001f]/.test(trimmed)) {
    throw new LedgerError(400, 'invalid_name', 'Store name is required');
  }
  return trimmed;
}

export function cleanTerminalId(terminalId) {
  if (typeof terminalId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(terminalId)) {
    throw new LedgerError(400, 'invalid_terminal', 'Terminal id is required');
  }
  return terminalId;
}

export function cleanSerialKey(serial) {
  if (typeof serial !== 'string' || serial.length < 1 || serial.length > 64) {
    throw new LedgerError(400, 'invalid_serial', 'Serial is required');
  }
  return serial;
}

const OUR_SERIAL = /^CGMO-[0-9A-F]{16}$/;

export function isOurSerialFormat(serial) {
  return typeof serial === 'string' && OUR_SERIAL.test(serial);
}
