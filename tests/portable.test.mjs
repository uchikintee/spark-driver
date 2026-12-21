import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { makeServer } from '../server.mjs';
import { runInNewContext } from 'node:vm';

test('portable host serves every UI dependency, the store file and iPhone images while keeping source and secrets private', async t => {
  const server = makeServer().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server,'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const read = url => fetch(new URL(url, origin));
  const page = await read('/');
  assert.equal(page.status,200);
  const html = await page.text();
  const manifest = await (await read('/manifest.webmanifest')).json();
  const paths = [...Array.from(html.matchAll(/<(?:link|script)\b[^>]*\b(?:src|href)="([^"]+)"/g), m=>m[1]),...manifest.icons.map(i=>i.src),'/assets/zxing-browser.min.js','/assets/barcodes.html'];
  for (const path of paths) {
    const asset = await read(path);
    assert.equal(asset.status,200,path);
    assert.ok((await asset.arrayBuffer()).byteLength>0,path);
  }
  const stores = await (await read('/assets/walmart-stores.json')).json();
  assert.ok(stores.some(s=>String(s.store_id)==='768'&&s.address.includes('Fry')));
  const clubs = await (await read('/assets/sams-club-stores.json')).json();
  assert.ok(clubs.some(s=>String(s.store_id)==='4801'&&s.address.includes('Riverview')));
  for (const path of ['/server.mjs','/.env','/.env.example','/lib/bluecart-catalog.mjs','/tests/portable.test.mjs','/package.json']) {
    assert.equal((await read(path)).status,404,path);
  }
  delete process.env.BLUECART_API_KEY;
  const noKey = await read('/api/catalog/lookup?scope=online&barcode=3606000577138');
  assert.equal(noKey.status,503);
  assert.equal((await noKey.json()).error.code,'NOT_CONFIGURED');
  const window = {sessionStorage:{getItem(){},setItem(){}}};
  const catalogJS = await (await read('/assets/catalog-data.js')).text();
  runInNewContext(catalogJS,{window,URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:read});
  const item = window.CatalogData.identify('3606000577138');
  assert.match(item.name,/CeraVe/);
  assert.equal(item.price,null);
  assert.equal(item.pricePending,true);
});
