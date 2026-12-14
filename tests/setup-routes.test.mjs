import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedHost, createSetupHandler } from '../lib/setup-routes.mjs';

const key = 'ABCDEFghij1234567890abcd';

test('host allow list accepts the connected address and configured public names', () => {
  assert.equal(allowedHost('127.0.0.1:4178', 4178, '127.0.0.1'), true);
  assert.equal(allowedHost('localhost:4178', 4178, '127.0.0.1'), true);
  assert.equal(allowedHost('192.168.1.20:4178', 4178, '192.168.1.20'), true);
  assert.equal(allowedHost('driver.example:4178', 4178, '127.0.0.1', 'driver.example'), true);
  assert.equal(allowedHost('evil.example:4178', 4178, '127.0.0.1'), false);
});

test('setup status and catalog key storage never return the key', async () => {
  const env = {};
  let stored = '';
  const handle = createSetupHandler({ env, saveCatalogKey: async value => { stored = value; } });
  const status = await handle(new Request('http://127.0.0.1:4178/api/setup/status'));
  assert.equal(status.status, 200);
  const before = await status.json();
  assert.equal(before.catalogConfigured, false);
  assert.equal(before.google, 'not-configured');
  assert.equal(before.payments, 'pending');
  assert.equal(before.retailerVerification, 'pending');
  assert.equal(JSON.stringify(before).includes(key), false);
  const saved = await handle(new Request('http://127.0.0.1:4178/api/setup/catalog-key', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key })
  }));
  assert.equal(saved.status, 200);
  const body = await saved.text();
  assert.equal(body.includes(key), false);
  assert.equal(stored, key);
  assert.equal(env.BLUECART_API_KEY, key);
  const rejected = await handle(new Request('http://127.0.0.1:4178/api/setup/catalog-key', {
    method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: JSON.stringify({ key: 'another-key-value-123456' })
  }));
  assert.equal(rejected.status, 403);
  assert.equal(env.BLUECART_API_KEY, key);
});

test('account login checks the server email and password and never echoes them', async () => {
  const handle = createSetupHandler({ env: { LOGIN_EMAIL: 'Driver@Example.com', LOGIN_PASSWORD: 'right-password' } });
  const send = body => handle(new Request('http://127.0.0.1:4178/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  const good = await send({ email: ' driver@example.com ', password: 'right-password' });
  assert.equal(good.status, 200);
  assert.equal((await good.text()).includes('right-password'), false);
  assert.equal((await send({ email: 'driver@example.com', password: 'wrong' })).status, 401);
  assert.equal((await send({ email: 'other@example.com', password: 'right-password' })).status, 401);
  const unset = createSetupHandler({ env: {} });
  assert.equal((await unset(new Request('http://127.0.0.1:4178/api/auth/login', { method: 'POST', body: '{}' }))).status, 503);
});

test('Google sign-in stays unavailable until a client id is configured', async () => {
  const handle = createSetupHandler({ env: {}, fetchImpl: async () => { throw new Error('network'); } });
  const response = await handle(new Request('http://127.0.0.1:4178/api/auth/google', { method: 'POST', body: '{}' }));
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.error.code, 'NOT_CONFIGURED');
  assert.match(body.error.message, /local driver profile/i);
  assert.equal(JSON.stringify(body).includes('Paid'), false);
});
