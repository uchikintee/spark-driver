/** Server-only BlueCart product adapter. Importing this module makes no requests. */
if (typeof window !== 'undefined' || typeof document !== 'undefined') {
  throw new Error('BlueCart catalog must run on the server.');
}

const ENDPOINT = 'https://api.bluecartapi.com/request';
const FIVE_MINUTES = 5 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const DOMAIN = 'walmart.com';
const WALMART_SELLER_ID = 'F55CDC31AB754BB68FE0B39041159D63';
const REVIEWED_MAPPINGS = Object.freeze({
  '03606000577138': Object.freeze({ itemId: '206652170', type: 'cerave', evidence: 'Reviewed item mapping; exact model GTIN, CeraVe brand and 8 fl oz Acne Control Cleanser variant' }),
  '00195950823806': Object.freeze({ itemId: '19616916251', type: 'ipad_air', evidence: 'Reviewed item mapping; matching UPC or Apple MH314LL/A, iPad Air M4 11-inch 128GB Wi-Fi Blue variant' })
});

export class BlueCartError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = 'BlueCartError';
    this.code = code;
    // Details are generated here, never a raw provider body, URL or exception.
    if (details) this.details = details;
  }
}

function error(code, message, details) { return new BlueCartError(code, message, details); }
function cancelled() { return error('ABORTED', 'The product request was cancelled.'); }
function plain(value, limit = 300) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const result = String(value).replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit);
  return result || null;
}
function validBarcode(code) {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  let sum = 0;
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) sum += Number(code[i]) * weight;
  return (10 - sum % 10) % 10 === Number(code.at(-1));
}
function requireBarcode(value) {
  const code = typeof value === 'string' ? value.trim().replace(/[\s-]/g, '') : '';
  if (!validBarcode(code)) throw error('INVALID_BARCODE', 'Use a valid 8, 12, 13 or 14-digit barcode string, preserving leading zeros.');
  return code;
}
function itemId(value) {
  const text = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return typeof text === 'string' && /^[1-9]\d{0,19}$/.test(text) ? text : null;
}
function nullableBoolean(value) { return typeof value === 'boolean' ? value : null; }
function httpsUrl(value, validHost, validPath = () => true) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !validHost(url.hostname.toLowerCase()) || !validPath(url.pathname)) return null;
    url.hash = '';
    return url.href;
  } catch { return null; }
}
function walmartUrl(value, validPath) {
  return httpsUrl(value, host => host === DOMAIN || host === 'www.' + DOMAIN, validPath);
}
function imageUrl(value) {
  return httpsUrl(value, host => host === 'walmartimages.com' || host.endsWith('.walmartimages.com'));
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function toCents(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const cents = Math.round((value + Number.EPSILON) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}
function timestamp(value) {
  if (typeof value !== 'string') return null;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) ? new Date(milliseconds).toISOString() : null;
}
function requestedScope(options) {
  const scope = options.scope ?? 'store';
  if (!['online', 'store'].includes(scope)) throw error('INVALID_SCOPE', 'Choose website lookup or selected-store lookup.');
  return scope;
}
function requestedZip(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{5}$/.test(value)) throw error('INVALID_LOCATION', 'Use a 5-digit ZIP code to search without a store.');
  return value;
}
function requestedLocation(options, scope) {
  const { storeId = null, customerZipcode = null } = options;
  if (scope === 'online') {
    if (storeId !== null && (typeof storeId !== 'string' || !/^[1-9]\d{0,9}$/.test(storeId))) throw error('INVALID_LOCATION', 'Store ID must be a numeric string.');
    return { storeId: null, customerZipcode: requestedZip(customerZipcode) };
  }
  if (storeId === null || storeId === '') throw error('STORE_REQUIRED', 'Select a Walmart store before searching or scanning.');
  if (typeof storeId !== 'string' || !/^[1-9]\d{0,9}$/.test(storeId)) throw error('INVALID_LOCATION', 'Store ID must be a numeric string.');
  if (customerZipcode !== null && customerZipcode !== '') throw error('INVALID_LOCATION', 'Use the selected store ID, not a ZIP-code location.');
  return { storeId, customerZipcode: null };
}
function nearbyStores(body) {
  const list = Array.isArray(body?.location_info?.store) ? body.location_info.store : [];
  const stores = [];
  for (const store of list.slice(0, 8)) {
    const id = itemId(store?.id);
    if (!id) continue;
    const address = store.address && typeof store.address === 'object' ? store.address : {};
    const line = [plain(address.street, 120), plain(address.city, 80), plain(address.state, 20), plain(address.zipcode, 12)].filter(Boolean).join(', ');
    stores.push({ id, name: plain(store.name, 120) || ('Walmart #' + id), address: line });
  }
  return stores;
}
function stockCount(value) {
  const level = value?.stock_level;
  return Number.isInteger(level) && level >= 0 && level <= 10000000 ? level : null;
}

function requireProviderSuccess(body, request) {
  if (body?.request_info?.success === true) return;
  // Interpret only the observed, explicit provider messages. Never expose them.
  // An upstream HTTP 404 describes the API endpoint, not a missing product.
  if (body?.request_info?.success === false) {
    const message = typeof body.request_info.message === 'string' ? body.request_info.message.trim() : '';
    const missing = /^The GTIN\/ISBN\/UPC\/EAN (['"])(\d{8}|\d{12}|\d{13}|\d{14})\1 was not found on walmart\.com\.$/.exec(message);
    if (request?.kind === 'barcode' && missing && validBarcode(missing[2]) && missing[2].padStart(14, '0') === request.value.padStart(14, '0')) {
      throw error('BARCODE_NOT_FOUND', 'This barcode was not found in the provider catalog. Store availability has not been determined.');
    }
    if (message.startsWith('BlueCart API was unable to fulfil your request at this time,') && message.endsWith('(HF)')) {
      throw error('PROVIDER_UNAVAILABLE', 'The store-data provider is temporarily unavailable. Store availability could not be checked.');
    }
  }
  throw error('PROVIDER_ERROR', 'Walmart store availability could not be checked. Please try again later.');
}
function requireStore(body, requestedStoreId) {
  const returnedStoreId = itemId(body.location_info?.store_id);
  if (!returnedStoreId) throw error('STORE_UNCONFIRMED', 'The provider did not confirm the selected Walmart store.');
  if (returnedStoreId !== requestedStoreId) throw error('STORE_MISMATCH', 'The provider returned a different Walmart store. No offer was accepted.');
  return returnedStoreId;
}
function isWalmartSeller(seller) {
  return plain(seller?.id, 80) === WALMART_SELLER_ID && ['walmart.com', 'walmart'].includes((plain(seller?.name, 160) || '').toLowerCase());
}
function marketplaceValue(flags) {
  if (flags.some(value => value === true)) return true;
  return flags.some(value => value === false) ? false : null;
}
function requireLocalOffer({ seller, pickup, inStock, preorder, marketplaceFlags, price }) {
  if (!isWalmartSeller(seller)) throw error('THIRD_PARTY_OFFER', 'This offer is not confirmed as sold by Walmart.');
  const suppliedFlags = marketplaceFlags.filter(value => value !== undefined);
  if (suppliedFlags.some(value => value !== false)) throw error('MARKETPLACE_OFFER', 'Marketplace offers are excluded from this store catalog.');
  if (inStock === false || preorder === true) throw error('OUT_OF_STOCK', 'The provider reports this item out of stock or preorder-only at the selected Walmart store.');
  if (pickup === false) throw error('PICKUP_UNAVAILABLE', 'The provider reports pickup unavailable at the selected Walmart store.');
  if (inStock !== true || pickup !== true) throw error('AVAILABILITY_UNVERIFIED', 'The provider did not confirm stock and pickup availability at the selected Walmart store.');
  const priceCents = toCents(price);
  if (priceCents === null || priceCents <= 0) throw error('PRICE_UNAVAILABLE', 'A valid price for this Walmart pickup offer was not supplied.');
  return { priceCents, isMarketplace: suppliedFlags.length ? false : null };
}
function productSize(product) {
  const specification = Array.isArray(product.specifications) ? product.specifications.find(spec => spec && /^(?:size|capacity|storage capacity|net content)$/i.test(plain(spec.name) || '')) : null;
  return plain(product.size, 100) || plain(specification?.value, 100) || '';
}
function requireReviewedMapping(product, requestedBarcode, returnedItemId, upc, mapping) {
  if (!mapping || returnedItemId !== mapping.itemId || REVIEWED_MAPPINGS[requestedBarcode.padStart(14, '0')] !== mapping) throw error('MAPPING_UNVERIFIED', 'The reviewed item mapping did not match this product.');
  if (mapping.type === 'ipad_air') {
    const brandMatches = (plain(product.brand) || '').toLowerCase() === 'apple';
    const title = plain(product.title) || '';
    if (!brandMatches || !/\bipad\s+air\b/i.test(title)) throw error('MAPPING_UNVERIFIED', 'The reviewed iPad identity did not match this product.');
    if (upc && upc.padStart(14, '0') === requestedBarcode.padStart(14, '0')) return;
    const specs = Array.isArray(product.specifications) ? product.specifications : [];
    const parts = [product.model, ...specs.filter(spec => /^(?:manufacturer(?:'s)? part number|part number|model number|model)$/i.test(plain(spec?.name) || '')).map(spec => spec.value)];
    const exactPart = parts.some(value => typeof value === 'string' && ['MH314LL/A', 'MH314LLA'].includes(value.replace(/\s/g, '').toUpperCase()));
    const attributes = [title, ...specs.map(spec => plain(spec?.value) || '')].join(' ');
    if (!exactPart || !/\bM4\b/i.test(attributes) || !/\b11(?:[\s-]*(?:inch|inches|in)\b|\s*["″])/i.test(attributes) || !/\b128\s*GB\b/i.test(attributes) || !/\bwi[\s-]?fi\b/i.test(attributes) || /\b(?:cellular|5g|lte)\b/i.test(attributes) || !/\bblue\b/i.test(attributes)) {
      throw error('MAPPING_UNVERIFIED', 'The reviewed iPad part number and exact variant could not be confirmed.');
    }
    return;
  }
  const model = typeof product.model === 'string' ? product.model.trim().replace(/[\s-]/g, '') : '';
  const size = productSize(product).toLowerCase().replace(/[.\s]/g, '');
  if (!validBarcode(model) || model.padStart(14, '0') !== requestedBarcode.padStart(14, '0') || (plain(product.brand) || '').toLowerCase() !== 'cerave' || !/^(?:8floz|8fluidounces)$/.test(size) || !/acne\s+control/i.test(product.title || '') || !/cleanser/i.test(product.title || '')) {
    throw error('MAPPING_UNVERIFIED', 'The reviewed barcode mapping did not match the expected product model, brand and size.');
  }
}
function conditionFrom(product, buybox) {
  // No documented dedicated condition field exists. Accept only explicit evidence;
  // never infer from a title or broad names such as "Pet Food Condition".
  for (const [value, source] of [[buybox.condition, 'buybox_winner.condition'], [product.condition, 'product.condition']]) {
    if (typeof value === 'string' && plain(value, 120)) return { value: plain(value, 120), source };
  }
  if (Array.isArray(product.specifications)) {
    const entry = product.specifications.find(spec => spec && /^(?:condition|product condition)$/i.test(plain(spec.name) || '') && typeof spec.value === 'string' && plain(spec.value, 120));
    if (entry) return { value: plain(entry.value, 120), source: 'product.specifications.' + plain(entry.name, 120) };
  }
  return { value: null, source: null };
}

function normalize(body, request, fetchedAt) {
  requireProviderSuccess(body, request);
  const online = request.scope === 'online';
  const verifiedStoreId = online ? null : requireStore(body, request.location.storeId);
  const product = body.product;
  if (!product || typeof product !== 'object' || Array.isArray(product)) throw error('PRODUCT_UNAVAILABLE', 'BlueCart did not return a usable product.');
  const returnedItemId = itemId(product.item_id);
  const name = plain(product.title);
  if (!returnedItemId || !name) throw error('INVALID_RESPONSE', 'The product response is missing its item ID or name.');
  if (request.kind === 'itemId' && returnedItemId !== request.value) throw error('ITEM_ID_MISMATCH', 'Walmart returned a different item. No offer was accepted.');

  const warnings = [];
  // Do not coerce numeric UPCs: that could hide a discarded leading zero.
  const reportedBarcode = typeof product.upc === 'string' ? product.upc.trim().replace(/[\s-]/g, '') : null;
  const upc = reportedBarcode && validBarcode(reportedBarcode) ? reportedBarcode : null;
  let barcodeMatch = 'not_requested';
  if (request.kind === 'barcode' || request.kind === 'reviewed_mapping') {
    if (upc && upc.padStart(14, '0') !== request.value.padStart(14, '0')) throw error('BARCODE_MISMATCH', 'Walmart returned a different barcode. No offer was accepted.');
    barcodeMatch = upc ? 'verified' : 'not_returned';
    if (request.kind === 'reviewed_mapping') requireReviewedMapping(product, request.value, returnedItemId, upc, request.mapping);
    else if (!upc) throw error('BARCODE_UNVERIFIED', 'The provider did not supply a valid barcode for this match. Use its Walmart item link to review the exact variant.', { unverifiedMatch: true, itemId: returnedItemId });
  }
  const buybox = product.buybox_winner && typeof product.buybox_winner === 'object' ? product.buybox_winner : {};
  const marketplaceFlags = [product.is_marketplace_item, product.offers?.is_marketplace_item, buybox.is_marketplace_item];
  const observedPriceCents = toCents(buybox.price);
  const { priceCents, isMarketplace } = online
    ? { priceCents: observedPriceCents !== null && observedPriceCents > 0 ? observedPriceCents : null, isMarketplace: marketplaceValue(marketplaceFlags) }
    : requireLocalOffer({ seller: buybox.seller, pickup: buybox.fulfillment?.pickup, inStock: buybox.availability?.in_stock, preorder: buybox.availability?.preorder, marketplaceFlags, price: buybox.price });
  if (online && priceCents === null) warnings.push('The website did not supply a current price. This item can be added with its price pending.');
  const sourceUrl = walmartUrl(product.link, path => /^\/ip\/(?:[^/]+\/)?[1-9]\d*\/?$/.test(path) && path.replace(/\/$/, '').split('/').at(-1) === returnedItemId)
    || `https://www.walmart.com/ip/${returnedItemId}`;
  const condition = conditionFrom(product, buybox);
  const fulfillment = buybox.fulfillment || {};
  const location = body.location_info || {};
  const returnedStoreId = online ? itemId(location.store_id) : verifiedStoreId;
  const returnedZipcode = plain(location.zipcode || fulfillment.zipcode, 20);
  const locationMatch = online ? 'not_requested' : 'verified';
  const size = productSize(product);
  const seller = { id: plain(buybox.seller?.id, 80), name: plain(buybox.seller?.name, 160), url: walmartUrl(buybox.seller?.link, path => /^\/seller\//.test(path)) };
  const locationNote = online ? 'Walmart website listing; local store availability has not been checked.' : 'Pickup at Walmart store ' + returnedStoreId + (returnedZipcode ? '; ZIP ' + returnedZipcode : '') + '. Confirm the shelf price in store.';
  const isBarcodeRequest = request.kind === 'barcode' || request.kind === 'reviewed_mapping';
  const fulfillmentDetails = { pickup: nullableBoolean(fulfillment.pickup), deliveryFromStore: nullableBoolean(fulfillment.delivery_from_store), shipping: nullableBoolean(fulfillment.shipping), message: plain(fulfillment.pickup_message || fulfillment.message || fulfillment.shipping_message, 300) };

  return {
    provider: 'BlueCart', retailer: 'Walmart', walmartDomain: DOMAIN, scope: online ? 'online' : 'store',
    itemId: returnedItemId, productId: plain(product.product_id, 80), itemNumber: plain(product.item_number, 80),
    code: upc || 'wmitem-' + returnedItemId, upc, requestedBarcode: isBarcodeRequest ? request.value : null,
    name, brand: plain(product.brand, 160) || '', size, model: plain(product.model, 160),
    image: imageUrl(product.main_image?.link) || '', source: online ? 'BlueCart · Walmart website' : 'BlueCart · Walmart store pickup', sourceUrl, external: true,
    specifications: Array.isArray(product.specifications) ? product.specifications.slice(0, 40).filter(spec => spec && plain(spec.name) && plain(spec.value)).map(spec => ({ name: plain(spec.name, 120), value: plain(spec.value, 300) })) : [],
    match: { method: request.kind, barcode: barcodeMatch, itemId: ['itemId', 'reviewed_mapping'].includes(request.kind) ? 'verified' : 'not_requested', ...(request.kind === 'reviewed_mapping' ? { evidence: request.mapping.evidence } : {}) },
    unverifiedMatch: isBarcodeRequest && !upc,
    requiresItemVerification: false,
    offerId: plain(buybox.id, 120), priceCents, wasPriceCents: toCents(buybox.was_price),
    currency: 'USD', currencyBasis: 'walmart.com market', currencySymbol: plain(buybox.currency_symbol, 5),
    priceContext: online ? 'Walmart website offer; seller, shipping and availability are listing-specific' : 'Walmart pickup offer at the selected store; confirm the shelf price in store',
    seller,
    condition: condition.value, conditionSource: condition.source,
    availability: { inStock: nullableBoolean(buybox.availability?.in_stock), preorder: nullableBoolean(buybox.availability?.preorder), description: plain(buybox.availability?.raw, 160) },
    fulfillment: fulfillmentDetails,
    location: { requested: { ...request.location }, returned: { storeId: returnedStoreId, zipcode: returnedZipcode, city: plain(location.city, 100), state: plain(location.state, 100) }, match: locationMatch },
    fetchedAt, providerProcessedAt: timestamp(body.request_metadata?.processed_at), warnings,
    retailerOffer: {
      retailer: 'Walmart', itemId: returnedItemId, url: sourceUrl,
      priceCents, currency: 'USD', priceKind: online ? 'live-online' : 'live-localpickup', checkedOn: fetchedAt.slice(0, 10), fetchedAt,
      locationNote, live: true, seller, condition: condition.value, fulfillment: fulfillmentDetails,
      storeId: verifiedStoreId, eligible: true, pricePending: priceCents === null, storeVerified: !online, walmartSeller: isWalmartSeller(buybox.seller), pickup: nullableBoolean(fulfillment.pickup), inStock: nullableBoolean(buybox.availability?.in_stock), isMarketplace,
      requiresItemVerification: false
    }
  };
}

function normalizeSearch(body, request, fetchedAt) {
  requireProviderSuccess(body, request);
  const online = request.scope === 'online';
  if (!online) requireStore(body, request.location.storeId);
  if (!Array.isArray(body.search_results)) throw error('INVALID_RESPONSE', 'The provider did not return usable store search results.');
  const products = [];
  const seen = new Set();
  let excluded = 0;
  for (const entry of body.search_results.slice(0, 80)) {
    try {
      if (!entry || (!online && entry.offers?.is_marketplace_item === true)) throw error('MARKETPLACE_OFFER', 'Marketplace status is not confirmed.');
      const primary = entry.offers?.primary || {};
      const inventory = entry.inventory || {};
      const fulfillment = { ...(entry.fulfillment || {}) };
      if (!online && fulfillment.pickup == null && inventory.in_stock === true) fulfillment.pickup = true;
      const product = entry.product || {};
      const id = itemId(product.item_id);
      if (!id) throw error('INVALID_RESPONSE', 'Missing search item ID.');
      const normalized = normalize({ request_info: { success: true }, request_metadata: body.request_metadata, location_info: body.location_info, product: {
        ...product, main_image: { link: typeof product.main_image === 'string' ? product.main_image : product.main_image?.link },
        is_marketplace_item: entry.offers?.is_marketplace_item,
        buybox_winner: { ...primary, availability: inventory, fulfillment }
      } }, { kind: 'itemId', value: id, location: request.location, scope: request.scope }, fetchedAt);
      if (seen.has(id)) continue;
      seen.add(id);
      // Search prices can represent a different/minimum variant. Every selected
      // candidate must pass a fresh detail lookup before it can be added.
      normalized.candidate = true;
      normalized.requiresItemVerification = true;
      normalized.match = { method: 'search_candidate', barcode: 'not_requested', itemId: 'not_verified' };
      normalized.retailerOffer.eligible = false;
      normalized.retailerOffer.requiresItemVerification = true;
      normalized.retailerOffer.isMinimumVariantPrice = nullableBoolean(primary.is_minimum_price_for_variant);
      normalized.stockLevel = stockCount(entry.inventory);
      products.push(normalized);
    } catch (cause) {
      if (!(cause instanceof BlueCartError)) throw cause;
      excluded++;
    }
  }
  const warnings = excluded ? [online ? `${excluded} result(s) excluded because their Walmart item identity could not be confirmed.` : `${excluded} result(s) excluded because Walmart seller, store pickup, stock or price could not be confirmed.`] : [];
  if (body.search_results.length > 80) warnings.push('Only the first 80 returned candidates were checked.');
  return { products, nearbyStores: online ? nearbyStores(body) : [], warnings, scope: request.scope, storeId: request.location.storeId, fetchedAt };
}

function waitFor(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(cancelled());
  return new Promise((resolve, reject) => {
    const onAbort = () => { cleanup(); reject(cancelled()); };
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(value => { cleanup(); resolve(value); }, cause => { cleanup(); reject(cause); });
  });
}

/** Each instance owns its cache and conservative request budget. No global fetch at import. */
export function createBlueCartCatalog({ env = typeof process !== 'undefined' ? process.env : {}, fetchImpl = globalThis.fetch, now = Date.now, timeoutMs = 25000, cacheTtlMs = FIVE_MINUTES, maxRequestsPerHour = 20, maxCacheEntries = 128 } = {}) {
  if (typeof fetchImpl !== 'function') throw error('CONFIGURATION_ERROR', 'Node 18+ or a compatible server fetch implementation is required.');
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isFinite(cacheTtlMs) || cacheTtlMs < 0 || !Number.isInteger(maxRequestsPerHour) || maxRequestsPerHour < 1 || !Number.isInteger(maxCacheEntries) || maxCacheEntries < 1) throw error('CONFIGURATION_ERROR', 'Invalid server adapter limits.');
  const cache = new Map();
  const inFlight = new Map();
  let requestTimes = [];

  async function requestProduct(request) {
    const key = typeof env.BLUECART_API_KEY === 'string' ? env.BLUECART_API_KEY.trim() : '';
    if (!key) throw error('NOT_CONFIGURED', 'The server needs a BlueCart API key.');
    requestTimes = requestTimes.filter(time => time > now() - HOUR);
    if (requestTimes.length >= maxRequestsPerHour) throw error('REQUEST_BUDGET_EXCEEDED', 'The local BlueCart request budget was reached. Try again later.');
    requestTimes.push(now());
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({ api_key: key, type: request.kind === 'search' ? 'search' : 'product', walmart_domain: DOMAIN });
    if (request.scope === 'store') url.searchParams.set('store_id', request.location.storeId);
    if (request.location.customerZipcode) url.searchParams.set('customer_zipcode', request.location.customerZipcode);
    if (request.kind === 'search') {
      url.searchParams.set('search_term', request.value);
      if (request.scope === 'store') url.searchParams.set('delivery_type', 'pickup');
    } else url.searchParams.set(request.kind === 'barcode' ? 'gtin' : 'item_id', request.kind === 'reviewed_mapping' ? request.mapping.itemId : request.value);
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      // BlueCart requires a query key. Never log this URL or follow redirects with it.
      const response = await fetchImpl(url, { method: 'GET', redirect: 'manual', credentials: 'omit', headers: { Accept: 'application/json' }, signal: controller.signal });
      // Workers on this compatibility date accept manual redirects, not error.
      // Reject every redirect before reading its body; never forward the query key.
      if (response.status >= 300 && response.status < 400) {
        throw error('REDIRECT_BLOCKED', 'The provider returned a redirect. No follow-up request was made.');
      }
      if (!response.ok) {
        const code = response.status === 402 ? 'CREDITS_EXHAUSTED' : response.status === 429 ? 'RATE_LIMITED' : [401, 403].includes(response.status) ? 'AUTHENTICATION_FAILED' : response.status === 404 ? 'PROVIDER_ERROR' : 'PROVIDER_UNAVAILABLE';
        throw error(code, response.status === 402 ? 'The product catalog has no lookup credits left, so new item searches cannot run.' : 'The BlueCart service could not complete the request.', { status: response.status });
      }
      const text = await response.text();
      if (text.length > 2_000_000) throw error('INVALID_RESPONSE', 'The provider response was too large.');
      let body;
      try { body = JSON.parse(text); } catch { throw error('INVALID_RESPONSE', 'The provider returned an unreadable response.'); }
      return (request.kind === 'search' ? normalizeSearch : normalize)(body, request, new Date(now()).toISOString());
    } catch (cause) {
      if (timedOut) throw error('TIMEOUT', 'The BlueCart request took too long.');
      if (cause instanceof BlueCartError) throw cause;
      // Fetch errors may contain the key-bearing URL. Never expose or attach cause.
      throw error('NETWORK_ERROR', 'The server could not reach BlueCart.');
    } finally { clearTimeout(timer); }
  }

  async function lookup(kind, value, options = {}) {
    if (options.signal?.aborted) throw cancelled();
    const normalizedValue = kind === 'barcode' ? requireBarcode(value) : kind === 'search' ? plain(value, 120) : itemId(value);
    if (kind === 'search' && (typeof value !== 'string' || !normalizedValue || normalizedValue.length < 2 || value.length > 120)) throw error('INVALID_QUERY', 'Enter between 2 and 120 characters to search the selected Walmart store.');
    if (!normalizedValue) throw error('INVALID_ITEM_ID', 'Use a valid Walmart item ID.');
    const scope = requestedScope(options);
    const location = requestedLocation(options, scope);
    const cacheKey = JSON.stringify([scope, kind, kind === 'barcode' ? normalizedValue.padStart(14, '0') : kind === 'search' ? normalizedValue.toLowerCase() : normalizedValue, location.storeId, location.customerZipcode]);
    const entry = cache.get(cacheKey);
    const deliver = value => ({ ...clone(value), requestedStoreContext: scope === 'online' ? options.storeId || null : location.storeId, ...(kind === 'search' ? {} : { requestedBarcode: kind === 'barcode' ? normalizedValue : null }) });
    if (entry && entry.expires > now()) return deliver(entry.value);
    if (entry) cache.delete(cacheKey);
    let pending = inFlight.get(cacheKey);
    if (!pending) {
      const mapping = kind === 'barcode' ? REVIEWED_MAPPINGS[normalizedValue.padStart(14, '0')] : null;
      const requestKind = mapping ? 'reviewed_mapping' : kind;
      pending = requestProduct({ kind: requestKind, value: normalizedValue, location, scope, mapping }).then(result => {
        cache.set(cacheKey, { expires: now() + cacheTtlMs, value: result });
        while (cache.size > maxCacheEntries) cache.delete(cache.keys().next().value);
        return result;
      }).finally(() => inFlight.delete(cacheKey));
      inFlight.set(cacheKey, pending);
    }
    // Caller cancellation stops delivery, while the shared paid request may complete
    // and populate cache for another caller instead of triggering a repeat charge.
    return deliver(await waitFor(pending, options.signal));
  }
  return Object.freeze({
    lookupBarcode: (code, options) => lookup('barcode', code, options),
    lookupItemId: (id, options) => lookup('itemId', id, options),
    searchProducts: (query, options) => lookup('search', query, options)
  });
}

let defaultCatalog;
function catalog() { return defaultCatalog ||= createBlueCartCatalog(); }
export const lookupBarcode = (code, options) => catalog().lookupBarcode(code, options);
export const lookupItemId = (id, options) => catalog().lookupItemId(id, options);
export const searchProducts = (query, options) => catalog().searchProducts(query, options);
