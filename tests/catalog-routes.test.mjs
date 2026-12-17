import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCatalog } from '../lib/catalog-routes.mjs';

const request = (path, init) => new Request('http://localhost:3000/api/catalog/' + path, init);
async function expectError(req, status, code) {
  const response = await handleCatalog(req);
  assert.equal(response.status, status);
  assert.equal((await response.json()).error.code, code);
}

test('catalog routes reject foreign origins, unknown endpoints, wrong methods and ambiguous queries', async () => {
  const url = 'lookup?scope=online&itemId=123';
  await expectError(request(url, {headers: {origin:'https://example.invalid'}}), 403, 'ORIGIN_NOT_ALLOWED');
  await expectError(request(url, {headers: {'sec-fetch-site':'cross-site'}}), 403, 'ORIGIN_NOT_ALLOWED');
  await expectError(request('missing'), 404, 'NOT_FOUND');
  await expectError(request(url, {method:'POST'}), 405, 'METHOD_NOT_ALLOWED');
  await expectError(request('lookup?itemId=123'), 400, 'STORE_REQUIRED');
  await expectError(request('lookup?itemId=123&storeId=x'), 400, 'INVALID_STORE');
  await expectError(request(url + '&itemId=234'), 400, 'INVALID_QUERY');
  await expectError(request(url + '&barcode=12345678'), 400, 'INVALID_QUERY');
  await expectError(request('search?scope=online&q=x'), 400, 'INVALID_QUERY');
  await expectError(request('search?scope=online&q=soap&itemId=1'), 400, 'INVALID_QUERY');
});

test('partner item links are limited to Roadie pickup stores', async (t) => {
  await expectError(request('link?url=' + encodeURIComponent('http://www.homedepot.com/p/hammer')), 400, 'INVALID_QUERY');
  await expectError(request('link?url=' + encodeURIComponent('https://evil.example/p/hammer')), 400, 'INVALID_QUERY');
  t.mock.method(globalThis, 'fetch', async () => new Response('<html><meta property="og:title" content="HDX Hammer"><title>ignored</title></html>', { headers: { 'content-type': 'text/html' } }));
  const response = await handleCatalog(request('link?url=' + encodeURIComponent('https://www.homedepot.com/p/HDX-Hammer/123')));
  assert.equal(response.status, 200);
  const { product, provider } = await response.json();
  assert.equal(provider, 'store-link');
  assert.equal(product.retailer, 'Home Depot');
  assert.equal(product.name, 'HDX Hammer');
});

test('catalog uses server configuration, validates the actual product and caches equivalent lookups', async t => {
  const previous = process.env.BLUECART_API_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.BLUECART_API_KEY;
    else process.env.BLUECART_API_KEY = previous;
  });
  delete process.env.BLUECART_API_KEY;
  const item = {item_id:'123',title:'Pantry item',upc:'012345678905',buybox_winner:{price:3.25}};
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    requests++;
    const query = url.searchParams;
    if (query.get('type') === 'search') {
      return Response.json({request_info:{success:true}, search_results:[{product:item, offers:{primary:{price:2}}}]});
    }
    if (query.get('item_id') === '999') throw new Error('private provider error');
    return Response.json({request_info:{success:true}, product:item, location_info:{store_id:'88'}});
  });
  const url = 'lookup?scope=online&barcode=012345678905';
  await expectError(request(url), 503, 'NOT_CONFIGURED');
  assert.equal(requests, 0);
  process.env.BLUECART_API_KEY = 'offline-fixture';
  const response = await handleCatalog(request(url));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const {product} = await response.json();
  assert.equal(product.priceCents, 325);
  assert.equal(product.match.barcode, 'verified');
  assert.equal(product.requestedBarcode, item.upc);
  assert.equal(product.retailerOffer.storeVerified, false);
  const equivalent = await handleCatalog(request('lookup?scope=online&barcode=00012345678905'));
  assert.equal((await equivalent.json()).product.requestedBarcode, '00012345678905');
  assert.equal(requests, 1);
  await expectError(request('lookup?scope=online&barcode=4006381333931'), 422, 'BARCODE_MISMATCH');
  await expectError(request('lookup?scope=store&storeId=100&itemId=123'), 422, 'STORE_MISMATCH');
  const result = await handleCatalog(request('search?scope=online&q=pantry'));
  const {products} = await result.json();
  assert.equal(products[0].requiresItemVerification, true);
  assert.equal(products[0].retailerOffer.eligible, false);
  const failed = await handleCatalog(request('lookup?scope=online&itemId=999'));
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text(), /private provider error|offline-fixture/);
});
