/* App-owned touch controls. State transitions remain guarded by the caller. */
(function () {
  'use strict';
  const controls = new WeakMap();
  const sheets = new WeakMap();
  const dismissSheets = new WeakMap();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  const unavailable = node => !node.isConnected || node.disabled || node.getAttribute('aria-disabled') === 'true';
  function matching(root, selector) {
    const nodes = [...root.querySelectorAll(selector)];
    if (root.matches && root.matches(selector)) nodes.unshift(root);
    return nodes;
  }
  function release(node, pointerId) {
    try { if (node.hasPointerCapture(pointerId)) node.releasePointerCapture(pointerId); } catch (_) { /* Detached nodes have no capture. */ }
  }
  function enhanceSwipe(node) {
    if (controls.has(node)) return;
    const label = node.dataset.swipeLabel || node.textContent.trim() || 'Slide to confirm';
    const action = node.dataset.swipeAction;
    if (!action) return;
    const state = { pointer: null, startX: 0, travel: 1, progress: 0, completed: false };
    controls.set(node, state);
    node.classList.add('driver-swipe');
    if (node.tagName !== 'BUTTON') { node.setAttribute('role', 'button'); node.tabIndex = 0; }
    else node.type = 'button';
    node.setAttribute('aria-label', label + '. Slide right, or press Enter or Space to confirm.');
    node.innerHTML = '<span class="driver-swipe-fill" aria-hidden="true"></span><span class="driver-swipe-label"></span><span class="driver-swipe-knob" aria-hidden="true">' + chevron + '</span>';
    node.querySelector('.driver-swipe-label').textContent = label;
    function setPosition(progress) {
      state.progress = clamp(progress, 0, 1);
      node.style.setProperty('--swipe-x', (state.progress * state.travel) + 'px');
      node.style.setProperty('--swipe-progress', String(state.progress));
    }
    function cancel() {
      const oldPointer = state.pointer;
      state.pointer = null;
      node.classList.remove('is-dragging');
      setPosition(0);
      if (oldPointer !== null) release(node, oldPointer);
    }
    function complete() {
      if (state.completed || unavailable(node)) return;
      state.completed = true;
      const oldPointer = state.pointer;
      state.pointer = null;
      node.classList.remove('is-dragging');
      node.classList.add('is-complete');
      node.setAttribute('aria-disabled', 'true');
      state.travel = Math.max(1, node.getBoundingClientRect().width - 60);
      setPosition(1);
      if (oldPointer !== null) release(node, oldPointer);
      const accepted = node.dispatchEvent(new CustomEvent('driver-swipe-complete', {
        bubbles: true, cancelable: true, detail: { action }
      }));
      if (!accepted) reset(node);
    }
    state.cancel = cancel;
    state.position = setPosition;
    node.addEventListener('pointerdown', event => {
      if (state.completed || unavailable(node) || state.pointer !== null || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const box = node.getBoundingClientRect();
      // Start on the thumb. Tapping the destination must never confirm an order.
      if (event.clientX - box.left > 66 || event.clientX < box.left) return;
      state.pointer = event.pointerId;
      state.startX = event.clientX;
      state.travel = Math.max(1, box.width - 60);
      node.classList.add('is-dragging');
      try { node.setPointerCapture(event.pointerId); } catch (_) { cancel(); return; }
      event.preventDefault();
      node.focus({ preventScroll: true });
    });
    node.addEventListener('pointermove', event => {
      if (state.pointer !== event.pointerId) return;
      if (unavailable(node)) { cancel(); return; }
      setPosition((event.clientX - state.startX) / state.travel);
      event.preventDefault();
    });
    node.addEventListener('pointerup', event => {
      if (state.pointer !== event.pointerId) return;
      event.preventDefault();
      if (unavailable(node)) { cancel(); return; }
      const enough = state.progress >= 0.88;
      if (enough) complete(); else cancel();
    });
    for (const name of ['pointercancel', 'lostpointercapture']) node.addEventListener(name, event => {
      if (state.pointer === event.pointerId) cancel();
    });
    node.addEventListener('keydown', event => {
      if (event.key === 'Escape') { cancel(); return; }
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) complete();
    });
    node.addEventListener('click', event => {
      // Assistive technology dispatches a click without a pointer. Physical taps
      // and the synthetic click following a drag cannot commit the transition.
      event.preventDefault();
      event.stopPropagation();
      if (event.detail === 0) complete();
    });
    node.addEventListener('blur', () => { if (!state.completed) cancel(); });
  }
  function reset(node) {
    const state = controls.get(node);
    if (!state) return;
    state.completed = false;
    node.classList.remove('is-complete');
    node.removeAttribute('aria-disabled');
    state.cancel();
  }
  function enhanceSheet(sheet) {
    if (sheets.has(sheet)) return;
    const handle = sheet.querySelector('[data-sheet-handle]');
    if (!handle) return;
    const state = { pointer: null, startY: 0, delta: 0, suppressClick: false };
    sheets.set(sheet, state);
    sheet.classList.add('driver-sheet');
    if (!sheet.dataset.sheetExpanded) sheet.dataset.sheetExpanded = 'true';
    handle.setAttribute('aria-expanded', sheet.dataset.sheetExpanded);
    handle.setAttribute('aria-label', 'Expand or collapse item details');
    if (handle.tagName !== 'BUTTON') { handle.setAttribute('role', 'button'); handle.tabIndex = 0; }
    else handle.type = 'button';
    function expand(value) {
      sheet.dataset.sheetExpanded = String(value);
      handle.setAttribute('aria-expanded', String(value));
      sheet.dispatchEvent(new CustomEvent('driver-sheet-change', { bubbles: true, detail: { expanded: value } }));
    }
    function cancel() {
      const pointer = state.pointer;
      state.pointer = null;
      sheet.classList.remove('is-dragging');
      sheet.style.setProperty('--sheet-drag', '0px');
      if (pointer !== null) release(handle, pointer);
    }
    handle.addEventListener('pointerdown', event => {
      if (unavailable(handle) || state.pointer !== null || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      state.pointer = event.pointerId;
      state.startY = event.clientY;
      state.delta = 0;
      state.suppressClick = false;
      try { handle.setPointerCapture(event.pointerId); } catch (_) { cancel(); return; }
      sheet.classList.add('is-dragging');
      event.preventDefault();
    });
    handle.addEventListener('pointermove', event => {
      if (state.pointer !== event.pointerId) return;
      state.delta = event.clientY - state.startY;
      sheet.style.setProperty('--sheet-drag', clamp(state.delta * 0.35, -22, 52) + 'px');
      event.preventDefault();
    });
    handle.addEventListener('pointerup', event => {
      if (state.pointer !== event.pointerId) return;
      const delta = state.delta;
      state.suppressClick = true;
      cancel();
      if (Math.abs(delta) < 8) expand(sheet.dataset.sheetExpanded !== 'true');
      else if (delta > 38) expand(false);
      else if (delta < -38) expand(true);
      event.preventDefault();
    });
    for (const name of ['pointercancel', 'lostpointercapture']) handle.addEventListener(name, event => {
      if (state.pointer === event.pointerId) { state.suppressClick = true; cancel(); }
    });
    handle.addEventListener('click', event => {
      event.preventDefault();
      if (event.detail > 0 && state.suppressClick) { state.suppressClick = false; return; }
      expand(sheet.dataset.sheetExpanded !== 'true');
    });
    handle.addEventListener('keydown', event => {
      if (event.key === 'Escape') { cancel(); return; }
      if (event.key !== 'Enter' && event.key !== ' ') return;
      // Native buttons already produce the accessible click.
      if (handle.tagName === 'BUTTON') return;
      event.preventDefault();
      if (!event.repeat) expand(sheet.dataset.sheetExpanded !== 'true');
    });
  }
  function enhanceDismiss(sheet) {
    if (dismissSheets.has(sheet)) return;
    const handle = sheet.querySelector('[data-sheet-dismiss-handle]');
    if (!handle) return;
    const state = { pointer: null, startY: 0, delta: 0 };
    dismissSheets.set(sheet, state);
    sheet.classList.add('driver-dismiss-sheet');
    handle.setAttribute('aria-label', 'Drag down to close');
    if (handle.tagName === 'BUTTON') handle.type = 'button';
    function cancel() {
      const pointer = state.pointer;
      state.pointer = null;
      sheet.classList.remove('is-dragging');
      sheet.style.setProperty('--sheet-dismiss-y', '0px');
      if (pointer !== null) release(handle, pointer);
    }
    handle.addEventListener('pointerdown', event => {
      if (unavailable(handle) || state.pointer !== null || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      state.pointer = event.pointerId;
      state.startY = event.clientY;
      state.delta = 0;
      try { handle.setPointerCapture(event.pointerId); } catch (_) { cancel(); return; }
      sheet.classList.add('is-dragging');
      event.preventDefault();
    });
    handle.addEventListener('pointermove', event => {
      if (state.pointer !== event.pointerId) return;
      state.delta = Math.max(0, event.clientY - state.startY);
      sheet.style.setProperty('--sheet-dismiss-y', Math.min(state.delta, 420) + 'px');
      event.preventDefault();
    });
    handle.addEventListener('pointerup', event => {
      if (state.pointer !== event.pointerId) return;
      const enough = state.delta >= Math.min(100, sheet.getBoundingClientRect().height * 0.25);
      cancel();
      event.preventDefault();
      if (enough) sheet.dispatchEvent(new CustomEvent('driver-sheet-dismiss', { bubbles: true, cancelable: true }));
    });
    for (const name of ['pointercancel', 'lostpointercapture']) handle.addEventListener(name, event => {
      if (state.pointer === event.pointerId) cancel();
    });
    // The existing close button provides the keyboard/assistive close action.
    handle.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); });
    handle.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) sheet.dispatchEvent(new CustomEvent('driver-sheet-dismiss', { bubbles: true, cancelable: true }));
    });
  }
  window.DriverGestures = Object.freeze({
    init(root = document) {
      matching(root, '[data-swipe-action]').forEach(enhanceSwipe);
      matching(root, '[data-driver-sheet]').forEach(enhanceSheet);
      matching(root, '[data-driver-dismiss-sheet]').forEach(enhanceDismiss);
    },
    reset
  });
})();
