/* Verified retailer identity links. These observed offers are not a live price feed.
 * UPC/EAN identifiers remain strings; equivalent zero-padded GTINs share a key.
 * Add mappings only after checking the exact size and pack count. */
(function (global) {
  'use strict';
  const entries = {
    '03606000577138': {
      retailer: 'Walmart', itemId: '206652170',
      url: 'https://www.walmart.com/ip/CeraVe-Skin-Care-Acne-Control-Face-Cleanser-with-2-Salicylic-Acid-Clears-Acne-Blackheads-Pores/206652170',
      productName: 'CeraVe Acne Control Cleanser', size: '8 fl oz', packCount: 1,
      priceCents: 1424, currency: 'USD', priceKind: 'observed-online',
      checkedOn: '2026-12-11', locationNote: 'Online listing; shipping ZIP 78640', live: false
    }
  };
  function find(code) {
    if (typeof code !== 'string') return null;
    const normalized = code.trim().replace(/[\s-]/g, '');
    if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(normalized)) return null;
    const entry = entries[normalized.padStart(14, '0')];
    return entry ? { ...entry } : null;
  }
  global.RetailerLinks = Object.freeze({ find });
})(window);
