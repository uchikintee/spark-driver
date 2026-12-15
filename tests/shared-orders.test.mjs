import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { makeServer } from '../server.mjs';

const order = {
  orderId: 'DK-T-PHONE-A',
  kind: 'trip-summary',
  driverName: 'Driver 2',
  customerName: 'Sam',
  store: 'Katy Supercenter',
  paymentStatus: 'paid',
  total: 200839,
  lines: [{ name: 'iPad Pro', qty: 1, price: 119900 }],
  createdAt: '2026-12-15T18:00:00.000Z'
};

test('finished orders from one phone show up for the other phone', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'driver-orders-'));
  process.env.ORDER_LEDGER_FILE = join(dir, 'orders.json');
  const server = makeServer().listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    delete process.env.ORDER_LEDGER_FILE;
    await rm(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const login = async name => {
    const response = await fetch(origin + '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: name, password: '12345678' })
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.name, name);
    assert.equal(JSON.stringify(body).includes('12345678'), false);
    return body.token;
  };
  const first = await login('Driver 1');
  const second = await login('Driver 2');
  const denied = await fetch(origin + '/api/orders');
  assert.equal(denied.status, 401);
  const saved = await fetch(origin + '/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + second },
    body: JSON.stringify({ orders: [order, { orderId: '<script>', paymentStatus: 'paid' }] })
  });
  assert.equal(saved.status, 200);
  const savedBody = await saved.json();
  assert.equal(savedBody.orders.length, 1);
  assert.equal(savedBody.orders[0].paymentStatus, 'not-processed');
  assert.equal(savedBody.orders[0].driverName, 'Driver 2');
  assert.equal(savedBody.orders[0].total, 200839);
  const otherPhone = await fetch(origin + '/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + first },
    body: JSON.stringify({ orders: [{ ...order, orderId: 'DK-S-PHONE-B', driverName: 'Driver 1', customerName: 'Alex', createdAt: '2026-12-15T19:00:00.000Z' }] })
  });
  const shared = await otherPhone.json();
  assert.deepEqual(shared.orders.map(item => item.orderId), ['DK-S-PHONE-B', 'DK-T-PHONE-A']);
  assert.equal(shared.orders.every(item => item.paymentStatus === 'not-processed'), true);
  const again = await fetch(origin + '/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + first },
    body: JSON.stringify({ orders: [{ ...order, total: 1 }] })
  });
  const stable = await again.json();
  assert.equal(stable.orders.find(item => item.orderId === 'DK-T-PHONE-A').total, 200839);
});
