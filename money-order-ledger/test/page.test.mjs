import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createLedger } from '../lib/ledger.mjs';
import { startServer } from '../lib/server.mjs';
import { readTestBarcode } from '../lib/sale-barcode.mjs';

const ROUTING = 'CG-ROUTING';
const ACCOUNT = 'CG-ACCOUNT';
const COMPANY = 'test-company-token-0123456789';
const CHROME = process.env.CHROME_PATH || 'google-chrome';
const SHOT = process.env.PAGE_SHOT || join(tmpdir(), 'sale-form-barcode.png');

function clock() {
  let tick = 0;
  return () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)).toISOString();
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const waiting = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) waiting.reject(new Error(message.error.message));
      else waiting.resolve(message.result);
    } else {
      for (const listener of listeners) listener(message);
    }
  });
  return {
    send(method, params = {}, ms = 8000) {
      const callId = ++id;
      const result = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(method)), ms);
        pending.set(callId, {
          resolve(value) { clearTimeout(timer); resolve(value); },
          reject(error) { clearTimeout(timer); reject(error); },
        });
      });
      ws.send(JSON.stringify({ id: callId, method, params }));
      return result;
    },
    on(listener) { listeners.push(listener); },
  };
}

async function openSocket(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  return ws;
}

async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'sale-page-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--no-first-run',
    '--hide-scrollbars',
    '--window-size=960,1040',
    `--user-data-dir=${profile}`,
    '--remote-debugging-port=0',
    '--remote-allow-origins=*',
  ], { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let buffered = '';
  let settled = false;
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('chrome did not start')), 15000);
    chrome.once('exit', (code) => {
      if (!settled) reject(new Error(`chrome exited ${code}`));
    });
    chrome.stderr.on('data', (chunk) => {
      if (settled) return;
      buffered += chunk.toString();
      const found = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(buffered);
      if (found) {
        settled = true;
        clearTimeout(timer);
        resolve(Number(found[1]));
      }
    });
  });
  return {
    port,
    async close() {
      try {
        process.kill(-chrome.pid, 'SIGKILL');
      } catch {
        chrome.kill('SIGKILL');
      }
      await new Promise((resolve) => {
        if (chrome.exitCode != null) resolve();
        else chrome.once('exit', resolve);
      });
      for (let attempt = 0; attempt < 8; attempt += 1) {
        try {
          rmSync(profile, { recursive: true, force: true });
          return;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      }
    },
  };
}

async function connectPage(port, url) {
  const version = await fetch(`http://127.0.0.1:${port}/json/version`).then((response) => response.json());
  const browserWs = await openSocket(version.webSocketDebuggerUrl);
  const browser = cdp(browserWs);
  const created = await browser.send('Target.createTarget', { url: 'about:blank' });
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
  const pageInfo = targets.find((target) => target.id === created.targetId);
  const pageWs = await openSocket(pageInfo.webSocketDebuggerUrl);
  const page = cdp(pageWs);
  await page.send('Page.enable');
  const loaded = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('page did not load')), 8000);
    page.on((message) => {
      if (message.method === 'Page.loadEventFired') {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  await page.send('Page.navigate', { url });
  await loaded;
  async function evaluate(expression) {
    const result = await page.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'page script failed');
    }
    return result.result.value;
  }
  return { browserWs, pageWs, evaluate, page };
}

test('the sale page fills our serial, stores the payee, and shows the barcode', async (t) => {
  const ledger = await createLedger({ routing: ROUTING, account: ACCOUNT, now: clock(), scryptN: 1024 });
  const running = await startServer({ ledger, companyToken: COMPANY });
  t.after(() => running.close());
  const chrome = await launchChrome();
  t.after(() => chrome.close());

  const created = await fetch(running.url + '/v1/stores', {
    method: 'POST',
    headers: { authorization: `Bearer ${COMPANY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'North' }),
  }).then((response) => response.json());
  const issued = await fetch(running.url + '/v1/serials', {
    method: 'POST',
    headers: { authorization: `Bearer ${COMPANY}`, 'content-type': 'application/json' },
    body: '{}',
  }).then((response) => response.json());

  const pageHtml = await fetch(running.url + '/').then((response) => response.text());
  assert.equal(pageHtml.includes('Payee name'), true);
  assert.equal(pageHtml.includes('>Amount<'), true);
  assert.equal(pageHtml.includes('>Store<'), true);
  assert.equal(pageHtml.includes('>Serial<'), true);
  assert.equal(pageHtml.toLowerCase().includes('micr'), false);
  assert.equal(pageHtml.toLowerCase().includes('westernunion'), false);

  const tab = await connectPage(chrome.port, running.url + '/');
  t.after(() => {
    tab.pageWs.close();
    tab.browserWs.close();
  });
  const empty = await tab.evaluate(`({
    payee: document.querySelector('#payee-name').value,
    amount: document.querySelector('#amount').value,
    store: document.querySelector('#store').value,
    serial: document.querySelector('#serial').value,
    serialReadOnly: document.querySelector('#serial').readOnly,
    routingField: document.querySelector('[name=routing], [name=account]')
  })`);
  assert.deepEqual(empty, {
    payee: '',
    amount: '',
    store: '',
    serial: '',
    serialReadOnly: true,
    routingField: null,
  });
  assert.equal(await tab.evaluate(`document.querySelector('h1').textContent`), 'Free Mason Mail Service');

  await tab.evaluate(`(async () => {
    document.querySelector('#store-id').value = ${JSON.stringify(created.storeId)};
    document.querySelector('#password').value = ${JSON.stringify(created.password)};
    document.querySelector('#terminal-id').value = 'term-1';
    document.querySelector('#sign-in-button').click();
    await new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (!document.querySelector('#sale').hidden) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - started > 4000) {
          clearInterval(timer);
          reject(new Error(document.querySelector('#message').textContent || 'sign in failed'));
        }
      }, 20);
    });
  })()`);
  const signedIn = await tab.evaluate(`({
    payee: document.querySelector('#payee-name').value,
    amount: document.querySelector('#amount').value,
    store: document.querySelector('#store').value,
    serial: document.querySelector('#serial').value
  })`);
  assert.deepEqual(signedIn, { payee: '', amount: '', store: '', serial: '' });

  await tab.evaluate(`(async () => {
    document.querySelector('#payee-name').value = 'Jamie Cole';
    document.querySelector('#amount').value = '2500';
    document.querySelector('#sell-button').click();
    await new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        const image = document.querySelector('#barcode-image');
        if (image && image.src.startsWith('data:image/png')) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - started > 4000) {
          clearInterval(timer);
          reject(new Error(document.querySelector('#message').textContent || 'sale failed'));
        }
      }, 20);
    });
  })()`);
  const filled = await tab.evaluate(`({
    payee: document.querySelector('#payee-name').value,
    amount: document.querySelector('#amount').value,
    store: document.querySelector('#store').value,
    serial: document.querySelector('#serial').value,
    message: document.querySelector('#message').textContent,
    payload: document.querySelector('#payload').textContent,
    src: document.querySelector('#barcode-image').src
  })`);
  assert.equal(filled.payee, 'Jamie Cole');
  assert.equal(filled.amount, '2500');
  assert.equal(filled.store, 'North');
  assert.equal(filled.serial, issued.serial);
  assert.equal(filled.message, 'Sold');
  assert.equal(await tab.evaluate(`document.querySelector('#slip-payee').textContent`), 'Payee Jamie Cole');
  assert.equal(await tab.evaluate(`document.querySelector('#slip-serial').textContent`), 'Serial ' + issued.serial);
  assert.equal(await tab.evaluate(`document.querySelector('#slip-store').textContent`), 'Store North');
  assert.equal(await tab.evaluate(`document.querySelector('#slip-note').textContent`), 'Pay only at a Free Mason Mail Service store.');
  assert.equal(await tab.evaluate(`getComputedStyle(document.querySelector('#barcode')).fontFamily.includes('Georgia')`), true);
  assert.equal(await tab.evaluate(`document.querySelector('#print-button').textContent`), 'Print');
  assert.equal(filled.payload.includes(issued.serial), true);
  assert.equal(filled.payload.includes('2500 cents'), true);
  assert.equal(filled.payload.includes(created.storeId), true);
  assert.equal(filled.payload.includes(ROUTING), false);
  assert.equal(filled.payload.includes(ACCOUNT), false);
  const png = Buffer.from(filled.src.slice('data:image/png;base64,'.length), 'base64');
  assert.deepEqual(readTestBarcode(png, { routing: ROUTING, account: ACCOUNT }), {
    serial: issued.serial,
    amount: 2500,
    storeId: created.storeId,
    routing: ROUTING,
    account: ACCOUNT,
  });
  const record = await fetch(running.url + '/v1/serials/' + issued.serial, {
    headers: { authorization: `Bearer ${COMPANY}` },
  }).then((response) => response.json());
  assert.equal(record.payeeName, 'Jamie Cole');
  assert.equal(record.sold, true);
  assert.equal(record.unpaid, true);
  assert.equal(record.paid, false);
  assert.equal(record.amount, 2500);

  await tab.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
  const box = await tab.evaluate(`({
    width: Math.ceil(document.documentElement.scrollWidth),
    height: Math.ceil(document.body.scrollHeight)
  })`);
  const shot = await tab.page.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: box.width, height: box.height, scale: 1 },
  });
  writeFileSync(SHOT, Buffer.from(shot.data, 'base64'));
});

test('the cash-out page pays with our account and confirms the serial paid', async (t) => {
  const ledger = await createLedger({ routing: ROUTING, account: ACCOUNT, now: clock(), scryptN: 1024 });
  const running = await startServer({ ledger, companyToken: COMPANY });
  t.after(() => running.close());
  const created = await fetch(running.url + '/v1/stores', {
    method: 'POST',
    headers: { authorization: `Bearer ${COMPANY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'North' }),
  }).then((response) => response.json());
  const issued = await fetch(running.url + '/v1/serials', {
    method: 'POST',
    headers: { authorization: `Bearer ${COMPANY}`, 'content-type': 'application/json' },
    body: '{}',
  }).then((response) => response.json());
  const session = await fetch(running.url + '/v1/sessions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ storeId: created.storeId, password: created.password, terminalId: 'term-1' }),
  }).then((response) => response.json());
  assert.equal((await fetch(running.url + '/v1/sales', {
    method: 'POST',
    headers: { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      storeId: created.storeId,
      terminalId: 'term-1',
      serial: issued.serial,
      amount: 2500,
      payeeName: 'Jamie Cole',
    }),
  })).status, 200);

  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const tab = await connectPage(chrome.port, running.url + '/cash-out');
  t.after(() => {
    tab.pageWs.close();
    tab.browserWs.close();
  });
  const empty = await tab.evaluate(`({
    serial: document.querySelector('#serial').value,
    amount: document.querySelector('#amount').value,
    accountField: document.querySelector('[name=routing], [name=account], #routing, #account')
  })`);
  assert.deepEqual(empty, { serial: '', amount: '', accountField: null });
  assert.equal(await tab.evaluate(`document.querySelector('h1').textContent`), 'Free Mason Mail Service');

  await tab.evaluate(`(async () => {
    document.querySelector('#store-id').value = ${JSON.stringify(created.storeId)};
    document.querySelector('#password').value = ${JSON.stringify(created.password)};
    document.querySelector('#terminal-id').value = 'term-1';
    document.querySelector('#sign-in-button').click();
    await new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (!document.querySelector('#cash-out').hidden) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - started > 4000) {
          clearInterval(timer);
          reject(new Error(document.querySelector('#message').textContent || 'sign in failed'));
        }
      }, 20);
    });
  })()`);
  await tab.evaluate(`(async () => {
    document.querySelector('#scan').value = ${JSON.stringify(['CG1', issued.serial, '2500', created.storeId, ROUTING, ACCOUNT].join('|'))};
    document.querySelector('#scan').dispatchEvent(new Event('input', { bubbles: true }));
    if (document.querySelector('#serial').value !== ${JSON.stringify(issued.serial)} || document.querySelector('#amount').value !== '2500') {
      throw new Error('scan was not read');
    }
    document.querySelector('#check-button').click();
    await new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (document.querySelector('#message').textContent === 'Pay') {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - started > 4000) {
          clearInterval(timer);
          reject(new Error(document.querySelector('#message').textContent || 'check failed'));
        }
      }, 20);
    });
  })()`);
  assert.equal(await tab.evaluate(`document.querySelector('#confirm-button').hidden`), false);
  await tab.evaluate(`(async () => {
    document.querySelector('#confirm-button').click();
    await new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (document.querySelector('#message').textContent === 'Paid in our records') {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - started > 4000) {
          clearInterval(timer);
          reject(new Error(document.querySelector('#message').textContent || 'confirm failed'));
        }
      }, 20);
    });
  })()`);
  const record = await fetch(running.url + '/v1/serials/' + issued.serial, {
    headers: { authorization: `Bearer ${COMPANY}` },
  }).then((response) => response.json());
  assert.equal(record.paid, true);
  assert.equal(record.unpaid, false);
  assert.equal(record.amount, 2500);
});
