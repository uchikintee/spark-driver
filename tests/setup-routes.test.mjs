import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedHost, createSetupHandler, publicProtocol } from '../lib/setup-routes.mjs';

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

test('account login accepts Driver 1, Driver 2 and Driver 3 and never echoes the password', async () => {
  const handle = createSetupHandler({ env: {} });
  const send = body => handle(new Request('http://127.0.0.1:4178/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  const first = await send({ email: ' driver 1 ', password: '12345678' });
  assert.equal(first.status, 200);
  assert.equal((await first.json()).name, 'Driver 1');
  const second = await send({ name: 'DRiver 2', password: '12345678' });
  assert.equal(second.status, 200);
  assert.equal((await second.json()).name, 'Driver 2');
  const third = await send({ name: 'Driver 3', password: '12345678' });
  assert.equal(third.status, 200);
  assert.equal((await third.json()).name, 'Driver 3');
  assert.equal((await send({ email: 'Driver 1', password: 'wrong' })).status, 401);
  assert.equal((await send({ email: 'Driver 4', password: '12345678' })).status, 401);
  const separatePassword = 'separate-pass';
  const separate = createSetupHandler({ env: { LOGIN_EMAIL: 'Driver@Example.com', LOGIN_PASSWORD: separatePassword } });
  const emailLogin = await separate(new Request('http://127.0.0.1:4178/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'driver@example.com', password: separatePassword })
  }));
  assert.equal(emailLogin.status, 200);
  const emailBody = await emailLogin.json();
  assert.equal(emailBody.name, 'driver@example.com');
  assert.equal(JSON.stringify(emailBody).includes(separatePassword), false);
  const emailRejected = await separate(new Request('http://127.0.0.1:4178/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'driver@example.com', password: '12345678' })
  }));
  assert.equal(emailRejected.status, 401);
  const browser = await handle(new Request('https://spark-driver.onrender.com/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://spark-driver.onrender.com', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: 'Driver 1', password: '12345678' })
  }));
  assert.equal(browser.status, 200);
  const behindProxy = await handle(new Request('http://spark-driver.onrender.com/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://spark-driver.onrender.com' },
    body: JSON.stringify({ email: 'Driver 1', password: '12345678' })
  }));
  assert.equal(behindProxy.status, 403);
  assert.equal(publicProtocol(false, 'https'), 'https');
  assert.equal(publicProtocol(false, 'http, https'), 'http');
  assert.equal(publicProtocol(true, ''), 'https');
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
