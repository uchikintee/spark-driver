/* Walmart website catalog. Adding an exact item identity is separate from a current quoted price.
 * OpenFacts contributors: database ODbL, individual contents DbCL, images CC BY-SA.
 * Retailer data has separate source attribution. Provider credentials stay on the server. */
(function (global) {
  'use strict';
  const CACHE_KEY = 'driver-kit:openfacts-catalog:v1';
  const MAX_CACHE = 80;
  const HOUR = 60 * 60 * 1000;
  const FIELDS = 'code,product_name,brands,quantity,image_front_url,product_type,url';
  const PROVIDERS = [
    { host: 'world.openbeautyfacts.org', name: 'Open Beauty Facts', family: 'openbeautyfacts.org' },
    { host: 'world.openfoodfacts.org', name: 'Open Food Facts', family: 'openfoodfacts.org' },
    { host: 'world.openproductsfacts.org', name: 'Open Products Facts', family: 'openproductsfacts.org' }
  ];
  const FAMILIES = [
    ...PROVIDERS,
    { host: 'world.openpetfoodfacts.org', name: 'Open Pet Food Facts', family: 'openpetfoodfacts.org' }
  ];
  let cache = new Map();
  try {
    const saved = JSON.parse(global.sessionStorage.getItem(CACHE_KEY) || '[]');
    if (Array.isArray(saved)) cache = new Map(saved.filter(entry => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && entry[1] && entry[1].expires > Date.now()).slice(-MAX_CACHE));
  } catch (_) { /* Private browsing or a full storage quota may disable caching. */ }

  // Reviewed identities can be saved as Walmart items; they never provide a quoted price or stock.
  const REVIEWED_IDENTITIES = [
    {
      code: '195950823806', name: 'Apple iPad Air M4 11-inch Wi-Fi 128GB — Blue',
      brand: 'Apple', size: '11-inch · 128GB · Wi-Fi · Blue', model: 'MH314LL/A',
      image: 'https://content.abt.com/image.php/8ea167a996e399b83cb2a38b9cbd2cff?canvas=&ck=2&height=600&image=%2Fimages%2Fproducts%2FBDP_Images%2Fapple-ipad-air-m4-blue-front.jpg&width=650',
      walmartItemId: '19616916251', walmartUrl: 'https://www.walmart.com/ip/19616916251',
      source: 'Abt product details',
      sourceUrl: 'https://www.abt.com/Apple-iPad-Air-M4-11-Inch-128GB-Wi-Fi-in-Blue-MH314LLA/p/240089.html',
      identitySources: [
        { label: 'Abt: product, Apple part number and UPC', url: 'https://www.abt.com/Apple-iPad-Air-M4-11-Inch-128GB-Wi-Fi-in-Blue-MH314LLA/p/240089.html' },
        { label: 'Matching Walmart item', url: 'https://www.walmart.com/ip/19616916251' }
      ], identityCheckedOn: '2026-12-11'
    },
    {
      code: '3606000577138', name: 'CeraVe Acne Control Cleanser — 8 fl oz',
      brand: 'CeraVe', size: '8 fl oz', model: '',
      walmartItemId: '206652170', walmartUrl: 'https://www.walmart.com/ip/206652170',
      source: 'Open Beauty Facts product details',
      sourceUrl: 'https://world.openbeautyfacts.org/product/3606000577138',
      identitySources: [
        { label: 'Open Beauty Facts: barcode and product identity', url: 'https://world.openbeautyfacts.org/product/3606000577138' },
        { label: 'Matching Walmart item', url: 'https://www.walmart.com/ip/206652170' }
      ], identityCheckedOn: '2026-12-11'
    }
  ];
  function pendingOffer(itemId, url) {
    return { retailer:'Walmart', itemId, url, priceCents:null, currency:'USD', priceKind:'pending-online', live:false, eligible:true, pricePending:true, storeId:null, storeVerified:false };
  }
  function identityCopy(record) {
    return record ? { ...JSON.parse(JSON.stringify(record)), image:record.image || '', sourceType:'reviewed', external:true, scope:'online', identificationOnly:true, identityVerified:true, price:null, pricePending:true, retailerOffer:pendingOffer(record.walmartItemId, record.walmartUrl) } : null;
  }
  function reference(itemId, url) {
    if (!/^[1-9]\d{0,19}$/.test(String(itemId))) return null;
    const listing = walmartUrl(url || 'https://www.walmart.com/ip/' + itemId);
    if (!listing || listing.itemId !== String(itemId)) return null;
    const canonical = 'https://www.walmart.com/ip/' + itemId;
    return { code:'wmitem-' + itemId, name:'Walmart item #' + itemId, brand:'', size:'', model:'', image:'',
      walmartItemId:String(itemId), walmartUrl:canonical, source:'Walmart item link', sourceUrl:canonical,
      sourceType:'reference', external:true, scope:'online', referenceOnly:true, identityVerified:false,
      identificationOnly:true, price:null, pricePending:true, retailerOffer:pendingOffer(String(itemId), canonical) };
  }
  function identify(value) {
    let explicitItem = null;
    if (value && typeof value === 'object') explicitItem = /^[1-9]\d{0,19}$/.test(String(value.itemId || '')) ? {itemId:String(value.itemId)} : null;
    const text = typeof value === 'object' ? '' : String(value || '').trim(), digits = text.replace(/[\s-]/g, '');
    if (!explicitItem && validCode(digits)) return identityCopy(REVIEWED_IDENTITIES.find(p => sameCode(p.code, digits)));
    if (!explicitItem && /^https?:\/\//i.test(text)) explicitItem = walmartUrl(text);
    if (!explicitItem) { const match = text.match(/^(?:walmart(?:\s+item(?:\s+id)?)?|wmitem|item(?:\s+id)?)\s*[:#-]\s*([1-9]\d{0,19})$/i); if (match) explicitItem = {itemId:match[1]}; }
    // A bare unknown number stays a barcode; only explicit item syntax can create a new reference.
    if (!explicitItem && /^\d+$/.test(text)) { const reviewed = REVIEWED_IDENTITIES.find(p => p.walmartItemId === text); return identityCopy(reviewed); }
    if (!explicitItem) return null;
    return identityCopy(REVIEWED_IDENTITIES.find(p => p.walmartItemId === explicitItem.itemId)) || reference(explicitItem.itemId, explicitItem.url);
  }
  function reviewedSearch(query) {
    const normalize = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return REVIEWED_IDENTITIES.filter(p => {
      const haystack = normalize([p.name, p.brand, p.size, p.model, p.code, p.walmartItemId].join(' '));
      return words.every(word => haystack.includes(word));
    }).map(identityCopy);
  }
  function errorSnapshot(error) {
    return { code: String(error && error.code || 'CATALOG_LOOKUP_FAILED'), message: String(error && error.message || 'The Walmart website lookup could not be completed.') };
  }
  function asIdentification(product, error, storeId) {
    const { retailerOffer, price, stock, seller, ...identity } = product;
    const listing = walmartUrl(product.walmartUrl || retailerOffer && retailerOffer.url);
    return { ...identity, scope:'online', identificationOnly:true, selectedStoreId:storeId || null,
      price:null, pricePending:true, ...(listing ? {retailerOffer:pendingOffer(listing.itemId, listing.url)} : {}),
      catalogError:errorSnapshot(error), catalogWarnings:[String(error.message), listing ? 'You can add this Walmart item now. Its website price is pending.' : 'This barcode is identified, but no exact Walmart item is matched. Paste its Walmart item link to add it.'] };
  }
  function fault(message, code, details) {
    const error = new Error(message);
    error.name = 'CatalogError';
    error.code = code;
    if (details) error.details = details;
    return error;
  }
  function abortError() {
    try { return new DOMException('Product search cancelled.', 'AbortError'); }
    catch (_) { const e = new Error('Product search cancelled.'); e.name = 'AbortError'; return e; }
  }
  function checkAborted(signal) { if (signal && signal.aborted) throw abortError(); }
  function plain(value, max) {
    return typeof value === 'string' || typeof value === 'number'
      ? String(value).replace(/<[^>]*>/g, '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 300)
      : '';
  }
  function validCode(code) {
    if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
    let sum = 0;
    for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) sum += Number(code[i]) * weight;
    return (10 - (sum % 10)) % 10 === Number(code[code.length - 1]);
  }
  function barcode(value) {
    // Require a string so a leading zero cannot have been silently discarded.
    const code = typeof value === 'string' ? value.trim().replace(/[\s-]/g, '') : '';
    if (!validCode(code)) throw fault('Enter a valid 8, 12, 13 or 14-digit EAN/UPC barcode, including its check digit. Keep any leading zeros.', 'INVALID_BARCODE');
    return code;
  }
  function sameCode(a, b) { return a.padStart(14, '0') === b.padStart(14, '0'); }
  function familyFor(url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      return FAMILIES.find(p => host === p.family || host.endsWith('.' + p.family)) || null;
    } catch (_) { return null; }
  }
  function imageUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (!FAMILIES.some(p => url.hostname.toLowerCase() === 'images.' + p.family)) return '';
      return url.href;
    } catch (_) { return ''; }
  }
  function normalize(product, responseUrl, expectedCode) {
    if (!product || typeof product !== 'object') return null;
    const rawCode = plain(product.code, 20);
    const code = expectedCode || rawCode;
    if (!validCode(code)) return null;
    if (expectedCode && rawCode && (!validCode(rawCode) || !sameCode(rawCode, expectedCode))) throw fault('The catalog returned a different barcode. Please scan the label again.', 'BARCODE_MISMATCH');
    const image = imageUrl(product.image_front_url);
    const fromResponse = familyFor(responseUrl);
    const fromImage = familyFor(image);
    // Images can identify the destination project when a gateway omits redirect metadata.
    const provider = fromImage || fromResponse || PROVIDERS[1];
    let sourceUrl = 'https://' + provider.host + '/product/' + encodeURIComponent(code);
    try {
      const supplied = new URL(product.url);
      if (supplied.protocol === 'https:' && !supplied.username && !supplied.password && familyFor(supplied.href) && /\/product\//.test(supplied.pathname)) sourceUrl = supplied.href;
    } catch (_) {}
    const name = plain(product.product_name, 300);
    if (!name) return null;
    return { code, name, brand: plain(product.brands, 160), size: plain(product.quantity, 100), image, source: provider.name, sourceUrl, sourceType: 'openfacts', external: true };
  }
  function getCache(key) {
    const entry = cache.get(key);
    if (!entry) return undefined;
    if (entry.expires <= Date.now()) { cache.delete(key); return undefined; }
    // Return independent objects; screen code cannot mutate cached catalog records.
    try { return JSON.parse(JSON.stringify(entry.value)); } catch (_) { return undefined; }
  }
  function putCache(key, value, ttl) {
    cache.delete(key);
    cache.set(key, { value: JSON.parse(JSON.stringify(value)), expires: Date.now() + ttl });
    for (const [k, v] of cache) if (v.expires <= Date.now()) cache.delete(k);
    while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    try { global.sessionStorage.setItem(CACHE_KEY, JSON.stringify([...cache])); } catch (_) {}
  }
  async function request(url, signal) {
    checkAborted(signal);
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort();
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 20000);
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: 'omit', mode: 'cors', redirect: 'follow', headers: { Accept: 'application/json' } });
      let body;
      try { body = await response.json(); }
      catch (_) { throw fault('The product catalog returned an unreadable response. Try again shortly.', 'INVALID_RESPONSE'); }
      checkAborted(signal);
      if (!response.ok && response.status !== 404) {
        throw fault(response.status === 429 ? 'The product catalog request limit was reached. Please wait before trying again.' : 'The product catalog is temporarily unavailable. Please try again.', response.status === 429 ? 'RATE_LIMITED' : 'PROVIDER_UNAVAILABLE', { status: response.status });
      }
      return { body, url: response.url || url, status: response.status };
    } catch (error) {
      if (signal && signal.aborted) throw abortError();
      if (timedOut) throw fault('The product catalog took too long to respond. Please try again.', 'TIMEOUT');
      if (error && error.name === 'CatalogError') throw error;
      throw fault('Unable to reach the product catalog. Check your connection and try again.', 'NETWORK_ERROR');
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }
  function withRetailerLink(product) {
    if (!product || product.retailerOffer && product.retailerOffer.priceKind === 'live-online') return product;
    const offer = global.RetailerLinks && global.RetailerLinks.find(product.code);
    return offer ? { ...product, retailerOffer: offer } : product;
  }
  async function lookupOpenFacts(value, options) {
    const signal = options && options.signal;
    checkAborted(signal);
    const code = barcode(value);
    const key = 'barcode:' + code;
    const cached = getCache(key);
    if (cached !== undefined) return cached;
    const url = 'https://world.openfoodfacts.org/api/v3/product/' + encodeURIComponent(code) + '?product_type=all&fields=' + encodeURIComponent(FIELDS);
    const result = await request(url, signal);
    const body = result.body || {};
    const resultId = body.result && body.result.id;
    const explicitlyMissing = resultId === 'product_not_found' || (body.status === 0 && !body.product) || (result.status === 404 && !body.product);
    if (explicitlyMissing) { putCache(key, null, 60000); return null; }
    if (!body.product || body.status === 'failure' || body.status === 'error') throw fault('The product catalog could not complete this lookup. Please try again.', 'INVALID_RESPONSE');
    const product = normalize(body.product, result.url, code);
    // A record without a name is not a usable match; this is separate from outages.
    putCache(key, product, product ? 6 * HOUR : 60000);
    return product;
  }
  function safeHttps(value) {
    try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; }
    catch (_) { return ''; }
  }
  function walmartUrl(value) {
    const safe = safeHttps(value);
    if (!safe) return null;
    const url = new URL(safe);
    if (url.port || !['walmart.com', 'www.walmart.com'].includes(url.hostname.toLowerCase())) return null;
    const match = url.pathname.match(/^\/ip\/(?:[^/]+\/)?([1-9]\d{0,19})\/?$/);
    return match ? { itemId: match[1], url: safe } : null;
  }
  function inputType(value) {
    const text = String(value || '').trim();
    if (/^https?:\/\//i.test(text)) return 'walmart';
    if (/^(?:walmart(?:\s+item(?:\s+id)?)?|wmitem|item(?:\s+id)?)\s*[:#-]/i.test(text)) return 'walmart';
    return /^[\d\s-]+$/.test(text) ? 'barcode' : 'search';
  }
  function retailerInput(value) {
    const text = String(value || '').trim();
    if (/^https?:\/\//i.test(text)) {
      const item = walmartUrl(text);
      if (!item) throw fault('Paste a complete https://www.walmart.com/ip/ product link, or enter Walmart: followed by its item ID.', 'INVALID_WALMART_ITEM');
      return item;
    }
    const match = text.match(/^(?:walmart(?:\s+item(?:\s+id)?)?|wmitem|item(?:\s+id)?)\s*[:#-]\s*([1-9]\d{0,19})$/i);
    if (!match) throw fault('Use Walmart:206652170 for a Walmart item ID. Unprefixed numbers are interpreted as UPC/EAN barcodes.', 'INVALID_WALMART_ITEM');
    return { itemId: match[1] };
  }
  function selectedStoreId(options, required) {
    const storeId = String(options && options.storeId || global.StoreSelection?.get?.()?.storeId || '');
    if (/^\d{1,6}$/.test(storeId)) return storeId;
    if (required) throw fault('Choose a Walmart store before checking local pickup.', 'STORE_REQUIRED');
    return null;
  }
  function itemFor(product) {
    const offer = product && product.retailerOffer;
    const listing = walmartUrl(product && product.walmartUrl || offer && offer.url || product && product.sourceUrl);
    const expected = String(product && product.walmartItemId || offer && offer.itemId || '');
    return listing && (!expected || expected === listing.itemId) ? listing : null;
  }
  function addable(product) {
    if (!product || product.candidate === true || product.requiresItemVerification === true || !plain(product.name, 300) || !itemFor(product)) return false;
    const offer = product.retailerOffer;
    return product.referenceOnly === true || product.sourceType === 'reviewed' || !!(offer && offer.retailer === 'Walmart' && offer.eligible === true && (offer.live === true || offer.priceKind === 'pending-online'));
  }
  function eligible(product, storeId) {
    if (!addable(product)) return false;
    const o = product.retailerOffer, fetched = Date.parse(o && o.fetchedAt), now = Date.now();
    const quoted = !!(o && Number.isFinite(fetched) && fetched <= now + 60000 && now - fetched <= 5 * 60000 && o.retailer === 'Walmart' && o.live === true && o.eligible === true && o.currency === 'USD' && Number.isSafeInteger(o.priceCents) && o.priceCents > 0 && o.priceCents <= 9999999);
    if (!quoted) return false;
    if (o.priceKind === 'live-online') return true;
    return o.priceKind === 'live-localpickup' && o.storeVerified === true && o.walmartSeller === true && o.pickup === true && o.inStock === true && o.isMarketplace !== true && String(o.storeId) === String(storeId);
  }
  const knownBoolean = value => typeof value === 'boolean' ? value : null;
  const fulfillmentInfo = value => ({pickup:knownBoolean(value?.pickup), deliveryFromStore:knownBoolean(value?.deliveryFromStore), shipping:knownBoolean(value?.shipping), message:plain(value?.message,300) || null});
  const availabilityInfo = value => ({inStock:knownBoolean(value?.inStock), preorder:knownBoolean(value?.preorder), description:plain(value?.description,300) || null});
  function normalizeRetailer(product, expectedCode, expectedItemId, storeId, candidate, scope) {
    if (!product || typeof product !== 'object') throw fault('The Walmart lookup returned incomplete product details.', 'INVALID_RETAILER_RESPONSE');
    const offer = product.retailerOffer, listing = walmartUrl(offer && offer.url || product.sourceUrl);
    const name = plain(product.name, 300), returnedCode = plain(product.code, 80), online = scope === 'online';
    if (online && product.scope !== 'online') throw fault('The provider response did not confirm website catalog scope.', 'SCOPE_MISMATCH');
    if (!name || !listing || !offer || offer.retailer !== 'Walmart') throw fault('The Walmart lookup returned incomplete product details.', 'INVALID_RETAILER_RESPONSE');
    if (expectedItemId && listing.itemId !== expectedItemId) throw fault('The Walmart lookup returned a different item ID.', 'ITEM_MISMATCH');
    const reviewedMapping = !!(expectedCode && product.match?.method === 'reviewed_mapping' && product.match?.itemId === 'verified' && validCode(String(product.requestedBarcode || '')) && sameCode(String(product.requestedBarcode), expectedCode) && returnedCode === 'wmitem-' + listing.itemId);
    if (expectedCode && !reviewedMapping && (!validCode(returnedCode) || !sameCode(returnedCode, expectedCode))) throw fault('The Walmart listing did not verify this exact barcode. Check the product size and label.', 'BARCODE_MISMATCH');
    if (!online && String(offer.storeId) !== String(storeId)) throw fault('The returned listing was not verified for your selected Walmart store.', 'STORE_MISMATCH');
    const fetchedAt = plain(offer.fetchedAt || product.fetchedAt, 80);
    if (!candidate && (!fetchedAt || !Number.isFinite(Date.parse(fetchedAt)))) throw fault('The website lookup did not supply a valid retrieval time.', 'INVALID_RETAILER_RESPONSE');
    if (offer.priceKind !== (online ? 'live-online' : 'live-localpickup') || offer.live !== true || !candidate && offer.eligible !== true) throw fault('The Walmart lookup did not return an accepted item identity.', 'INVALID_RETAILER_RESPONSE');
    const code = reviewedMapping ? returnedCode : expectedCode || (validCode(returnedCode) ? returnedCode : 'wmitem-' + listing.itemId);
    const hasPrice = !candidate && offer.currency === 'USD' && Number.isSafeInteger(offer.priceCents) && offer.priceCents > 0 && offer.priceCents <= 9999999;
    const normalized = {
      code, requestedBarcode:expectedCode || null, barcodeMatch:reviewedMapping ? 'reviewed_mapping' : expectedCode ? 'verified' : 'not_requested',
      name, brand:plain(product.brand,160), size:plain(product.size,100), model:plain(product.model,100), image:safeHttps(product.image),
      walmartItemId:listing.itemId, walmartUrl:listing.url, scope:online ? 'online' : 'store',
      source:candidate ? 'Walmart website search · BlueCart' : online ? 'Walmart website · BlueCart' : 'Walmart local pickup · BlueCart', sourceUrl:listing.url,
      sourceType:'retailer', external:true, candidate:!!candidate, requiresItemVerification:!!candidate, identificationOnly:false,
      price:hasPrice ? offer.priceCents : null, pricePending:!hasPrice, stockLevel:Number.isInteger(product.stockLevel) ? product.stockLevel : null, fulfillment:fulfillmentInfo(product.fulfillment || offer.fulfillment), availability:availabilityInfo(product.availability || offer.availability),
      retailerOffer:{
        retailer:'Walmart', itemId:listing.itemId, url:listing.url, storeId:online ? null : storeId,
        priceCents:hasPrice ? offer.priceCents : null, currency:offer.currency === 'USD' ? 'USD' : '',
        priceKind:online ? 'live-online' : 'live-localpickup', checkedOn:fetchedAt.slice(0,10), fetchedAt,
        locationNote:plain(offer.locationNote,250) || (online ? 'Walmart website listing; selected store is context only' : 'Walmart Store #' + storeId + ' · local pickup'),
        seller:plain(offer.seller && typeof offer.seller === 'object' ? offer.seller.name : offer.seller,160) || null,
        condition:plain(offer.condition,100) || null, live:true, eligible:!candidate && offer.eligible === true,
        pricePending:!hasPrice, storeVerified:!online && offer.storeVerified === true, walmartSeller:knownBoolean(offer.walmartSeller),
        pickup:knownBoolean(offer.pickup), inStock:knownBoolean(offer.inStock), isMarketplace:knownBoolean(offer.isMarketplace),
        fulfillment:fulfillmentInfo(product.fulfillment || offer.fulfillment), availability:availabilityInfo(product.availability || offer.availability)
      }
    };
    if (!online && !candidate && !eligible(normalized,storeId)) throw fault('Local pickup, stock and price could not all be verified.', 'STORE_UNCONFIRMED');
    return normalized;
  }
  const LOCAL_ERRORS = {
    STORE_REQUIRED: 'Choose a Walmart store before searching.',
    STORE_UNCONFIRMED: 'Pickup availability could not be verified at the selected store. This item cannot be added.',
    STORE_MISMATCH: 'The listing is for a different Walmart store. Search again for the selected store.',
    THIRD_PARTY_OFFER: 'This offer is sold by a third-party seller and is not eligible for this store basket.',
    MARKETPLACE_OFFER: 'This marketplace offer is not eligible for the selected store basket.',
    PICKUP_UNAVAILABLE: 'The listing does not offer pickup at the selected store.',
    OUT_OF_STOCK: 'The provider reports this item out of stock at the selected store.',
    AVAILABILITY_UNVERIFIED: 'Stock and pickup could not be confirmed for the selected store. This is not an out-of-stock confirmation.',
    PRICE_UNAVAILABLE: 'A local pickup price could not be verified for the selected store.',
    MAPPING_UNVERIFIED: 'The exact item or variation could not be verified for local pickup.',
    BARCODE_UNVERIFIED: 'The listing did not verify this exact barcode.',
    BARCODE_NOT_FOUND: 'The data provider could not match this barcode to a Walmart listing. Website price remains unconfirmed.',
    BARCODE_MISMATCH: 'The listing barcode does not match the scanned label.',
    ITEM_ID_MISMATCH: 'The returned listing did not match the requested Walmart item.'
  };
  async function lookupRetailer(params, signal, searchRequest) {
    checkAborted(signal);
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort();
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 25000);
    try {
      const response = await fetch('/api/catalog/' + (searchRequest ? 'search' : 'lookup') + '?' + new URLSearchParams(params), {
        signal: controller.signal, credentials: 'same-origin', mode: 'same-origin',
        redirect: 'error', headers: { Accept: 'application/json' }
      });
      let body;
      try { body = await response.json(); }
      catch (_) { throw fault('The Walmart catalog connection is not available on this app.', 'RETAILER_UNAVAILABLE'); }
      checkAborted(signal);
      if (!response.ok) {
        const errorCode = plain(body && (body.code || body.error && body.error.code), 80);
        if (response.status === 503 && errorCode === 'NOT_CONFIGURED') throw fault('The Walmart catalog connection is not configured.', 'NOT_CONFIGURED');
        if (LOCAL_ERRORS[errorCode]) throw fault(LOCAL_ERRORS[errorCode], errorCode);
        if (response.status === 404) throw fault('No matching Walmart listing was found. Store stock has not been determined.', 'RETAILER_NOT_FOUND');
        if (response.status === 401 || response.status === 403) throw fault('The Walmart catalog connection requires authorized access.', 'RETAILER_ACCESS_REQUIRED');
        if (errorCode === 'CREDITS_EXHAUSTED') throw fault('The product catalog has no lookup credits left, so new item searches cannot run.', 'CREDITS_EXHAUSTED');
        if (response.status === 429) throw fault('The Walmart catalog request limit was reached. Try again later.', 'RETAILER_RATE_LIMITED');
        throw fault('The Walmart catalog connection is temporarily unavailable. This does not indicate store stock.', errorCode || 'RETAILER_UNAVAILABLE');
      }
      if (!body || body.provider !== 'bluecart') throw fault('The Walmart catalog returned an incomplete response.', 'INVALID_RETAILER_RESPONSE');
      if (params.scope === 'online' && body.scope !== 'online') throw fault('The provider response did not confirm website catalog scope.', 'SCOPE_MISMATCH');
      if (searchRequest) {
        if (!Array.isArray(body.products) || params.scope !== 'online' && String(body.storeId) !== params.storeId) throw fault('Search results did not match the selected store.', 'STORE_MISMATCH');
        const nearbyStores = Array.isArray(body.nearbyStores) ? body.nearbyStores.filter(store => store && /^\d{1,6}$/.test(String(store.id || ''))).slice(0, 8).map(store => ({ id: String(store.id), name: plain(store.name, 120) || ('Walmart #' + store.id), address: plain(store.address, 180) })) : [];
        return { products: body.products.map(p => normalizeRetailer(p, null, null, params.storeId, true, params.scope)), nearbyStores, warnings: Array.isArray(body.warnings) ? body.warnings.map(w => plain(w, 400)) : [], storeId: params.storeId, fetchedAt: plain(body.fetchedAt, 80) };
      }
      return normalizeRetailer(body.product, params.barcode, params.itemId, params.storeId, false, params.scope);
    } catch (error) {
      if (signal && signal.aborted) throw abortError();
      if (timedOut) throw fault('The Walmart catalog connection took too long to respond.', 'RETAILER_TIMEOUT');
      if (error && error.name === 'CatalogError') throw error;
      throw fault('Unable to reach the Walmart catalog connection.', 'RETAILER_UNAVAILABLE');
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }
  async function lookup(value, options) {
    const signal = options && options.signal;
    checkAborted(signal);
    const scope = options && options.scope === 'store' ? 'store' : 'online', storeId = selectedStoreId(options, scope === 'store');
    const kind = inputType(value), identity = identify(value);
    const isBareReviewedItem = identity && /^\d+$/.test(String(value).trim()) && String(value).trim() === identity.walmartItemId;
    const isItem = kind === 'walmart' || isBareReviewedItem, code = isItem ? null : barcode(value);
    const params = {scope, ...(storeId ? {storeId} : {}), ...(isItem ? {itemId:isBareReviewedItem ? identity.walmartItemId : retailerInput(value).itemId} : {barcode:code})};
    let retailerError;
    try { return await lookupRetailer(params, signal); }
    catch (error) { if (error && error.name === 'AbortError') throw error; retailerError = error; }
    checkAborted(signal);
    if (identity) return asIdentification(identity, retailerError, storeId);
    if (isItem) return asIdentification(reference(params.itemId), retailerError, storeId);
    let product;
    try { product = await lookupOpenFacts(code, {signal}); }
    catch (error) { if (error && error.name === 'AbortError') throw error; throw retailerError; }
    if (!product) throw retailerError;
    return asIdentification(product, retailerError, storeId);
  }
  async function search(value, options) {
    const signal = options && options.signal;
    checkAborted(signal);
    const scope = options && options.scope === 'store' ? 'store' : 'online', storeId = selectedStoreId(options, scope === 'store'), query = plain(value,120);
    const zip = /^\d{5}$/.test(String(options && options.customerZipcode || '')) ? String(options.customerZipcode) : '';
    if (query.length < 2) throw fault('Enter at least two characters to search.', 'INVALID_QUERY');
    try { return await lookupRetailer({scope, ...(storeId ? {storeId} : {}), ...(zip && !storeId ? {customerZipcode:zip} : {}), q:query}, signal, true); }
    catch (error) {
      if (error && error.name === 'AbortError') throw error;
      checkAborted(signal);
      const identities = reviewedSearch(query);
      if (!identities.length) throw error;
      return {products:identities.map(p => asIdentification(p,error,storeId)), storeId, scope, identificationOnly:true,
        catalogError:errorSnapshot(error), warnings:[error.message, 'Showing a limited set of known Walmart items. Website prices are pending.']};
    }
  }
  global.CatalogData = Object.freeze({ lookup, search, inputType, addable, eligible, identify });
})(window);
