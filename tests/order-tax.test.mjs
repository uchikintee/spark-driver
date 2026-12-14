import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Browser-module unit tests only: no DOM, network, tax API or persisted settings.
const modulePath = new URL('../public/assets/order-tax.js', import.meta.url);
const source = fs.readFileSync(modulePath, 'utf8');
function loadAt(isoDate) {
  const now = Date.parse(isoDate);
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const context = vm.createContext({ window: {}, console, URL, Intl, Date: FixedDate });
  vm.runInContext(source, context, { filename: String(modulePath) });
  return context.window.OrderTax;
}
const tax = loadAt('2026-12-11T18:00:00Z');

const STORE = Object.freeze({ id: '768', name: 'Walmart Katy', address: '1313 N Fry Rd', city: 'Katy', state: 'TX', postalCode: '77449' });
const OTHER_STORE = Object.freeze({ id: '999', name: 'Synthetic other store', address: '100 Example Road', city: 'Example', state: 'TX', postalCode: '77001' });
const DEFAULTS = Object.freeze({ basis: 'store', storeRatePercent: null, shippingAddress: '', shippingState: '', shippingRatePercent: null });
const line = extra => ({ id: 'item-one', name: 'Synthetic ordinary item', code: '079100275403', unitPriceCents: 1000, qty: 1, taxTreatment: 'auto', ...extra });
const settings = extra => ({ ...DEFAULTS, ...extra });
const calculate = (lines, overrides = {}, store = STORE) => tax.calculate(lines, settings(overrides), store);

function assertPending(snapshot) {
  assert.equal(snapshot.ready, false);
  assert.equal(snapshot.status, 'pending');
  assert.equal(snapshot.taxCents, null);
  assert.equal(snapshot.totalCents, null);
  assert.ok(Array.isArray(snapshot.issues));
  assert.ok(snapshot.issues.length > 0, 'pending reason is reviewable');
  assertNoNaN(snapshot);
}

function assertNoNaN(value) {
  if (typeof value === 'number') assert.equal(Number.isFinite(value), true);
  else if (value && typeof value === 'object') for (const child of Object.values(value)) assertNoNaN(child);
}

function assertDeepFrozen(value) {
  if (!value || typeof value !== 'object') return;
  assert.equal(Object.isFrozen(value), true);
  for (const child of Object.values(value)) assertDeepFrozen(child);
}

test('module exposes its documented pure and rendering APIs without a DOM', () => {
  for (const name of ['normalize', 'calculate', 'editorHTML', 'bindEditor', 'receiptHTML']) assert.equal(typeof tax[name], 'function', name);
});

test('known Katy store uses the verified 8.25 percent estimate and records its basis', () => {
  const snapshot = calculate([line()]);
  assert.equal(snapshot.ready, true);
  assert.equal(snapshot.status, 'estimated');
  assert.equal(snapshot.subtotalCents, 1000);
  assert.equal(snapshot.discountCents, 0);
  assert.equal(snapshot.taxableCents, 1000);
  assert.equal(snapshot.exemptCents, 0);
  assert.equal(snapshot.ratePercent, 8.25);
  assert.equal(snapshot.taxCents, 83);
  assert.equal(snapshot.totalCents, 1083);
  assert.equal(snapshot.basis, 'store');
  assert.equal(snapshot.state, 'TX');
  assert.ok(snapshot.source);
  assert.ok(snapshot.verifiedAt);
  assert.match(snapshot.address, /1313.*Fry/i);
  assert.ok(snapshot.assumptions.length > 0, 'ordinary auto item taxability is an estimate');
});

test('requested receipt examples calculate exact rounded cents', () => {
  const first = calculate([line({ unitPriceCents: 31121 })]);
  assert.equal(first.taxCents, 2567);
  assert.equal(first.totalCents, 33688);
  const second = calculate([line({ unitPriceCents: 74900 })]);
  assert.equal(second.taxCents, 6179);
  assert.equal(second.totalCents, 81079);
});

test('canonical full address is displayed once and conflicting address data receives no default', () => {
  const full = { ...STORE, address: '1313 N Fry Rd, Katy, TX 77449' };
  const snapshot = calculate([line()], {}, full);
  assert.equal(snapshot.ready, true);
  assert.equal(snapshot.address, full.address);
  assert.match(tax.editorHTML(settings(), full), /Selected store address/);
  assert.equal(tax.editorHTML(settings(), full).includes('Selected store pickup'), false);
  assert.equal(tax.receiptHTML(snapshot).includes('Selected store pickup'), false);
  for (const changed of [{ ...STORE, address: '999 N Fry Rd' }, { ...STORE, state: 'CA' }, { ...STORE, city: 'Houston' }, { ...STORE, postalCode: '77001' }, { ...STORE, address: '1313 N Fry Rd, Miami, FL 33101' }]) assertPending(calculate([line()], {}, changed));
});

test('editor change events return normalized settings and cleanup removes its listener', () => {
  const listeners = new Map();
  const container = { addEventListener: (type, handler) => listeners.set(type, handler), removeEventListener: (type, handler) => { if (listeners.get(type) === handler) listeners.delete(type); } };
  const changes = [];
  const cleanup = tax.bindEditor(container, settings(), STORE, value => changes.push(value));
  const change = (field, value) => listeners.get('change')({ target: { value, getAttribute: name => name === 'data-ot-field' ? field : null } });
  change('storeRatePercent', '7.75');
  assert.equal(changes[0].storeRatePercent, 7.75);
  assert.equal(changes[0].storeRateStoreId, '768');
  change('basis', 'shipping');
  change('shippingState', 'TX');
  change('shippingRatePercent', '0');
  assert.equal(changes.at(-1).basis, 'shipping');
  assert.equal(changes.at(-1).shippingRatePercent, 0);
  cleanup();
  assert.equal(listeners.size, 0);
});

test('storeId alias is supported and unknown stores never inherit the Katy default', () => {
  const alias = { ...STORE, storeId: STORE.id }; delete alias.id;
  assert.equal(calculate([line()], {}, alias).ratePercent, 8.25);
  assertPending(calculate([line()], {}, OTHER_STORE));
  assertPending(calculate([line()], {}, { ...STORE, id: '769' }));
});

test('automatic Katy rate is limited to its verified fourth-quarter 2026 period', () => {
  for (const date of ['2026-10-01T12:00:00Z', '2026-12-31T12:00:00Z']) {
    assert.equal(loadAt(date).calculate([line()], settings(), STORE).ready, true);
  }
  for (const date of ['2026-09-30T12:00:00Z', '2027-01-01T12:00:00Z']) {
    assertPending(loadAt(date).calculate([line()], settings(), STORE));
  }
});

test('quantity and whole-line discount are applied once before the tax', () => {
  const snapshot = calculate([line({ unitPriceCents: 500, qty: 2, discountCents: 100 })]);
  assert.equal(snapshot.ready, true);
  assert.equal(snapshot.subtotalCents, 1000);
  assert.equal(snapshot.discountCents, 100);
  assert.equal(snapshot.taxableCents, 900);
  assert.equal(snapshot.taxCents, 74);
  assert.equal(snapshot.totalCents, 974);
});

test('tax is rounded half up for each line before summing', () => {
  const snapshot = calculate([
    line({ id: 'first', unitPriceCents: 5 }),
    line({ id: 'second', unitPriceCents: 5 })
  ], { storeRatePercent: 10, storeRateStoreId: STORE.id });
  assert.equal(snapshot.ready, true);
  assert.equal(snapshot.subtotalCents, 10);
  assert.equal(snapshot.taxCents, 2, 'two half-cent line taxes round to one cent each');
  assert.equal(snapshot.totalCents, 12);
});

test('verified Drug Facts barcode is automatically exempt in Texas with zero-equivalent GTIN', () => {
  for (const code of ['3606000577138', '03606000577138']) {
    const snapshot = calculate([line({ code, name: 'CeraVe Acne Control Cleanser', unitPriceCents: 1424, qty: 2 })]);
    assert.equal(snapshot.ready, true);
    assert.equal(snapshot.taxableCents, 0);
    assert.equal(snapshot.exemptCents, 2848);
    assert.equal(snapshot.taxCents, 0);
    assert.equal(snapshot.totalCents, 2848);
  }
});

test('product name similarity never grants the exact-barcode Texas exemption', () => {
  for (const code of ['079100275403', '', '3606000577139']) {
    const snapshot = calculate([line({ code, name: 'CeraVe Acne Control Cleanser' })]);
    assert.equal(snapshot.taxableCents, 1000);
    assert.equal(snapshot.exemptCents, 0);
    assert.equal(snapshot.taxCents, 83);
    assert.ok(snapshot.assumptions.length > 0);
  }
});

test('explicit taxable and exempt line overrides take precedence', () => {
  const taxable = calculate([line({ code: '3606000577138', taxTreatment: 'taxable' })]);
  assert.equal(taxable.taxableCents, 1000);
  assert.equal(taxable.taxCents, 83);
  const exempt = calculate([line({ taxTreatment: 'exempt' })]);
  assert.equal(exempt.exemptCents, 1000);
  assert.equal(exempt.taxCents, 0);
});

test('Texas automatic exemption is not applied outside Texas', () => {
  const store = { ...OTHER_STORE, state: 'CA' };
  const snapshot = calculate([line({ code: '3606000577138' })], { storeRatePercent: 10, storeRateStoreId: store.id }, store);
  assert.equal(snapshot.ready, true);
  assert.equal(snapshot.state, 'CA');
  assert.equal(snapshot.taxableCents, 1000);
  assert.equal(snapshot.exemptCents, 0);
  assert.equal(snapshot.taxCents, 100);
});

test('discounted taxable and exempt totals reconcile with subtotal, discount and tax', () => {
  const snapshot = calculate([
    line({ id: 'exempt', code: '3606000577138', unitPriceCents: 1000, discountCents: 200 }),
    line({ id: 'taxable', unitPriceCents: 500, discountCents: 100 })
  ]);
  assert.equal(snapshot.subtotalCents, 1500);
  assert.equal(snapshot.discountCents, 300);
  assert.equal(snapshot.exemptCents, 800);
  assert.equal(snapshot.taxableCents, 400);
  assert.equal(snapshot.taxCents, 33);
  assert.equal(snapshot.totalCents, 1233);
  assert.equal(snapshot.totalCents, snapshot.subtotalCents - snapshot.discountCents + snapshot.taxCents);
});

test('missing unit price is pending with null tax and total rather than a zero-price item', () => {
  for (const unitPriceCents of [null, undefined]) assertPending(calculate([line({ unitPriceCents })]));
  const mixed = calculate([line(), line({ id: 'pending-price', unitPriceCents: null })]);
  assertPending(mixed);
});

test('invalid quantities, prices and discounts never produce NaN or a ready total', () => {
  for (const qty of [0, -1, 1.5, '2', NaN]) assertPending(calculate([line({ qty })]));
  for (const unitPriceCents of [-1, 1.5, NaN, Infinity, '1000']) assertPending(calculate([line({ unitPriceCents })]));
  for (const discountCents of [-1, 1001, 1.5, NaN, Infinity, '100']) assertPending(calculate([line({ discountCents })]));
});

test('valid manual rates include zero and twenty; empty and invalid rates stay pending', () => {
  for (const rate of [0, 8.25, 8.1234, 20]) {
    const snapshot = calculate([line()], { storeRatePercent: rate, storeRateStoreId: OTHER_STORE.id }, OTHER_STORE);
    assert.equal(snapshot.ready, true);
    assert.equal(snapshot.ratePercent, rate);
    assert.equal(snapshot.taxCents, Math.round(1000 * rate / 100));
  }
  for (const rate of [null, '', -1, 20.01, NaN, Infinity, 'bad']) assertPending(calculate([line()], { storeRatePercent: rate, storeRateStoreId: OTHER_STORE.id }, OTHER_STORE));
});

test('a manual store override cannot follow the user to a different store', () => {
  assertPending(calculate([line()], { storeRatePercent: 9, storeRateStoreId: STORE.id }, OTHER_STORE));
  const snapshot = calculate([line()], { storeRatePercent: 9, storeRateStoreId: OTHER_STORE.id }, OTHER_STORE);
  assert.equal(snapshot.ready, true);
  assert.equal(snapshot.ratePercent, 9);
});

test('shipping requires its own address, state and explicit rate; no automatic shipping rate', () => {
  const shipping = { basis: 'shipping', shippingAddress: '100 Example Ave, Sample City', shippingState: 'CA', shippingRatePercent: 10 };
  const ready = calculate([line()], shipping);
  assert.equal(ready.ready, true);
  assert.equal(ready.basis, 'shipping');
  assert.equal(ready.state, 'CA');
  assert.equal(ready.address, shipping.shippingAddress);
  assert.equal(ready.ratePercent, 10);
  assert.equal(ready.taxCents, 100);
  for (const changes of [{ shippingAddress: '' }, { shippingState: '' }, { shippingRatePercent: null }, { shippingRatePercent: '' }]) assertPending(calculate([line()], { ...shipping, ...changes }));
  assertPending(calculate([line()], { ...shipping, shippingState: 'TX', shippingRatePercent: null }));
});

test('shipping destination controls the Texas exemption, independently of selected store', () => {
  const base = { basis: 'shipping', shippingAddress: '100 Synthetic Address', shippingRatePercent: 10 };
  const toCalifornia = calculate([line({ code: '3606000577138' })], { ...base, shippingState: 'CA' });
  assert.equal(toCalifornia.taxableCents, 1000);
  assert.equal(toCalifornia.taxCents, 100);
  const toTexas = calculate([line({ code: '3606000577138' })], { ...base, shippingState: 'TX' }, { ...OTHER_STORE, state: 'CA' });
  assert.equal(toTexas.exemptCents, 1000);
  assert.equal(toTexas.taxCents, 0);
});

test('calculate returns a deeply frozen independent snapshot without mutating inputs', () => {
  const lines = [line()];
  const config = settings();
  const store = { ...STORE };
  const before = JSON.stringify({ lines, config, store });
  const snapshot = tax.calculate(lines, config, store);
  assert.equal(JSON.stringify({ lines, config, store }), before);
  assertDeepFrozen(snapshot);
  assert.notEqual(snapshot.lines, lines);
  assert.notEqual(snapshot.lines[0], lines[0]);
  lines[0].name = 'Changed after calculation';
  lines[0].qty = 99;
  store.address = 'Changed address';
  config.storeRatePercent = 20;
  assert.equal(snapshot.subtotalCents, 1000);
  assert.notEqual(snapshot.lines[0].name, lines[0].name);
  assert.throws(() => { snapshot.lines[0].name = 'Mutation'; }, TypeError);
});

test('normalization does not silently turn unknown rates into zero or mutate settings', () => {
  const input = settings({ storeRatePercent: '', shippingRatePercent: '' });
  const before = JSON.stringify(input);
  const normalized = tax.normalize(input, OTHER_STORE);
  assert.equal(normalized.storeRatePercent, null);
  assert.equal(normalized.shippingRatePercent, null);
  assert.equal(JSON.stringify(input), before);
});

test('editor and receipt HTML safely handle malicious names and addresses', () => {
  const attack = '\"><img src=x onerror="alert(1)"><script>alert(2)</script>&';
  const store = { ...STORE, name: attack, address: attack };
  const config = settings({ basis: 'shipping', shippingAddress: attack, shippingState: 'TX', shippingRatePercent: 8.25 });
  const snapshot = tax.calculate([line({ name: attack })], config, store);
  for (const html of [tax.editorHTML(config, store), tax.receiptHTML(snapshot)]) {
    assert.equal(typeof html, 'string');
    assert.equal(html.includes(attack), false);
    assert.doesNotMatch(html, /<script\b/i);
    assert.doesNotMatch(html, /<img\b/i);
    assert.doesNotMatch(html, /onerror\s*=\s*["']?alert/i);
  }
});
