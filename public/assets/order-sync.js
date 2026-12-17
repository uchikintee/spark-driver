/* Shared shopping orders. A phone uploads the orders it saved and receives every phone's list. */
(function (global) {
  'use strict';
  const tokenKey = 'driver-kit:sync-token:v1';
  function token() {
    try { return global.sessionStorage.getItem(tokenKey) || ''; }
    catch { return ''; }
  }
  function remember(value) {
    try { global.sessionStorage.setItem(tokenKey, value); }
    catch { /* Sharing waits until this browser can store the sign-in. */ }
  }
  async function signIn(name, password) {
    let response;
    try {
      response = await global.fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ email: String(name || ''), password: String(password || '') })
      });
    } catch { return false; }
    const body = await response.json().catch(() => ({}));
    if (!response.ok || typeof body.token !== 'string' || !body.token) return false;
    remember(body.token);
    return true;
  }
  async function refresh(orders) {
    const auth = token();
    if (!auth) return { ok: false, code: 'SIGN_IN' };
    let response;
    try {
      response = await global.fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', authorization: 'Bearer ' + auth },
        body: JSON.stringify({ orders: Array.isArray(orders) ? orders.slice(0, 40) : [] })
      });
    } catch { return { ok: false, code: 'OFFLINE' }; }
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) return { ok: false, code: 'SIGN_IN' };
    if (!response.ok || !Array.isArray(body.orders)) return { ok: false, code: 'OFFLINE' };
    return { ok: true, orders: body.orders };
  }
  global.OrderSync = Object.freeze({
    ready: () => Boolean(token()),
    signIn,
    refresh
  });
})(window);
