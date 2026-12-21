/* Walmart website item catalog. Items can be saved while their actual price is pending. */
(() => {
  'use strict';
  let current = null;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeURL = value => { try { const url = new URL(String(value)); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; } };
  const selectedStore = () => { const store = window.StoreSelection?.get?.() || null; if (store && /sam'?s\s*club/i.test(String(store.retailer || '') + ' ' + String(store.name || ''))) return window.StoreSelection?.getWalmart?.() || null; return store; };
  const storeId = store => String(store?.storeId || store?.id || '');
  const style = document.createElement('style');
  style.textContent = `
.pc-dialog{box-sizing:border-box;padding:0;border:0;border-radius:22px;width:min(95vw,620px);max-height:94dvh;overflow:hidden;background:#fff;color:#17212e;box-shadow:0 30px 100px #0005;font:16px/1.5 system-ui,-apple-system,sans-serif}
.pc-dialog[open]{display:flex;flex-direction:column}.pc-dialog::backdrop{background:#132238a8;backdrop-filter:blur(4px)}
.pc-head{display:flex;align-items:center;gap:12px;flex:none;padding:20px 23px;border-bottom:1px solid #e4e9ed;background:#fff}.pc-head h2{flex:1;min-width:0;font-size:22px;line-height:1.2;margin:0;letter-spacing:-.4px}
.pc-close{border:0;border-radius:50%;background:#f0f3f5;color:#26323d;width:44px;height:44px;flex:none;font-size:25px;cursor:pointer}
.pc-body{box-sizing:border-box;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:22px 23px max(25px,env(safe-area-inset-bottom));flex:1 1 auto}.pc-intro{font-size:16px;color:#586575;margin:0 0 16px}
.pc-store{border:1px solid #cfdfea;border-radius:13px;padding:14px;margin-bottom:18px;background:#f5f9fd;display:flex;gap:12px;align-items:flex-start}.pc-store-copy{flex:1;min-width:0}.pc-store strong{font-size:16px}.pc-store p{font-size:14px;line-height:1.5;margin:5px 0 0;overflow-wrap:anywhere}.pc-store .pc-btn{padding:9px 12px;flex:none}
.pc-search{display:flex;gap:9px}.pc-dialog input{box-sizing:border-box;min-width:0;border:1px solid #c1ccd4;border-radius:10px;background:#fff;color:#17212e;font:16px system-ui;padding:12px;min-height:47px;width:100%}.pc-search input{flex:1}
.pc-btn{box-sizing:border-box;border:0;border-radius:11px;min-height:47px;padding:11px 17px;background:var(--scanner-accent,var(--red,var(--blue,#1769aa)));color:#fff;font:700 16px/1.4 system-ui;cursor:pointer;text-decoration:none;text-align:center;display:inline-flex;align-items:center;justify-content:center}.pc-btn:disabled{opacity:.55;cursor:default}.pc-secondary{border:1px solid #cdd6dd;background:#fff;color:#263b50}
.pc-scan{margin-top:12px;width:100%;gap:8px}.pc-scan svg{height:20px;width:20px;flex:none}.pc-status{font-size:16px;color:#516170;margin:18px 0 12px}.pc-status:empty{display:none}.pc-results{display:grid;gap:11px}
.pc-row{display:flex;gap:15px;border:1px solid #e0e6eb;border-radius:14px;padding:13px;width:100%;background:#fff;text-align:left;color:#1c2a38;font:inherit;cursor:pointer}.pc-row:hover{border-color:#899eaf;background:#f9fbfc}.pc-row-copy{min-width:0}.pc-row img,.pc-photo-empty{width:72px;height:86px;object-fit:contain;background:#f5f7f9;border-radius:9px;flex:none}.pc-photo-empty{display:grid;place-items:center;font-size:24px;color:#7e90a0}.pc-row strong{font-size:16px;line-height:1.4;display:block;margin:3px 0 6px}.pc-row small{display:block;color:#637181;font-size:14px;line-height:1.5}.pc-row .pc-code{margin-top:6px}.pc-row b{flex:none;align-self:center;color:#1769aa;font-size:15px}
.pc-detail-image{width:100%;height:190px;object-fit:contain;background:#f6f8fa;border-radius:16px;display:block;margin:0 0 18px}.pc-detail h3{font-size:24px;line-height:1.25;letter-spacing:-.5px;margin:8px 0 12px;overflow-wrap:anywhere}.pc-meta{font-size:16px;line-height:1.5;color:#647180;margin:0 0 7px;overflow-wrap:anywhere}.pc-identity-label{display:inline-block;border-radius:7px;padding:5px 9px;background:#edf4fb;color:#285270;font-size:14px;font-weight:700;margin:0 0 4px}.pc-source{font-size:14px;line-height:1.5;color:#697683;margin:14px 0}.pc-source a{color:#345d7a;text-decoration:underline;overflow-wrap:anywhere}
.pc-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px}.pc-field label{display:block;font-size:16px;font-weight:650;margin:16px 0 7px}.pc-hint{font-size:16px;color:#637283;margin:12px 0 18px}.pc-full{width:100%}.pc-back,.pc-text-btn{font:650 16px/1.4 system-ui;background:none;border:0;padding:9px 0;min-height:44px;cursor:pointer;color:#315876;text-align:left}.pc-back{margin:0 0 8px}.pc-empty{padding:22px 17px;text-align:left;border:1px solid #dce4eb;border-radius:14px}.pc-empty h3{font-size:20px;line-height:1.3;margin:0 0 9px}.pc-empty p{font-size:16px;color:#62717f;margin:0 0 17px}.pc-error{font-size:16px;color:#a52828;margin:10px 0}.pc-footer{border-top:1px solid #e3e8ed;font-size:14px;color:#647383;margin-top:22px;padding-top:15px}
.pc-zip{margin-top:10px}.pc-nearby{margin:0 0 14px;padding:12px;border:1px solid #d5e3f0;border-radius:12px;background:#f5f9fd}.pc-nearby strong{display:block;margin-bottom:8px}.pc-nearby ul{margin:0;padding:0;list-style:none;display:grid;gap:8px}.pc-nearby li{font-size:14px}.pc-nearby small{display:block;color:#607180}
.pc-check-panel{border:1px solid #ead8ad;border-radius:12px;background:#fff9ed;padding:16px;margin:16px 0}.pc-check-panel strong{display:block;font-size:18px;line-height:1.4}.pc-check-panel p{font-size:16px;line-height:1.5;margin:9px 0 0;color:#655a43}.pc-check-panel.pc-checking{background:#f2f7fc;border-color:#d1e1ed}.pc-verified{border:1px solid #cce2d5;border-radius:12px;background:#f2faf5;padding:16px;margin:16px 0}.pc-verified strong{font-size:18px}.pc-verified .pc-meta{margin-top:7px}.pc-actions{display:grid;gap:10px;margin-top:16px}.pc-dialog :focus-visible{outline:3px solid #69a6d6;outline-offset:3px}
@media(max-width:600px){.pc-dialog{width:calc(100vw - 24px);max-height:calc(100dvh - 24px);border-radius:18px}.pc-head{padding:16px 18px}.pc-head h2{font-size:20px}.pc-body{padding:18px 18px max(22px,env(safe-area-inset-bottom))}.pc-detail-image{height:165px}.pc-store{gap:9px;padding:12px}.pc-store p{font-size:14px}.pc-store .pc-btn{font-size:14px;padding:9px 10px}.pc-detail h3{font-size:23px}}
@media(max-width:380px){.pc-search{flex-wrap:wrap}.pc-search button{width:100%}.pc-grid{grid-template-columns:1fr}.pc-row{gap:11px}.pc-row img,.pc-photo-empty{width:60px;height:76px}}
`;
  document.head.append(style);

  function resetScroll(c) { c.body.scrollTop = 0; c.dialog.scrollTop = 0; }
  function storeBar(c) {
    const store = selectedStore();
    const id = storeId(store);
    const website = c.preferStore !== true;
    if (!id) return `<div class="pc-store"><div class="pc-store-copy"><strong>Walmart.com</strong><p>Type a product name, then tap it to add the website item.</p></div><button type="button" class="pc-btn pc-secondary pc-change-store">Choose a store</button></div>`;
    if (website) return `<div class="pc-store"><div class="pc-store-copy"><strong>Walmart.com</strong><p>Tap a result to add it. Store #${esc(id)} stays on this order.</p></div><button type="button" class="pc-btn pc-secondary pc-this-store">This store</button></div>`;
    return `<div class="pc-store"><div class="pc-store-copy"><strong>${esc(store.name || 'Walmart')} · #${esc(id)}</strong><p>Only items this store confirms for pickup.</p></div><button type="button" class="pc-btn pc-secondary pc-use-website">Walmart.com</button></div>`;
  }
  function bindStore(c) {
    c.body.querySelectorAll('.pc-change-store').forEach(button => { button.onclick = () => { if (window.StoreSelection?.open) window.StoreSelection.open(); else document.querySelector('[data-action="select-pickup-store"]')?.click(); }; });
    c.body.querySelectorAll('.pc-this-store').forEach(button => { button.onclick = () => { c.preferStore = true; c.near = false; c.products = []; c.message = ''; searchView(c); if (c.query) run(c, c.query, false); }; });
    c.body.querySelectorAll('.pc-use-website').forEach(button => { button.onclick = () => { c.preferStore = false; c.products = []; c.message = ''; searchView(c); if (c.query) run(c, c.query, false); }; });
  }
  function photo(p) { const url = safeURL(p.image); return url ? `<img src="${esc(url)}" alt="${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer">` : '<span class="pc-photo-empty" aria-hidden="true">▧</span>'; }
  function walmartURL(p) {
    const values = [p.walmartUrl, p.retailerOffer?.url, p.sourceUrl];
    for (const value of values) { const url = safeURL(value); if (url && ['walmart.com', 'www.walmart.com'].includes(new URL(url).hostname.toLowerCase())) return url; }
    return '';
  }
  function source(p) {
    const sources = Array.isArray(p.identitySources) ? p.identitySources.filter(item => safeURL(item.url)).slice(0, 3) : [];
    if (sources.length) return `<div class="pc-source">Product identity: ${sources.map(item => `<a href="${esc(safeURL(item.url))}" target="_blank" rel="noopener noreferrer">${esc(item.label || 'Source')}</a>`).join(' · ')}${p.identityCheckedOn ? ' · checked ' + esc(p.identityCheckedOn) : ''}</div>`;
    const url = safeURL(p.sourceUrl);
    if (!url) return '';
    const host = new URL(url).hostname;
    const facts = ['openfoodfacts.org','openbeautyfacts.org','openproductsfacts.org','openpetfoodfacts.org'].some(domain => host === domain || host.endsWith('.' + domain));
    return `<div class="pc-source">Source: <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(p.source || 'Product listing')}</a>${facts ? ' · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">Data ODbL</a>' + (p.image ? ' · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">Photo CC BY-SA 3.0</a>' : '') : ''}</div>`;
  }
  function close() {
    if (!current) return;
    const c = current; current = null; c.abort?.abort(); c.dialog.close(); c.dialog.remove(); c.opener?.focus?.();
  }
  function open(options = {}) {
    close();
    const dialog = document.createElement('dialog'); dialog.className = 'pc-dialog'; dialog.setAttribute('aria-labelledby', 'pc-title');
    dialog.innerHTML = `<header class="pc-head"><h2 id="pc-title">${esc(options.title || 'Find products')}</h2><button class="pc-close" type="button" aria-label="Close product catalog">×</button></header><div class="pc-body"></div>`;
    const c = {dialog, body:dialog.querySelector('.pc-body'), options, opener:document.activeElement, abort:null, query:String(options.code || options.query || ''), products:[], nearbyStores:[], near:!storeId(selectedStore()), preferStore:false, zip:'', message:'', storeId:storeId(selectedStore()), lastRequest:null, identificationOnly:false, delivered:false};
    current = c; dialog.querySelector('.pc-close').onclick = close;
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    document.body.append(dialog); dialog.showModal(); searchView(c);
    if (c.query) run(c, c.query, !!options.code, {autoAddScan:options.autoAddScan === true && !!options.code});
    return {close};
  }
  function searchView(c) {
    if (current !== c) return;
    const website = c.preferStore !== true;
    c.body.innerHTML = `${storeBar(c)}<p class="pc-intro">${website ? 'Type a product name, then tap the item to add it from Walmart.com.' : 'These are pickup items at the selected store. Tap Walmart.com if this list is empty.'}</p><form class="pc-search"><input aria-label="Product name, barcode or Walmart item" autocomplete="off" placeholder="Name, barcode or Walmart item link" value="${esc(c.query)}"><button class="pc-btn" type="submit">Search</button></form><button type="button" class="pc-btn pc-secondary pc-scan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 7v10m3-10v10m3-10v10m4-10v10"/></svg>Scan barcode</button><div class="pc-status" role="status" aria-live="polite">${esc(c.message)}</div><div class="pc-results"></div><div class="pc-footer">${website ? 'The selected store stays on the order. Prices come from the Walmart website.' : 'Store pickup is shown only when this store confirms it.'}</div>`;
    bindStore(c);
    c.body.querySelector('form').onsubmit = event => { event.preventDefault(); const value = c.body.querySelector('input').value.trim(); if (value) run(c, value, false); };
    c.body.querySelector('.pc-scan').onclick = () => { if(!window.DemoScanner)return;c.abort?.abort();c.abort=null;c.message='Scan a barcode, or search this store by name.';searchView(c);let handled=false;const findAnyway=()=>{if(handled||current!==c)return;const typed=String(c.body.querySelector('.pc-search input')?.value||c.query||c.options.productName||'').trim();const kind=window.CatalogData?.inputType?.(typed)||'search';if(typed&&kind==='search'){handled=true;run(c,typed,false);return;}c.message='No barcode found. Type the product name to search this store.';searchView(c);};window.DemoScanner.open({title:'Scan a product barcode',autoStartCamera:true,sampleCodes:[],showBarcodeSheet:false,onUnread:findAnyway,onScan:value=>{if(handled||current!==c)return;if(typeof c.options.onBarcode==='function'&&c.options.onBarcode(value)===false){c.message='This scan could not be added to the current order.';searchView(c);return;}handled=true;run(c,value,true,{autoAddScan:true,nameFallback:nameFallback(c)})}}); };
    if (c.products.length) showResults(c);
    resetScroll(c);
  }
  function retry(c) { const request = c.lastRequest || {value:c.query, isCode:false}; if (request.value) run(c, request.value, request.isCode); }
  function bindRetry(c) { c.body.querySelectorAll('.pc-retry').forEach(button => { button.onclick = () => retry(c); }); }
  function identify(value) { try { return window.CatalogData?.identify?.(value) || null; } catch { return null; } }
  function errorInfo(error) { return {code:String(error?.code || 'STORE_CHECK_FAILED'), message:String(error?.message || '')}; }
  function errorDescription(error) {
    const code = String(error?.code || '');
    if (/BARCODE_MISMATCH/.test(code)) return 'The provider did not confirm this exact barcode. Compare the label with the Walmart listing or paste its exact item link.';
    if (/BARCODE_NOT_FOUND|BARCODE_UNVERIFIED/.test(code)) return 'The provider could not match this barcode to a Walmart listing. Paste the product’s Walmart item link to save it.';
    if (/CREDITS_EXHAUSTED/.test(code)) return 'The product catalog has no lookup credits left, so new item searches cannot run.';
    if (/RATE_LIMIT|TOO_MANY/.test(code)) return 'The website lookup is temporarily busy. You can save an exact Walmart item link now and refresh its price later.';
    if (/PROVIDER_UNAVAILABLE|PROVIDER_ERROR/.test(code)) return 'The live store pickup check is unavailable right now. Search again to see in-stock website results near this Walmart.';
    if (/EXPIRED/.test(code)) return 'The last quoted price has expired. Save the item with price pending or refresh the website price.';
    return error?.message || 'The website price could not be checked. You can still save an exact Walmart item link with price pending.';
  }
  function canonicalGTIN(value) {
    const code=typeof value==='string'?value.trim().replace(/[\s-]/g,''):'';
    if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code))return null;
    let sum=0;for(let i=code.length-2,weight=3;i>=0;i--,weight=weight===3?1:3)sum+=Number(code[i])*weight;
    return (10-sum%10)%10===Number(code.at(-1))?code.padStart(14,'0'):null;
  }
  function nameFallback(c) {
    const named = String(c.options.productName || '').trim();
    return named.length >= 2 ? named : '';
  }
  function serialSearch(value) {
    const text = String(value || '').trim();
    if (!/^[A-Za-z]{2,6}\d{8,}$/.test(text)) return null;
    const prefix = text.slice(0, 3).toUpperCase();
    const switchSerial = ['HAW', 'XAW', 'XKW', 'XTJ', 'XAJ', 'XTW', 'XRW', 'XJH', 'XAK'].includes(prefix);
    return { text, name: switchSerial ? 'Nintendo Switch' : '' };
  }
  function mergeProducts(groups) {
    const seen = new Set(), products = [];
    for (const group of groups) {
      for (const product of group) {
        const key = String(product?.walmartItemId || product?.retailerOffer?.itemId || product?.code || product?.name || '');
        if (!key || seen.has(key)) continue;
        seen.add(key);
        products.push(product);
      }
    }
    return products;
  }
  function quietSearch(query, options) {
    return window.CatalogData.search(query, options).then(
      result => ({ products: result?.products || [], error: result?.catalogError || null }),
      error => { if (error?.name === 'AbortError') throw error; return { products: [], error }; }
    );
  }
  function inStoreProduct(product, selectedId) {
    if (!product || product.identificationOnly === true || product.referenceOnly === true || product.catalogError) return false;
    const offer = product.retailerOffer || {};
    const availability = product.availability || offer.availability || {};
    const stock = typeof availability.inStock === 'boolean' ? availability.inStock : offer.inStock;
    const fulfillment = product.fulfillment || offer.fulfillment || {};
    const pickup = typeof fulfillment.pickup === 'boolean' ? fulfillment.pickup : offer.pickup;
    if (stock !== true || pickup !== true || availability.preorder === true) return false;
    const listedStore = offer.storeId != null && offer.storeId !== '' ? String(offer.storeId) : '';
    if (listedStore && selectedId && listedStore !== String(selectedId)) return false;
    return product.scope === 'store' || offer.storeVerified === true || offer.priceKind === 'live-localpickup';
  }
  function exactScanMatch(product,requested,selectedId) {
    const gtin=canonicalGTIN(requested),offer=product?.retailerOffer;
    if(!gtin||!product||product.scope!=='online'||product.sourceType!=='retailer'||product.identificationOnly===true||product.referenceOnly===true||product.catalogError||product.candidate===true||product.requiresItemVerification===true||product.pricePending===true||offer?.pricePending===true)return false;
    if(!['verified','reviewed_mapping'].includes(product.barcodeMatch)||canonicalGTIN(product.requestedBarcode)!==gtin)return false;
    if(product.barcodeMatch==='verified'&&canonicalGTIN(product.code)!==gtin)return false;
    if(product.barcodeMatch==='reviewed_mapping'&&product.code!==('wmitem-'+String(product.walmartItemId||offer?.itemId||''))&&canonicalGTIN(product.code)!==gtin)return false;
    return offer?.priceKind==='live-online'&&offer.live===true&&Number.isSafeInteger(product.price)&&product.price>0&&product.price===offer.priceCents&&!!window.CatalogData?.addable?.(product)&&!!window.CatalogData?.eligible?.(product,selectedId);
  }
  function deliverSelection(c,product,qty,request=null,requirePrice=false) {
    if(current!==c||c.delivered||request&&(request!==c.abort||request.signal.aborted))return false;
    const store=selectedStore();if(c.storeId!==storeId(store)||!window.CatalogData?.addable?.(product))return false;
    if(typeof c.options.acceptProduct==='function'&&!c.options.acceptProduct(product)){c.message='This order accepts only the selected iPad Pro model.';c.body.querySelector('.pc-status')?.replaceChildren(document.createTextNode(c.message));return false;}
    const priced=!!window.CatalogData.eligible(product,storeId(store));if(requirePrice&&!priced)return false;
    c.delivered=true;const result={...product,price:priced?product.retailerOffer.priceCents:null,pricePending:!priced,qty,external:true,selectedStore:store?{...store}:null};
    const callback=c.options.onSelect;close();if(typeof callback==='function')callback(result);return true;
  }
  async function run(c, value, isCode, runOptions = {}) {
    if (current !== c) return;
    c.abort?.abort(); c.abort = new AbortController(); const request = c.abort;
    const zipField = c.body.querySelector('.pc-zip');
    if (zipField) c.zip = String(zipField.value || '').replace(/\D/g, '').slice(0, 5);
    c.query = String(value).trim(); c.lastRequest = {value:c.query, isCode:!!isCode};
    const selectedId = storeId(selectedStore()); c.storeId = selectedId;
    if (!selectedId) c.near = true;
    const near = c.near === true;
    const serial = serialSearch(c.query);
    const kind = window.CatalogData?.inputType?.(c.query) || (isCode ? 'barcode' : 'search');
    const lookup = !serial && (kind !== 'search' || isCode), identity = lookup ? identify(c.query) : null;
    const websiteNear = runOptions.websiteNear === true;
    c.websiteNear = websiteNear;
    const storeSearch = c.preferStore === true && !lookup && !near && !!selectedId && !websiteNear;
    c.products = []; c.nearbyStores = []; c.identificationOnly = false;
    c.message = serial ? (serial.name ? `Searching this serial and ${serial.name}…` : 'Searching this serial on Walmart.com and at this store…') : lookup ? 'Checking this item…' : websiteNear ? 'Store pickup did not match this Walmart. Showing Walmart.com results instead…' : near ? "Searching the website and what's near…" : 'Searching items in stock at this store…';
    if (identity && lookup) detail(c, identity, {pending:true});
    else { searchView(c); c.body.querySelector('.pc-search button').disabled = true; }
    try {
      if (!window.CatalogData) throw new Error('The product catalog has not loaded.');
      const options = {signal:request.signal, scope: storeSearch || runOptions.storeScope ? 'store' : 'online', ...(storeSearch || runOptions.storeScope ? {storeId:selectedId} : {}), ...(!storeSearch && !websiteNear && /^\d{5}$/.test(c.zip || '') ? {customerZipcode: c.zip} : {})};
      let products = [], catalogError = null;
      if (serial) {
        const online = { signal: request.signal, scope: 'online' };
        const tasks = [quietSearch(serial.text, online)];
        if (serial.name) tasks.push(quietSearch(serial.name, online));
        else if (selectedId) tasks.push(quietSearch(serial.text, { signal: request.signal, scope: 'store', storeId: selectedId }));
        const parts = await Promise.all(tasks);
        if (current !== c || request !== c.abort || request.signal.aborted || storeId(selectedStore()) !== selectedId) return;
        products = mergeProducts(parts.map(part => part.products));
        catalogError = products.length ? null : parts.find(part => part.error)?.error || null;
      }
      else if (lookup) { const product = await window.CatalogData.lookup(c.query, options); products = product ? [product] : []; }
      else { const result = await window.CatalogData.search(c.query, options); products = storeSearch ? (result.products || []).filter(product => inStoreProduct(product, selectedId)) : (result.products || []).filter(product => websiteNear ? (product.availability?.inStock ?? product.retailerOffer?.inStock) !== false : true); catalogError = result.catalogError || null; c.nearbyStores = storeSearch ? [] : (result.nearbyStores || []); c.identificationOnly = false; }
      if (current !== c || request !== c.abort || request.signal.aborted || storeId(selectedStore()) !== selectedId) return;
      if (lookup && products.length === 1 && runOptions.autoAddScan === true && exactScanMatch(products[0], c.query, selectedId) && deliverSelection(c, products[0], 1, request, true)) return;
      c.products = products;
      if (lookup && products.length === 1) { detail(c, products[0]); return; }
      if (!products.length && runOptions.nameFallback && lookup) return run(c, runOptions.nameFallback, false);
      if (!products.length) {
        c.message = ''; searchView(c);
        const serialMiss = serial ? (serial.name ? `Checked serial ${serial.text} and ${serial.name} on Walmart.com.` : `Checked serial ${serial.text} on Walmart.com${selectedId ? ' and at this store' : ''}.`) : '';
        empty(c, serial ? 'No matching item' : lookup ? (catalogError ? 'This item could not be matched' : 'No match returned') : (near ? 'Nothing matched nearby' : 'Nothing in stock at this store'), serial ? `${serialMiss} ${catalogError ? errorDescription(catalogError) : 'Scan the numeric UPC on the box.'}` : lookup ? (catalogError ? errorDescription(catalogError) : 'Try the product name.') : (near ? 'Try another name, or add a ZIP so the nearest stores are included.' : 'Try a more specific name. Out-of-stock items stay hidden.'));
        return;
      }
      const identitiesOnly = lookup && (c.identificationOnly || products.every(product => product.identificationOnly === true));
      c.message = serial ? (serial.name ? `Serial ${serial.text}. Nintendo Switch listings on Walmart.com. Tap the matching item.` : `${products.length} match${products.length === 1 ? '' : 'es'} for serial ${serial.text}. Tap the matching item.`) : identitiesOnly ? `${products.length} known ${products.length === 1 ? 'item' : 'items'} available to save. This is a limited set; website prices are pending.` : lookup ? `${products.length} matching ${products.length === 1 ? 'product' : 'products'}. Tap one to add it.` : websiteNear || c.preferStore !== true ? `${products.length} on Walmart.com. Tap one to add it.` : `${products.length} in stock at this store. Tap one to add it.`;
      searchView(c);
    } catch (error) {
      if (current !== c || request !== c.abort || request.signal.aborted || error.name === 'AbortError') return;
      if (storeSearch && !runOptions.websiteNear && /PROVIDER_UNAVAILABLE|PROVIDER_ERROR|STORE_UNCONFIRMED|STORE_MISMATCH|NETWORK_ERROR/.test(String(error.code || ''))) return run(c, c.query, false, {...runOptions, websiteNear: true, storeMismatch: String(error.code || '') === 'STORE_MISMATCH'});
      if (runOptions.nameFallback && lookup) return run(c, runOptions.nameFallback, false);
      const pending = pendingWebsiteItem(runOptions.fromSearch);
      if (pending && window.CatalogData?.addable?.(pending)) { detail(c, pending); return; }
      const known = identity || identify(c.query);
      if (known && lookup) { detail(c, {...known, identificationOnly:true, catalogError:errorInfo(error)}); return; }
      c.message = ''; searchView(c);
      empty(c, 'Website item could not be matched', errorDescription(error));
    }
  }
  function empty(c, title, message) {
    const results = c.body.querySelector('.pc-results');
    results.innerHTML = `<div class="pc-empty"><h3>${esc(title)}</h3><p>${esc(message)}</p><button type="button" class="pc-btn pc-retry pc-full">Retry website lookup</button><button type="button" class="pc-text-btn pc-paste-link">Paste a Walmart item link</button></div>`;
    bindRetry(c); bindPaste(c); resetScroll(c);
  }
  function bindPaste(c) { c.body.querySelectorAll('.pc-paste-link').forEach(button => { button.onclick = () => { c.abort?.abort(); c.abort=null; c.query=''; c.products=[]; c.message='Paste a complete https://www.walmart.com/ip/ item link, or enter Walmart: followed by its item ID.'; searchView(c); c.body.querySelector('.pc-search input')?.focus(); }; }); }
  function showResults(c) {
    const results = c.body.querySelector('.pc-results');
    const stores = c.near === true && Array.isArray(c.nearbyStores) ? c.nearbyStores : [];
    const nearby = stores.length ? `<div class="pc-nearby"><strong>Nearest stores</strong><ul>${stores.map(store => `<li><b>${esc(store.name)} · #${esc(store.id)}</b><small>${esc(store.address || '')}</small></li>`).join('')}</ul></div>` : '';
    const stockLine = p => { const message = String(p.fulfillment?.message || p.retailerOffer?.fulfillment?.message || ''); if (c.preferStore !== true || c.websiteNear) return 'Tap to add'; if (inStoreProduct(p, c.storeId)) return /hour|today|pickup/i.test(message) ? message : 'In stock for pickup'; return 'Tap to add'; };
    results.innerHTML = nearby + c.products.map((p, i) => `<button type="button" class="pc-row" data-pc-result="${i}">${photo(p)}<span class="pc-row-copy"><strong>${esc(p.name)}</strong><small>${esc([p.brand,p.size,p.model].filter(Boolean).join(' · '))}</small><small class="pc-code">${esc(stockLine(p))}</small></span><b>Add</b></button>`).join('');
    results.querySelectorAll('[data-pc-result]').forEach(button => { button.onclick = () => { const p = c.products[Number(button.dataset.pcResult)], id = p?.walmartItemId || p?.retailerOffer?.itemId; if (id) run(c, 'Walmart:' + id, true, { fromSearch: p }); else detail(c, p); }; });
  }
  function pendingWebsiteItem(product) {
    const id = String(product?.walmartItemId || product?.retailerOffer?.itemId || '');
    const name = String(product?.name || '').trim();
    if (!/^[1-9]\d{0,19}$/.test(id) || name.length < 2) return null;
    const url = 'https://www.walmart.com/ip/' + id;
    return { ...product, candidate:false, requiresItemVerification:false, identificationOnly:false, referenceOnly:false, price:null, pricePending:true, scope:'online', walmartItemId:id, walmartUrl:url, sourceUrl:url, sourceType:'retailer', retailerOffer:{ retailer:'Walmart', itemId:id, url, priceCents:null, currency:'USD', priceKind:'pending-online', live:false, eligible:true, pricePending:true, storeId:null, storeVerified:false, fetchedAt:new Date().toISOString() } };
  }
  function identityMeta(p) {
    const code = String(p.code || ''), requested = String(p.requestedBarcode || ''), upc = String(p.upc || p.gtin || (/^\d{8,14}$/.test(code) ? code : requested));
    const rows = [];
    if (/^\d{8,14}$/.test(upc)) rows.push((p.barcodeMatch === 'reviewed_mapping' ? 'Scanned barcode: ' : 'UPC: ') + upc);
    if (p.model) rows.push('Model: ' + String(p.model));
    if (p.size) rows.push(String(p.size));
    const item = String(p.walmartItemId || (code.startsWith('wmitem-') ? code.slice(7) : '') || p.retailerOffer?.itemId || '');
    if (item) rows.push('Walmart item: ' + item);
    return rows.map(row => `<p class="pc-meta">${esc(row)}</p>`).join('');
  }
  function availabilityText(p) {
    const offer=p.retailerOffer || {}, fulfillment=p.fulfillment || offer.fulfillment || {}, availability=p.availability || offer.availability || {};
    const stock=typeof availability.inStock==='boolean'?availability.inStock:offer.inStock;
    const rows=[];
    if(typeof stock==='boolean') rows.push(stock?'Reported in stock':'Reported out of stock');
    if(typeof fulfillment.shipping==='boolean') rows.push(fulfillment.shipping?'Shipping offered':'Shipping not offered');
    if(typeof fulfillment.deliveryFromStore==='boolean') rows.push(fulfillment.deliveryFromStore?'Store delivery offered':'Store delivery not offered');
    const pickup=typeof fulfillment.pickup==='boolean'?fulfillment.pickup:offer.pickup;
    if(typeof pickup==='boolean') rows.push(pickup?'Pickup offered':'Pickup not offered');
    if(availability.preorder===true) rows.push('Preorder listing');
    return rows.length ? rows.join(' · ') : 'Availability and fulfillment not supplied';
  }
  function detail(c, p, {pending = false} = {}) {
    if (current !== c || !p) return;
    const store=selectedStore(), offer=p.retailerOffer, allowed=!!window.CatalogData?.addable?.(p), priced=!!window.CatalogData?.eligible?.(p,storeId(store));
    const quote=priced?(offer.priceCents/100).toFixed(2):'', listing=walmartURL(p), imageURL=safeURL(p.image);
    const retrieval=offer?.fetchedAt&&Number.isFinite(Date.parse(offer.fetchedAt))?new Date(offer.fetchedAt).toLocaleString('en-US',{timeZone:'America/Chicago',timeZoneName:'short'}):'';
    const seller=typeof offer?.seller==='object'?offer.seller?.name:offer?.seller;
    const actual=offer?.live===true;
    const check=priced?`<div class="pc-verified"><strong>${offer.priceKind==='live-localpickup'?'Pickup offer price':'Website price'} · $${esc(quote)}</strong><p class="pc-meta">${seller?'Sold by '+esc(seller):'Seller not supplied'}${offer.condition?' · '+esc(offer.condition):''}</p><p class="pc-meta">${esc(availabilityText(p))}</p><p class="pc-meta">Retrieved ${esc(retrieval)}</p></div>`:`<div class="pc-check-panel ${pending?'pc-checking':''}" role="status"><strong>${pending?'Checking website price…':'Price pending'}</strong><p>${pending?(allowed?'You can add this item now. The website check will stop and its price will remain pending.':'Checking for an exact Walmart item match.'):(p.catalogError?errorDescription(p.catalogError):'A current website price is not available. Save the item and refresh its price later.')}</p>${p.referenceOnly?'<p>Only this Walmart item link is saved. Its product name and variant have not been verified.</p>':''}${actual?`<p>${seller?'Sold by '+esc(seller):'Seller not supplied'} · ${esc(availabilityText(p))}${retrieval?' · retrieved '+esc(retrieval):''}</p>`:''}</div>`;
    const controls=allowed?`<form class="pc-add-form"><div class="pc-grid"><div class="pc-field"><label for="pc-price">${priced?'Website price ($)':'Price status'}</label><input id="pc-price" type="text" value="${priced?esc(quote):'Pending'}" readonly aria-readonly="true"></div><div class="pc-field"><label for="pc-qty">Quantity</label><input id="pc-qty" name="qty" inputmode="numeric" type="number" min="1" max="99" step="1" value="1" required></div></div><p class="pc-hint">${priced?'Availability is shown separately. Adding an item does not reserve stock or confirm fulfillment.':'This item can be added now. A confirmed price is required before checkout.'}</p><p class="pc-error" role="alert"></p><button type="submit" class="pc-btn pc-full">Add to order</button></form><button type="button" class="pc-text-btn pc-retry" ${pending?'disabled':''}>${pending?'Website check in progress…':'Refresh website price'}</button>`:`<button type="button" class="pc-btn pc-full pc-retry" ${pending?'disabled':''}>${pending?'Website check in progress…':'Retry website lookup'}</button><button type="button" class="pc-text-btn pc-paste-link">Paste a Walmart item link</button>`;
    c.body.innerHTML=`${storeBar(c)}<button class="pc-back" type="button">Back to search</button><div class="pc-detail">${imageURL?`<img class="pc-detail-image" src="${esc(imageURL)}" alt="${esc(p.name)}" referrerpolicy="no-referrer">`:''}<span class="pc-identity-label">${p.referenceOnly?'Saved Walmart product link':allowed?'Walmart website item':'Product identified'}</span><h3>${esc(p.name||'Product details')}</h3>${p.brand?`<p class="pc-meta">${esc(p.brand)}</p>`:''}${identityMeta(p)}${check}<div class="pc-actions">${controls}${listing?`<a class="pc-btn pc-secondary pc-full" href="${esc(listing)}" target="_blank" rel="noopener noreferrer">View Walmart listing</a>`:''}</div>${p.barcodeMatch==='reviewed_mapping'?'<p class="pc-source">The barcode uses a reviewed product match; the provider did not return a UPC.</p>':''}${source(p)}</div>`;
    bindStore(c);bindRetry(c);bindPaste(c);c.body.querySelector('.pc-back').onclick=()=>{c.abort?.abort();c.abort=null;c.message='';searchView(c)};
    if(allowed)bindAdd(c,p);resetScroll(c);
  }
  function bindAdd(c,product) {
    const form=c.body.querySelector('.pc-add-form'), itemStoreId=c.storeId;
    form.onsubmit=event=>{
      event.preventDefault();if(current!==c)return;
      const store=selectedStore(),error=form.querySelector('.pc-error');
      if(!window.CatalogData?.addable?.(product)||itemStoreId!==storeId(store)||c.storeId!==itemStoreId){error.textContent='The location context changed. Open this item again before adding.';return}
      const qty=Number(new FormData(form).get('qty'));
      if(!Number.isInteger(qty)||qty<1||qty>99){error.textContent='Enter a quantity from 1 to 99.';return}
      form.querySelector('[type=submit]').disabled=true;deliverSelection(c,product,qty);
    };
  }
  window.addEventListener('walmart-store-change', () => {
    if (!current) return; const c = current;
    const nextId = storeId(selectedStore()), nextNear = !nextId;
    if (c.storeId === nextId && c.near === nextNear) return;
    c.abort?.abort(); c.abort = null; c.products = []; c.storeId = nextId; c.near = nextNear; c.message = nextNear ? 'Search Walmart.com, then tap an item to add it.' : 'This Walmart is selected. Search Walmart.com, or use This store for pickup items.'; searchView(c); if (c.query && c.preferStore === true && !nextNear) run(c, c.query, false);
  });
  window.ProductCatalog = {open, close, version:'3.1.0'};
})();
