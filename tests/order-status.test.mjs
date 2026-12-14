import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { runInNewContext } from 'node:vm';
import { makeServer } from '../server.mjs';

const source = readFileSync(new URL('../public/assets/order-status.js', import.meta.url), 'utf8');
function load() {
  const window = {};
  runInNewContext(source, { window });
  return window.OrderStatus;
}

test('order status stays unconfirmed unless an authorized transaction confirms it', () => {
  const status = load();
  const localReceipt = { paymentStatus: 'not-processed', connected: false, lines: [{ name: 'iPad Pro' }] };
  assert.equal(status.present(localReceipt).paymentLabel, 'Not confirmed');
  assert.equal(status.present(localReceipt).exitLabel, null);
  assert.equal(status.present({ connected: true, transaction: { confirmed: false, orderId: 'A', state: 'paid' } }).paymentLabel, 'Not confirmed');
  assert.doesNotMatch(status.markup(status.present(null)), /Paid|Prepaid delivery|Exit Pass/);
  for (const state of ['cancelled', 'refunded', 'expired', 'missing']) {
    const view = status.present({ connected: true, transaction: { confirmed: true, orderId: 'DK-1', state } });
    assert.notEqual(view.paymentLabel, 'Paid');
    assert.equal(view.exitLabel, null);
    assert.match(status.markup(view), new RegExp(view.paymentLabel));
  }
  const paid = status.present({
    connected: true,
    transaction: { confirmed: true, orderId: 'DK-1', state: 'prepaid' },
    exitPass: { issued: true, orderId: 'OTHER' }
  });
  assert.equal(paid.paymentLabel, 'Prepaid delivery');
  assert.equal(paid.exitLabel, null);
  const issued = status.present({
    connected: true,
    transaction: { confirmed: true, orderId: 'DK-1', state: 'paid' },
    exitPass: { issued: true, orderId: 'DK-1' }
  });
  assert.equal(issued.paymentLabel, 'Paid');
  assert.equal(issued.exitLabel, 'Exit Pass');
  assert.match(status.markup({ paymentLabel: '<Paid>', exitLabel: null, detail: '<script>' }), /&lt;Paid&gt;|&lt;script&gt;/);
});

test('order lookup reports the service as unavailable and never grants payment', async t => {
  const server = makeServer().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(origin + '/api/orders/status?orderId=DK-1');
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.connected, false);
  assert.equal(body.exitPass, null);
  assert.equal(body.transaction, null);
  const view = load().present(body);
  assert.equal(view.paymentLabel, 'Not confirmed');
  assert.equal(view.exitLabel, null);
  const rejected = await fetch(origin + '/api/orders/status?orderId=' + 'x'.repeat(81));
  assert.equal(rejected.status, 400);
});
