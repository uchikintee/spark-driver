/* Payment and exit labels come only from an authorized order record. */
(function (global) {
  'use strict';
  const states = Object.freeze({
    paid: 'Paid',
    prepaid: 'Prepaid delivery',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
    expired: 'Expired',
    missing: 'No matching transaction'
  });
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  function pending(detail) {
    return { paymentLabel: 'Not confirmed', exitLabel: null, recordLabel: 'Unavailable', detail: detail || 'Payment and exit status are not confirmed. A saved basket, scan or animation cannot grant them.' };
  }
  function present(record) {
    if (!record || record.connected !== true) return pending(typeof record?.message === 'string' ? record.message.slice(0, 240) : '');
    const transaction = record.transaction;
    if (!transaction || transaction.confirmed !== true || typeof transaction.orderId !== 'string' || !transaction.orderId.trim()) return pending();
    if (!Object.prototype.hasOwnProperty.call(states, transaction.state)) return pending();
    const exitIssued = !!record.exitPass && record.exitPass.issued === true && record.exitPass.orderId === transaction.orderId && (transaction.state === 'paid' || transaction.state === 'prepaid');
    return {
      paymentLabel: states[transaction.state],
      exitLabel: exitIssued ? 'Exit Pass' : null,
      recordLabel: states[transaction.state],
      detail: typeof record.message === 'string' ? record.message.slice(0, 240) : ''
    };
  }
  function markup(view) {
    const status = view && typeof view.paymentLabel === 'string' ? view : pending();
    const exit = status.exitLabel ? `<p class="order-status-exit"><strong>${esc(status.exitLabel)}</strong> issued for this order.</p>` : '<p class="order-status-exit">No retailer exit credential is issued for this lookup.</p>';
    return `<div class="order-status-card" data-payment-label="${esc(status.paymentLabel)}"><strong>${esc(status.paymentLabel)}</strong>${status.detail ? `<p>${esc(status.detail)}</p>` : ''}${exit}</div>`;
  }
  global.OrderStatus = Object.freeze({ present, markup });
})(window);
