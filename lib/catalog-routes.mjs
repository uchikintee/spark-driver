// Server-only HTTP adapter. Use behind a private host or loopback-only server.
import { BlueCartError, createBlueCartCatalog } from './bluecart-catalog.mjs';

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};
const reply = (body, status = 200) => Response.json(body, {status, headers});
const failure = (status, code, message) => reply({error: {code, message}}, status);

let catalog;
function getCatalog() {
  if (!process.env.BLUECART_API_KEY?.trim()) {
    throw new BlueCartError('NOT_CONFIGURED', 'Live retailer lookup is not configured.');
  }
  // Both routes share the cache, in-flight requests and provider budget per process.
  return catalog ||= createBlueCartCatalog({
    env: process.env, cacheTtlMs: 300_000, maxRequestsPerHour: 120, maxCacheEntries: 128,
  });
}

function providerFailure(error) {
  // Never log key-bearing provider URLs, raw responses or fetch exceptions.
  if (error instanceof BlueCartError) {
    const code = error.code;
    const status = ['INVALID_BARCODE', 'INVALID_ITEM_ID', 'INVALID_LOCATION', 'INVALID_QUERY', 'INVALID_SCOPE', 'STORE_REQUIRED'].includes(code) ? 400
      : [
        'BARCODE_UNVERIFIED', 'BARCODE_MISMATCH', 'ITEM_ID_MISMATCH', 'PRODUCT_UNAVAILABLE',
        'STORE_UNCONFIRMED', 'STORE_MISMATCH', 'THIRD_PARTY_OFFER', 'MARKETPLACE_OFFER',
        'PICKUP_UNAVAILABLE', 'OUT_OF_STOCK', 'AVAILABILITY_UNVERIFIED', 'PRICE_UNAVAILABLE', 'MAPPING_UNVERIFIED',
        'LOCATION_UNVERIFIED', 'WRONG_STORE', 'NOT_IN_STORE', 'OFFER_UNVERIFIED',
      ].includes(code) ? 422
      : code === 'BARCODE_NOT_FOUND' ? 404
      : code === 'CREDITS_EXHAUSTED' ? 402
      : ['RATE_LIMITED', 'REQUEST_BUDGET_EXCEEDED'].includes(code) ? 429
      : ['NOT_CONFIGURED', 'PROVIDER_UNAVAILABLE'].includes(code) ? 503
      : ['TIMEOUT', 'ABORTED'].includes(code) ? 504 : 502;
    return failure(status, code, error.message);
  }
  return failure(502, 'LOOKUP_FAILED', 'Retailer lookup could not be completed.');
}

const partnerHosts = new Map([
  ['www.walmart.com', { id: 'walmart', name: 'Walmart' }],
  ['www.homedepot.com', { id: 'homedepot', name: 'Home Depot' }],
  ['www.bestbuy.com', { id: 'bestbuy', name: 'Best Buy' }],
  ['www.cvs.com', { id: 'cvs', name: 'CVS' }],
  ['www.petsmart.com', { id: 'petsmart', name: 'PetSmart' }],
  ['www.tractorsupply.com', { id: 'tractor', name: 'Tractor Supply' }],
  ['www.walgreens.com', { id: 'walgreens', name: 'Walgreens' }],
  ['www.autozone.com', { id: 'autozone', name: 'AutoZone' }],
  ['www.michaels.com', { id: 'michaels', name: 'Michaels' }],
  ['www.flooranddecor.com', { id: 'floor', name: 'Floor & Decor' }],
  ['www.dickssportinggoods.com', { id: 'dicks', name: "Dick's" }],
  ['www.lowes.com', { id: 'lowes', name: "Lowe's" }],
  ['www.acehardware.com', { id: 'ace', name: 'Ace Hardware' }],
  ['www.staples.com', { id: 'staples', name: 'Staples' }],
  ['www.officedepot.com', { id: 'officedepot', name: 'Office Depot' }],
]);

function partnerTarget(raw) {
  let url;
  try { url = new URL(String(raw || '')); }
  catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const partner = partnerHosts.get(url.hostname.toLowerCase());
  if (!partner || url.pathname.length < 2) return null;
  url.hash = '';
  return { url, partner };
}

function slugName(pathname) {
  const part = pathname.split('/').filter(Boolean).at(-1) || 'Item';
  let words = part;
  try { words = decodeURIComponent(part); }
  catch { /* Keep the raw path segment. */ }
  words = words.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').replace(/\b\d{5,}\b/g, '').replace(/\s+/g, ' ').trim();
  return words.slice(0, 140) || 'Item';
}

function metaContent(html, key) {
  const pattern = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, 'i');
  const match = pattern.exec(html);
  return match ? (match[1] || match[2] || '') : '';
}

function plainText(value) {
  return String(value || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim().slice(0, 180);
}

function safeImage(value, page) {
  if (!value) return '';
  try {
    const image = new URL(value, page);
    if (image.protocol !== 'https:') return '';
    return image.href.slice(0, 500);
  } catch { return ''; }
}

async function readPartnerLink(target) {
  const fallback = { name: slugName(target.url.pathname), brand: target.partner.name, image: '', url: target.url.href, retailer: target.partner.name, retailerId: target.partner.id, price: null };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(target.url, {
      redirect: 'manual',
      signal: controller.signal,
      headers: { Accept: 'text/html', 'User-Agent': 'driver-kit-store-link' },
    });
    if (!response.ok || response.status >= 300) return fallback;
    const type = response.headers.get('content-type') || '';
    if (!type.includes('html')) return fallback;
    const reader = response.body?.getReader();
    if (!reader) return fallback;
    const chunks = [];
    let size = 0;
    while (size < 180000) {
      const step = await reader.read();
      if (step.done) break;
      size += step.value.length;
      chunks.push(step.value);
    }
    reader.cancel().catch(() => {});
    const html = new TextDecoder().decode(Buffer.concat(chunks.map(chunk => Buffer.from(chunk))));
    const title = plainText(metaContent(html, 'og:title')) || plainText((html.match(/<title>([^<]+)<\/title>/i) || [])[1]) || fallback.name;
    return { ...fallback, name: title || fallback.name, image: safeImage(metaContent(html, 'og:image'), target.url) };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

export async function handleCatalog(request) {
  const url = new URL(request.url);
  const search = url.pathname === '/api/catalog/search';
  const link = url.pathname === '/api/catalog/link';
  if (!search && !link && url.pathname !== '/api/catalog/lookup') {
    return failure(404, 'NOT_FOUND', 'Unknown catalog route.');
  }
  if (request.method !== 'GET') {
    const response = failure(405, 'METHOD_NOT_ALLOWED', 'Use GET for catalog requests.');
    response.headers.set('Allow', 'GET');
    return response;
  }
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  if ((origin && origin !== url.origin) ||
      (fetchSite && !['same-origin', 'none'].includes(fetchSite))) {
    return failure(403, 'ORIGIN_NOT_ALLOWED', 'Use retailer lookup from this app.');
  }
  if (url.search.length > (link ? 2000 : search ? 1024 : 320)) {
    return failure(400, 'INVALID_QUERY', 'Catalog query is too long.');
  }
  const params = url.searchParams;
  if (link) {
    const target = partnerTarget(params.get('url'));
    if (!target || [...params.keys()].some((key) => key !== 'url')) {
      return failure(400, 'INVALID_QUERY', 'Paste an item link from a Roadie pickup store.');
    }
    return reply({ product: await readPartnerLink(target), provider: 'store-link' });
  }
  const scope = params.get('scope') ?? 'store';
  if (scope !== 'online' && scope !== 'store') {
    return failure(400, 'INVALID_SCOPE', 'Choose website lookup or selected-store lookup.');
  }
  const storeId = params.get('storeId');
  const customerZipcode = params.get('customerZipcode');
  if (!storeId && (scope === 'store' || storeId !== null)) {
    return failure(400, 'STORE_REQUIRED', 'Select a Walmart store before looking up products.');
  }
  if (storeId && !/^[1-9]\d{0,9}$/.test(storeId)) {
    return failure(400, 'INVALID_STORE', 'Select a valid Walmart store.');
  }
  if (customerZipcode !== null && !/^\d{5}$/.test(customerZipcode)) {
    return failure(400, 'INVALID_LOCATION', 'Use a 5-digit ZIP code to search without a store.');
  }
  if (customerZipcode && storeId) {
    return failure(400, 'INVALID_LOCATION', 'Use either a store or a ZIP code, not both.');
  }
  const keys = [...params.keys()];
  const fields = search ? ['q'] : ['barcode','itemId'];
  const allowed = new Set(['scope', 'storeId', 'customerZipcode', ...fields]);
  if (keys.length !== new Set(keys).size || keys.some(k => !allowed.has(k)) ||
      fields.filter(k => params.has(k)).length !== 1) {
    return failure(400, 'INVALID_QUERY', search
      ? 'Provide one product search query, plus the lookup scope and optional store context.'
      : 'Provide exactly one barcode or Walmart itemId, plus the lookup scope and optional store context.');
  }
  const options = {scope, ...(storeId ? {storeId} : {}), ...(customerZipcode ? {customerZipcode} : {}), signal: request.signal};
  try {
    if (search) {
      const query = params.get('q').trim();
      if (query.length < 2 || query.length > 80 || /[\u0000-\u001f\u007f]/.test(query)) {
        return failure(400, 'INVALID_QUERY', 'Enter a product search from 2 to 80 characters.');
      }
      const results = await getCatalog().searchProducts(query, options);
      // Search candidates require a separate detail lookup before addition.
      return reply({...results, provider: 'bluecart', scope});
    }
    const barcode = params.get('barcode');
    const itemId = params.get('itemId');
    if ((barcode !== null && !/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(barcode)) ||
        (itemId !== null && !/^[1-9]\d{0,19}$/.test(itemId))) {
      return failure(400, 'INVALID_QUERY', 'Provide a valid barcode or numeric Walmart itemId.');
    }
    const product = barcode !== null
      ? await getCatalog().lookupBarcode(barcode, options)
      : await getCatalog().lookupItemId(itemId, options);
    return reply({product, provider: 'bluecart', scope});
  } catch (error) {
    return providerFailure(error);
  }
}
