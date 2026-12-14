/* Item-level tax estimates, not a retailer tax quote or proof of payment.
 * Store 768 address verified in the Texas Comptroller locator for Q4 2026.
 * Exact CeraVe GTIN label reviewed: Drug Facts, salicylic acid 2%, acne treatment.
 * No addresses or settings are sent to a network service by this module. */
(function (global) {
  'use strict';
  const RATE_URL = 'https://gis.cpa.texas.gov/search/';
  const OTC_URL = 'https://comptroller.texas.gov/taxes/publications/94-155.php';
  const GENERAL_URL = 'https://comptroller.texas.gov/taxes/sales/';
  const VERIFIED_DATE = '2026-12-11';
  const EFFECTIVE_FROM = '2026-10-01';
  const EFFECTIVE_THROUGH = '2026-12-31';
  const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
  const plain = (value, max) => typeof value === 'string' || typeof value === 'number' ? String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 300) : '';
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const clone = value => JSON.parse(JSON.stringify(value));
  function freeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
  function stateCode(value) { const text = plain(value, 40).toUpperCase(); return text === 'TEXAS' ? 'TX' : STATES.includes(text) ? text : ''; }
  function rate(value) {
    if (value === null || value === undefined || value === '') return null;
    const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
    if (!/^(?:\d{1,2})(?:\.\d{1,4})?$/.test(text)) return null;
    const number = Number(text);
    return Number.isFinite(number) && number >= 0 && number <= 20 ? number : null;
  }
  function supplied(value) { return value !== null && value !== undefined && value !== ''; }
  function storeInfo(store) {
    const value = store && typeof store === 'object' ? store : {};
    return { id: plain(value.storeId || value.id, 20), name: plain(value.name, 160), address: plain(value.address, 240), city: plain(value.city, 100), state: stateCode(value.state), postalCode: plain(value.postalCode || value.zipcode || value.zip, 15) };
  }
  function exactVerifiedStore(store) {
    const street = store.address.split(',')[0].toLowerCase().replace(/\bnorth\b/g, 'n').replace(/\broad\b/g, 'rd').replace(/[.]/g, '').replace(/\s+/g, ' ').trim();
    const fullAddressMatches = !store.address.includes(',') || /,\s*katy\s*,\s*tx\s+77449(?:-\d{4})?$/i.test(store.address);
    return store.id === '768' && /^(?:1313 n fry rd|1313 fry rd)$/.test(street) && fullAddressMatches && store.city.toLowerCase() === 'katy' && store.state === 'TX' && /^77449(?:-\d{4})?$/.test(store.postalCode);
  }
  function currentRatePeriod() {
    const day = new Date().toISOString().slice(0, 10);
    return day >= EFFECTIVE_FROM && day <= EFFECTIVE_THROUGH;
  }
  function normalize(settings, store) {
    const input = settings && typeof settings === 'object' ? settings : {};
    const selected = storeInfo(store);
    const oldBinding = plain(input.storeRateStoreId, 20);
    const changedStore = !!oldBinding && oldBinding !== selected.id;
    const storeRatePercent = changedStore ? null : rate(input.storeRatePercent);
    return {
      basis: input.basis === 'shipping' ? 'shipping' : 'store',
      storeRatePercent, storeRateStoreId: selected.id,
      storeRateInvalid: !changedStore && ((supplied(input.storeRatePercent) && storeRatePercent === null) || input.storeRateInvalid === true),
      shippingAddress: plain(input.shippingAddress, 300), shippingState: stateCode(input.shippingState),
      shippingRatePercent: rate(input.shippingRatePercent),
      shippingRateInvalid: (supplied(input.shippingRatePercent) && rate(input.shippingRatePercent) === null) || input.shippingRateInvalid === true
    };
  }
  function context(settings, store) {
    const selected = storeInfo(store), issues = [];
    const s = normalize(settings, store);
    let ratePercent = null, address = '', state = '', source;
    const manual = { kind: 'manual', label: 'User-entered combined tax rate', url: '', verifiedAt: null, effectivePeriod: null };
    if (s.basis === 'shipping') {
      address = s.shippingAddress; state = s.shippingState;
      ratePercent = s.shippingRatePercent;
      source = { ...manual, label: 'User-entered rate for the shipping destination' };
      if (!address) issues.push('Enter the shipping street address, city and ZIP code.');
      if (!state) issues.push('Select the shipping destination state.');
      if (s.shippingRateInvalid) { ratePercent = null; issues.push('Enter a valid combined destination tax rate from 0% to 20%.'); }
      else if (ratePercent === null) issues.push('Enter the combined tax rate for the shipping destination. The store rate is not used for shipping.');
    } else {
      state = selected.state;
      address = /\b[A-Za-z]{2}\s+\d{5}(?:-\d{4})?$/.test(selected.address) ? selected.address : [selected.address, selected.city, [selected.state, selected.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      if (!selected.id || !selected.address || !selected.city || !selected.state || !selected.postalCode) issues.push('Select a store with a complete address and state.');
      if (s.storeRateInvalid) { source = manual; issues.push('Enter a valid combined store tax rate from 0% to 20%.'); }
      else if (s.storeRatePercent !== null) { ratePercent = s.storeRatePercent; source = manual; }
      else if (exactVerifiedStore(selected) && currentRatePeriod()) {
        ratePercent = 8.25;
        source = { kind: 'verified_address', label: 'Texas Comptroller address lookup · Q4 2026', url: RATE_URL, verifiedAt: VERIFIED_DATE, effectivePeriod: 'Q4 2026', effectiveFrom: EFFECTIVE_FROM, effectiveThrough: EFFECTIVE_THROUGH, address: '1313 N Fry Rd, Katy, TX 77449', matchedAddress: '1313 FRY RD, KATY, TX 77449-3343', jurisdictions: [ { name:'Texas', code:'1', ratePercent:6.25 }, { name:'Houston', code:'2101017', ratePercent:1 }, { name:'Houston MTA', code:'3101990', ratePercent:1 } ] };
      } else {
        source = { kind: 'pending', label: 'Address-specific rate needs confirmation', url: RATE_URL, verifiedAt: null, effectivePeriod: null };
        issues.push(exactVerifiedStore(selected) ? 'The verified store rate period has ended. Tax stays pending until a current rate is entered.' : 'No saved tax rate for this store. Tax stays pending, and you can continue.');
      }
    }
    return { settings: s, selected, basis: s.basis, ratePercent, address, state, source, issues };
  }
  function barcode(value) {
    if (typeof value !== 'string') return '';
    const code = value.replace(/[\s-]/g, '');
    if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return '';
    let sum = 0;
    for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) sum += Number(code[i]) * weight;
    return (10 - sum % 10) % 10 === Number(code.at(-1)) ? code.padStart(14, '0') : '';
  }
  function treatment(line, state) {
    const requested = ['auto', 'taxable', 'exempt'].includes(line.taxTreatment) ? line.taxTreatment : 'auto';
    if (requested !== 'auto') return { requestedTreatment: requested, taxTreatment: requested, treatmentSource: 'user_override', reason: 'User-selected ' + requested + ' treatment', evidenceUrl: '' };
    if (state === 'TX' && barcode(line.code) === '03606000577138') return { requestedTreatment: 'auto', taxTreatment: 'exempt', treatmentSource: 'reviewed_tx_otc', reason: 'Texas OTC drug exemption; exact CeraVe barcode and Drug Facts label reviewed', evidenceUrl: OTC_URL, evidenceVerifiedAt: VERIFIED_DATE };
    return { requestedTreatment: 'auto', taxTreatment: 'taxable', treatmentSource: 'assumed_taxable', reason: 'Taxable assumption for this estimate; review product exemptions', evidenceUrl: GENERAL_URL };
  }
  function lineTax(cents, ratePercent) {
    const units = Math.round(ratePercent * 10000);
    return Number((BigInt(cents) * BigInt(units) + 500000n) / 1000000n);
  }
  function sumKnown(lines, field) {
    if (lines.some(line => !Number.isSafeInteger(line[field]))) return null;
    const sum = lines.reduce((total, line) => total + line[field], 0);
    return Number.isSafeInteger(sum) ? sum : null;
  }
  function calculate(inputLines, settings, store) {
    const ctx = context(settings, store);
    const issues = ctx.issues.slice();
    if (!Array.isArray(inputLines)) issues.push('Order lines need review.');
    const rows = Array.isArray(inputLines) ? inputLines : [];
    if (!rows.length) issues.push('Add an item to calculate tax.');
    const lines = rows.map((input, index) => {
      const line = input && typeof input === 'object' ? input : {};
      const name = plain(line.name, 240) || 'Item ' + (index + 1);
      const id = plain(line.id, 100) || String(index + 1);
      const validPrice = Number.isSafeInteger(line.unitPriceCents) && line.unitPriceCents >= 0;
      const validQty = Number.isSafeInteger(line.qty) && line.qty > 0 && line.qty <= 999;
      const qty = validQty ? line.qty : null;
      const gross = validPrice && validQty && Number.isSafeInteger(line.unitPriceCents * qty) ? line.unitPriceCents * qty : null;
      let discount = line.discountCents === undefined ? 0 : line.discountCents;
      if (!Number.isSafeInteger(discount) || discount < 0 || (gross !== null && discount > gross)) { discount = null; issues.push(name + ': review the line discount.'); }
      if (!validPrice || gross === null && validQty) issues.push(name + ': a valid item price is still needed.');
      if (!validQty) issues.push(name + ': enter a whole quantity from 1 to 999.');
      const netCents = gross !== null && discount !== null ? gross - discount : null;
      const tax = treatment(line, ctx.state);
      const taxCents = netCents === null || ctx.ratePercent === null ? null : tax.taxTreatment === 'exempt' ? 0 : lineTax(netCents, ctx.ratePercent);
      return { id, name, code: plain(line.code, 40), unitPriceCents: validPrice ? line.unitPriceCents : null, qty, subtotalCents: gross, discountCents: discount, netCents, ...tax, taxability: tax.taxTreatment, ratePercent: ctx.ratePercent, taxableCents: netCents === null ? null : tax.taxTreatment === 'taxable' ? netCents : 0, exemptCents: netCents === null ? null : tax.taxTreatment === 'exempt' ? netCents : 0, taxCents, totalCents: netCents !== null && taxCents !== null ? netCents + taxCents : null };
    });
    const subtotalCents = sumKnown(lines, 'subtotalCents');
    const discountCents = sumKnown(lines, 'discountCents');
    const netSubtotalCents = sumKnown(lines, 'netCents');
    const taxableCents = sumKnown(lines, 'taxableCents');
    const exemptCents = sumKnown(lines, 'exemptCents');
    const calculatedTax = sumKnown(lines, 'taxCents');
    const calculatedTotal = sumKnown(lines, 'totalCents');
    if ([subtotalCents, discountCents, netSubtotalCents, taxableCents, exemptCents, calculatedTax, calculatedTotal].some(value => value === null) && !issues.length) issues.push('Some order amounts could not be calculated.');
    const ready = issues.length === 0 && calculatedTax !== null && calculatedTotal !== null;
    const assumptions = [];
    if (lines.some(line => line.treatmentSource === 'assumed_taxable')) assumptions.push('Auto items without a reviewed exemption are assumed taxable. Review groceries, medicines and other exemptions.');
    if (lines.some(line => line.treatmentSource === 'user_override')) assumptions.push('Some product tax treatments were selected manually.');
    if (ctx.source.kind === 'manual') assumptions.push('The combined tax rate was entered manually and has not been verified by this app.');
    assumptions.push('Item-only estimate after entered discounts; shipping, service fees and any tax on those charges are not included.');
    assumptions.push('Tax is rounded to the nearest cent per line. Walmart calculates the final taxes and fees.');
    return freeze({ version: 1, ready, status: ready ? 'estimated' : 'pending', estimated: true, currency: 'USD', subtotalCents, discountCents, netSubtotalCents, taxableCents, exemptCents, taxCents: ready ? calculatedTax : null, totalCents: ready ? calculatedTotal : null, ratePercent: ctx.ratePercent, basis: ctx.basis, address: ctx.address, state: ctx.state, storeId: ctx.basis === 'store' ? ctx.selected.id : null, source: clone(ctx.source), sourceLabel: ctx.source.label, sourceUrl: ctx.source.url, verifiedAt: ctx.source.verifiedAt, effectivePeriod: ctx.source.effectivePeriod || null, calculatedAt: new Date().toISOString(), rounding: 'per-line-half-up', includesShippingAndFees: false, settings: clone(ctx.settings), assumptions, issues, pendingReasons: issues.slice(), lines });
  }
  function editorHTML(settings, store) {
    const ctx = context(settings, store), s = ctx.settings;
    const fieldStyle = 'width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#172033;font:inherit;box-sizing:border-box';
    const label = (text, control) => '<label style="display:block;margin:10px 0;font-size:13px;font-weight:600">' + text + control + '</label>';
    let fields = label('Estimate basis', '<select data-ot-field="basis" style="' + fieldStyle + '"><option value="store"' + (s.basis === 'store' ? ' selected' : '') + '>Selected store address</option><option value="shipping"' + (s.basis === 'shipping' ? ' selected' : '') + '>Shipping destination</option></select>');
    if (s.basis === 'store') {
      fields += '<p style="font-size:12px;line-height:1.5;margin:8px 0">' + esc(ctx.address || 'Select a store first.') + '</p>';
      fields += label('Combined tax rate (%)', '<input data-ot-field="storeRatePercent" type="number" inputmode="decimal" min="0" max="20" step="0.0001" value="' + esc(s.storeRatePercent === null ? '' : s.storeRatePercent) + '" placeholder="' + esc(ctx.ratePercent === null ? 'Rate needed' : ctx.ratePercent + '% verified address rate') + '" style="' + fieldStyle + '">');
      fields += '<p style="font-size:12px;line-height:1.5;margin:6px 0">' + esc(ctx.source.label) + (ctx.ratePercent === null ? '' : ' · ' + esc(ctx.ratePercent) + '%') + '. ' + (exactVerifiedStore(ctx.selected) && currentRatePeriod() ? 'Leave the override blank to use the verified Q4 2026 address rate.' : 'Use the rate for this exact address.') + '</p>';
    } else {
      fields += label('Street address, city and ZIP', '<input data-ot-field="shippingAddress" type="text" autocomplete="off" value="' + esc(s.shippingAddress) + '" placeholder="Shipping destination" style="' + fieldStyle + '">');
      fields += label('Destination state', '<select data-ot-field="shippingState" style="' + fieldStyle + '"><option value="">Select state</option>' + STATES.map(state => '<option value="' + state + '"' + (s.shippingState === state ? ' selected' : '') + '>' + state + '</option>').join('') + '</select>');
      fields += label('Destination combined tax rate (%)', '<input data-ot-field="shippingRatePercent" type="number" inputmode="decimal" min="0" max="20" step="0.0001" value="' + esc(s.shippingRatePercent === null ? '' : s.shippingRatePercent) + '" placeholder="Enter destination rate" style="' + fieldStyle + '">');
      fields += '<p style="font-size:12px;line-height:1.5;margin:6px 0">Shipping uses its destination rate. The selected store rate is not applied.</p>';
    }
    return '<section class="order-tax-editor" style="border:1px solid #dce2ea;border-radius:12px;padding:14px;margin:12px 0;background:#f8fafc"><strong style="font-size:15px">Estimated sales tax</strong>' + fields + '<p style="font-size:12px;line-height:1.5;margin:8px 0">Review each item as Auto, Taxable or Exempt. Auto assumes taxable except reviewed exemptions. This is an item-only estimate.</p><a href="' + RATE_URL + '" target="_blank" rel="noopener noreferrer" style="font-size:12px">Texas official address-rate lookup</a></section>';
  }
  function bindEditor(container, settings, store, onChange) {
    if (!container || typeof container.addEventListener !== 'function') return function () {};
    let current = normalize(settings, store);
    const handler = event => {
      const target = event.target;
      const field = target && target.getAttribute && target.getAttribute('data-ot-field');
      if (!['basis', 'storeRatePercent', 'shippingAddress', 'shippingState', 'shippingRatePercent'].includes(field)) return;
      const next = { ...current, [field]: target.value };
      if (field === 'storeRatePercent') { next.storeRateInvalid = false; next.storeRateStoreId = storeInfo(store).id; }
      if (field === 'shippingRatePercent') next.shippingRateInvalid = false;
      current = normalize(next, store);
      if (typeof onChange === 'function') onChange(clone(current));
    };
    // Change commits the edit without causing whole-app rerenders on each keystroke.
    container.addEventListener('change', handler);
    return () => container.removeEventListener('change', handler);
  }
  function money(cents) { return Number.isSafeInteger(cents) ? '$' + (cents / 100).toFixed(2) : 'Pending'; }
  function receiptHTML(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return '<p class="order-tax-note">Tax estimate details were not saved with this order.</p>';
    const rows = Array.isArray(snapshot.lines) ? snapshot.lines : [];
    const source = snapshot.source && typeof snapshot.source === 'object' ? snapshot.source : {};
    const assumptions = Array.isArray(snapshot.assumptions) ? snapshot.assumptions : [];
    return '<section class="order-tax-receipt" style="border-top:1px solid #dce2ea;margin-top:14px;padding-top:12px"><strong>Estimated sales tax · ' + money(snapshot.taxCents) + '</strong><p style="font-size:12px;line-height:1.5;margin:8px 0">' + esc(snapshot.basis === 'shipping' ? 'Shipping destination' : 'Selected store address') + ': ' + esc(snapshot.address || 'Address pending') + '<br>Combined rate: ' + (typeof snapshot.ratePercent === 'number' ? esc(snapshot.ratePercent) + '%' : 'Pending') + '<br>' + esc(source.label || snapshot.sourceLabel || 'Rate source not saved') + (snapshot.verifiedAt ? ' · checked ' + esc(snapshot.verifiedAt) : '') + '</p><div style="font-size:12px">' + rows.map(line => '<div style="display:flex;justify-content:space-between;gap:12px;margin:6px 0"><span>' + esc(line.name) + ' · ' + esc(line.taxTreatment === 'exempt' ? 'Exempt' : 'Taxable estimate') + '</span><span>' + money(line.taxCents) + '</span></div>').join('') + '</div>' + assumptions.map(text => '<p style="font-size:11px;line-height:1.4;margin:6px 0">' + esc(text) + '</p>').join('') + '</section>';
  }
  global.OrderTax = Object.freeze({ normalize, calculate, editorHTML, bindEditor, receiptHTML });
})(window);
