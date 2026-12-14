/* Exact variant identity reviewed against Abt and Walmart on 2026-12-12.
 * The price comes from the supplied order reference, not a live retailer quote. */
(function (global) {
  'use strict';
  const UPC = '195950395419', ITEM = '18157503332', MODEL = 'MDWK4LL/A';
  const product = Object.freeze({
    code: UPC, name: 'iPad Pro 11-inch M5', brand: 'Apple',
    size: 'Wi-Fi · 256GB · Space Black · 6th gen', model: MODEL,
    image: 'https://content.abt.com/image.php/f89550c8233e0d66c86c056de72062f9?canvas=&ck=2&height=600&image=%2Fimages%2Fproducts%2FBDP_Images%2Fapple-iPad-pro-m5-spaceblack1.jpg&width=650',
    walmartItemId: ITEM, walmartUrl: 'https://www.walmart.com/ip/' + ITEM,
    sourceUrl: 'https://www.walmart.com/ip/' + ITEM,
    source: 'Reference order price', price: 116900, priceBasis: 'reference-order',
    external: false, requiresSerial: true, taxTreatment: 'taxable',
    department: 'Electronics', identityCheckedOn: '2026-12-12'
  });
  function canonical(value) {
    const code = String(value || '').trim().replace(/[\s-]/g, '');
    if (!/^(?:\d{12}|\d{13}|\d{14})$/.test(code)) return '';
    let sum = 0;
    for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) sum += Number(code[i]) * weight;
    return (10 - sum % 10) % 10 === Number(code.at(-1)) ? code.padStart(14, '0') : '';
  }
  function matchesBarcode(value) { return canonical(value) === canonical(UPC); }
  function matches(value) {
    if (!value || typeof value !== 'object') return false;
    const raw = String(value.code || ''), requested = String(value.requestedBarcode || '');
    const item = String(value.walmartItemId || value.retailerOffer?.itemId || '');
    const model = String(value.model || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (/^\d{8,14}$/.test(raw) && !matchesBarcode(raw)) return false;
    if (requested && !matchesBarcode(requested)) return false;
    if (item && item !== ITEM) return false;
    if (model && model !== 'MDWK4LLA') return false;
    return matchesBarcode(raw) || item === ITEM || model === 'MDWK4LLA';
  }
  function createLine(qty = 1) {
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new RangeError('Choose 1 to 99 iPads.');
    return {...product, id: 'ipad-pro-m5-256-black', qty};
  }
  function isReferenceLine(value) {
    return matches(value) && matchesBarcode(value.code) && value.model === MODEL && value.priceBasis === 'reference-order' && value.price === product.price && value.external === false;
  }
  global.IpadOrders = Object.freeze({product, createLine, matches, matchesBarcode, isReferenceLine});
})(window);
