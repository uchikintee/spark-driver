const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function harness(kind = 'swipe') {
  function element(tag = 'DIV') {
    const listeners = {}, attrs = {}, styles = {}, children = new Map(), classes = new Set();
    return {
      tagName: tag, dataset: {}, isConnected: true, disabled: false, textContent: '', listeners, attrs, styles,
      style: { setProperty(name, value) { styles[name] = value; } },
      classList: { add(...names) { names.forEach(name => classes.add(name)); }, remove(...names) { names.forEach(name => classes.delete(name)); }, contains(name) { return classes.has(name); } },
      getAttribute(name) { return attrs[name] ?? null; }, setAttribute(name, value) { attrs[name] = String(value); }, removeAttribute(name) { delete attrs[name]; },
      getBoundingClientRect() { return { width: 360, height: 400, left: 0, top: 0 }; },
      querySelector(selector) { if (!children.has(selector)) children.set(selector, element('SPAN')); return children.get(selector); },
      querySelectorAll() { return []; }, matches() { return false; },
      addEventListener(name, fn) { (listeners[name] ||= []).push(fn); },
      dispatchEvent(event) { events.push(event); return !reject; },
      setPointerCapture(id) { this.capture = id; }, hasPointerCapture(id) { return this.capture === id; }, releasePointerCapture() { this.capture = null; }, focus() { this.focused = true; }
    };
  }
  const events = []; let reject = false;
  const node = element();
  if (kind === 'swipe') node.dataset = { swipeAction: 'arrive-store', swipeLabel: 'Confirm arrival' };
  const handle = kind === 'sheet' ? node.querySelector('[data-sheet-handle]') : kind === 'dismiss' ? node.querySelector('[data-sheet-dismiss-handle]') : node;
  handle.tagName = 'BUTTON';
  const selector = kind === 'swipe' ? '[data-swipe-action]' : kind === 'sheet' ? '[data-driver-sheet]' : '[data-driver-dismiss-sheet]';
  const document = { querySelectorAll(value) { return value === selector ? [node] : []; } };
  const context = { window: {}, document, CustomEvent: class { constructor(type, options = {}) { this.type = type; Object.assign(this, options); } } };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/assets/driver-gestures.js'), 'utf8'), context);
  const api = context.window.DriverGestures;
  api.init();
  function fire(type, options = {}) {
    const event = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: 25, clientY: 25, detail: 1, preventDefault() { this.prevented = true; }, stopPropagation() {}, ...options };
    for (const fn of handle.listeners[type] || []) fn(event);
    return event;
  }
  return { node, handle, api, events, fire, reject() { reject = true; } };
}
test('swipe confirms once after a completed drag, including the trailing browser click', () => {
  const h = harness(); h.api.init();
  assert.equal(h.node.listeners.pointerdown.length, 1);
  h.fire('pointerdown'); h.fire('pointermove', { clientX: 293 }); h.fire('pointerup', { clientX: 293 });
  h.fire('click'); h.fire('pointerup', { clientX: 293 }); h.fire('keydown', { key: 'Enter' });
  assert.equal(h.events.length, 1); assert.equal(h.events[0].detail.action, 'arrive-store');
  assert.equal(h.node.attrs['aria-disabled'], 'true'); assert.equal(h.node.styles['--swipe-x'], '300px');
});
test('short drags and taps at either end never confirm', () => {
  const h = harness();
  h.fire('pointerdown'); h.fire('pointerup'); h.fire('click');
  h.fire('pointerdown', { clientX: 325 }); h.fire('pointerup', { clientX: 325 }); h.fire('click');
  h.fire('pointerdown'); h.fire('pointermove', { clientX: 275 }); h.fire('pointerup', { clientX: 275 });
  assert.equal(h.events.length, 0); assert.equal(h.node.styles['--swipe-x'], '0px'); assert.equal(h.node.capture, null);
});
test('pointer cancellation or lost capture resets even after crossing the threshold', () => {
  for (const type of ['pointercancel', 'lostpointercapture']) {
    const h = harness(); h.fire('pointerdown'); h.fire('pointermove', { clientX: 350 }); h.fire(type); h.fire('pointerup', { clientX: 350 });
    assert.equal(h.events.length, 0); assert.equal(h.node.styles['--swipe-x'], '0px'); assert.equal(h.node.classList.contains('is-dragging'), false);
  }
});
test('keyboard and assistive activation confirm once without requiring a pointer', () => {
  for (const activation of ['Enter', ' ', 'assistive']) {
    const h = harness();
    if (activation === 'assistive') h.fire('click', { detail: 0 });
    else { h.fire('keydown', { key: activation, repeat: true }); assert.equal(h.events.length, 0); h.fire('keydown', { key: activation }); }
    h.fire('click', { detail: 0 });
    assert.equal(h.events.length, 1);
  }
});
test('disabled, secondary pointers, and a detached control cannot commit a transition', () => {
  const disabled = harness(); disabled.node.disabled = true; disabled.fire('keydown', { key: 'Enter' }); disabled.fire('pointerdown'); disabled.fire('pointermove', { clientX: 350 }); disabled.fire('pointerup'); assert.equal(disabled.events.length, 0);
  const detached = harness(); detached.fire('pointerdown'); detached.fire('pointermove', { clientX: 350 }); detached.node.isConnected = false; detached.fire('pointerup'); assert.equal(detached.events.length, 0); assert.equal(detached.node.styles['--swipe-x'], '0px');
  const secondary = harness(); secondary.fire('pointerdown', { isPrimary: false }); secondary.fire('pointermove', { clientX: 350 }); secondary.fire('pointerup'); assert.equal(secondary.events.length, 0);
});
test('a caller-rejected transition resets for retry and Escape cancels a drag', () => {
  const h = harness(); h.reject(); h.fire('keydown', { key: 'Enter' }); assert.equal(h.events.length, 1); assert.equal(h.node.attrs['aria-disabled'], undefined); assert.equal(h.node.styles['--swipe-x'], '0px');
  h.fire('pointerdown'); h.fire('pointermove', { clientX: 350 }); h.fire('keydown', { key: 'Escape' }); h.fire('pointerup'); assert.equal(h.events.length, 1);
});
test('sheet handle toggles on tap, collapses on down swipe and expands on up swipe', () => {
  const h = harness('sheet'); assert.equal(h.node.dataset.sheetExpanded, 'true');
  h.fire('pointerdown'); h.fire('pointermove', { clientY: 100 }); h.fire('pointerup', { clientY: 100 }); h.fire('click');
  assert.equal(h.node.dataset.sheetExpanded, 'false'); assert.equal(h.events.length, 1);
  h.fire('pointerdown', { clientY: 100 }); h.fire('pointermove', { clientY: 25 }); h.fire('pointerup', { clientY: 25 }); h.fire('click');
  assert.equal(h.node.dataset.sheetExpanded, 'true'); assert.equal(h.events.length, 2);
  h.fire('click', { detail: 0 }); assert.equal(h.node.dataset.sheetExpanded, 'false');
});
test('dismiss sheet emits only after sufficient downward drag; cancel and short drag snap back', () => {
  const h = harness('dismiss');
  h.fire('pointerdown'); h.fire('pointermove', { clientY: 80 }); h.fire('pointerup', { clientY: 80 }); assert.equal(h.events.length, 0);
  h.fire('pointerdown'); h.fire('pointermove', { clientY: 200 }); h.fire('pointercancel'); h.fire('pointerup'); assert.equal(h.events.length, 0);
  h.fire('pointerdown'); h.fire('pointermove', { clientY: 200 }); h.fire('pointerup'); h.fire('click'); assert.equal(h.events.length, 1); assert.equal(h.events[0].type, 'driver-sheet-dismiss'); assert.equal(h.node.styles['--sheet-dismiss-y'], '0px');
});
