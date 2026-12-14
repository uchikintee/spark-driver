/* Store directory: https://bluecartapi.ams3.cdn.digitaloceanspaces.com/walmart-stores.json
 * Store identity is not inventory evidence. All product eligibility is checked by the server. */
(function (global) {
    'use strict';
    const KEY = 'driver-kit:walmart-selected-store:v2';
    let selected = null, rows = null, loading = null, dialog = null, opener = null;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const copy = s => s ? { ...s } : null;
    const title = s => String(s || '').replace(/\b\w/g, c => c.toUpperCase());
    function normalize(r) { const id = String(r?.store_id || ''); if (!/^\d{1,6}$/.test(id))
        return null; let u; try {
        u = new URL(r.canonical_url);
        if (u.protocol !== 'https:' || u.hostname !== 'www.walmart.com' || !u.pathname.startsWith('/store/' + id + '-'))
            return null;
    }
    catch {
        return null;
    } return { id, storeId: id, retailer: 'Walmart', name: String(r.store_name || 'Walmart Store #' + id).slice(0, 150), address: String(r.address || '').slice(0, 250), city: title(r.city).slice(0, 100), state: String(r.state || '').toUpperCase().slice(0, 20), postalCode: String(r.postal_code || '').slice(0, 15), url: u.href }; }
    try {
        const stored = JSON.parse(global.localStorage.getItem(KEY) || 'null');
        const id = String(stored?.storeId || stored?.id || '');
        if (stored?.chosen === true && /^\d{1,6}$/.test(id))
            selected = { id, storeId: id, retailer: 'Walmart', name: 'Walmart Store #' + id, address: '', city: '', state: '', postalCode: '', url: 'https://www.walmart.com/store/' + id };
    }
    catch { }
    function emit(previousStore) { global.dispatchEvent(new CustomEvent('walmart-store-change', { detail: { store: copy(selected), previousStore: copy(previousStore) } })); }
    function persist() { try {
        global.localStorage.setItem(KEY, JSON.stringify(selected ? { chosen: true, ...selected } : { chosen: false }));
    }
    catch { } }
    async function ready() { if (rows)
        return copy(selected); if (!loading)
        loading = (async () => { const response = await fetch('/assets/walmart-stores.json', { credentials: 'same-origin', mode: 'same-origin', headers: { Accept: 'application/json' } }); if (!response.ok)
            throw new Error('The store directory is unavailable. Try again.'); const data = await response.json(); if (!Array.isArray(data))
            throw new Error('The store directory could not be read.'); rows = data.map(normalize).filter(Boolean); if (!rows.length)
            throw new Error('The store directory is empty.'); const before = selected; selected = selected ? (rows.find(r => r.id === selected.id) || null) : null; persist(); if (JSON.stringify(before) !== JSON.stringify(selected))
            emit(before); return copy(selected); })().catch(error => { loading = null; throw error; }); return loading; }
    async function set(id) { await ready(); const match = rows.find(r => r.id === String(id)); if (!match)
        throw new Error('Choose a store from the Walmart directory.'); const before = selected; selected = copy(match); persist(); if (before?.id !== selected.id)
        emit(before); return copy(selected); }
    function clear() { const before = selected; selected = null; persist(); if (before) emit(before); return null; }
    function close() { if (!dialog)
        return; dialog.close(); dialog.remove(); dialog = null; opener?.focus?.(); }
    async function open(preset) {
        close();
        opener = document.activeElement;
        const d = document.createElement('dialog');
        dialog = d;
        d.className = 'ws-dialog';
        d.setAttribute('aria-labelledby', 'ws-title');
        d.innerHTML = '<div class="ws-head"><div><h2 id="ws-title">Choose your Walmart</h2><p>Pick a store, or keep no location and search nearby.</p></div><button type="button" class="ws-close" aria-label="Close store picker">×</button></div><div class="ws-body"><label class="ws-label" for="ws-search">Find a store</label><input id="ws-search" type="search" autocomplete="postal-code" placeholder="ZIP, city or store #" value="' + esc(preset || selected?.postalCode || selected?.city || '') + '"><p class="ws-status" role="status" aria-live="polite">Loading the store directory…</p><div class="ws-results"></div><p class="ws-foot">Store addresses from the <a href="https://bluecartapi.ams3.cdn.digitaloceanspaces.com/walmart-stores.json" target="_blank" rel="noopener noreferrer">Walmart store directory supplied by BlueCart</a>. With no location, search lists the nearest stores and the inventory reported for each result.</p></div>';
        d.querySelector('.ws-close').onclick = close;
        d.addEventListener('cancel', e => { e.preventDefault(); close(); });
        document.body.append(d);
        d.showModal();
        d.querySelector('input').oninput = () => render(d);
        try {
            await ready();
            if (dialog === d)
                render(d);
        }
        catch (error) {
            if (dialog !== d)
                return;
            d.querySelector('.ws-status').textContent = error.message;
            d.querySelector('.ws-results').innerHTML = '<button class="ws-retry" type="button">Try again</button>';
            d.querySelector('.ws-retry').onclick = () => open();
        }
    }
    function render(d) { if (dialog !== d || !rows)
        return; const query = d.querySelector('input').value.trim().toLowerCase(), words = query.split(/\s+/).filter(Boolean); const matches = rows.filter(r => words.every(w => [r.name, r.address, r.city, r.state, r.postalCode, r.id].join(' ').toLowerCase().includes(w))).sort((a, b) => (a.id === selected?.id ? -1 : b.id === selected?.id ? 1 : 0)); const visible = matches.slice(0, 60); const none = '<button type="button" class="ws-store ' + (!selected ? 'ws-selected' : '') + '" data-ws-none><span><strong>What\'s near</strong><small>No store is selected. Search checks the website and the nearest stores.</small></span><b>' + (!selected ? 'Selected' : 'Use') + '</b></button>'; d.querySelector('.ws-status').textContent = matches.length ? (matches.length + ' ' + (matches.length === 1 ? 'store' : 'stores') + ' found' + (matches.length > 60 ? ' · showing the first 60. Add a ZIP or city to narrow the list.' : '.')) : 'No store matches that search. Try a ZIP, city or store number.'; d.querySelector('.ws-results').innerHTML = none + visible.map(r => '<button type="button" class="ws-store ' + (r.id === selected?.id ? 'ws-selected' : '') + '" data-ws-id="' + esc(r.id) + '"><span><strong>' + esc(r.name) + '</strong><small>' + esc(r.address) + '</small><small>Walmart Store #' + esc(r.id) + '</small></span><b>' + (r.id === selected?.id ? 'Selected' : 'Select') + '</b></button>').join(''); d.querySelector('[data-ws-none]').onclick = () => { clear(); close(); }; d.querySelectorAll('[data-ws-id]').forEach(b => b.onclick = async () => { b.disabled = true; try {
        await set(b.dataset.wsId);
        close();
    }
    catch (error) {
        d.querySelector('.ws-status').textContent = error.message;
        b.disabled = false;
    } }); }
    const style = document.createElement('style');
    style.textContent = '.ws-dialog{padding:0;border:0;border-radius:20px;width:min(95vw,620px);max-height:90dvh;overflow:auto;background:white;color:#17212e;font:16px/1.45 system-ui;box-shadow:0 28px 90px #0005}.ws-dialog::backdrop{background:#132238aa;backdrop-filter:blur(3px)}.ws-head{display:flex;gap:20px;align-items:center;padding:22px;border-bottom:1px solid #dfe6ed;position:sticky;top:0;background:#fff}.ws-head h2{font-size:23px;letter-spacing:-.5px;margin:0}.ws-head p{font-size:14px;color:#607081;margin:7px 0 0}.ws-close{margin-left:auto;flex:none;width:44px;height:44px;border:0;border-radius:50%;font-size:26px;background:#eef2f6;cursor:pointer}.ws-body{padding:20px 22px}.ws-label{display:block;font-size:14px;font-weight:700;margin-bottom:8px}.ws-dialog input{box-sizing:border-box;width:100%;min-height:48px;border:1px solid #b7c4d0;border-radius:10px;padding:12px;font:16px system-ui;background:white;color:#17212e}.ws-status,.ws-foot{font-size:13px;color:#647384}.ws-results{display:grid;gap:10px}.ws-store{border:1px solid #dbe3ea;border-radius:12px;display:flex;gap:10px;align-items:center;text-align:left;background:#fff;padding:15px;color:#17212e;font:15px system-ui;cursor:pointer;min-height:86px}.ws-store span{flex:1}.ws-store strong{display:block;margin-bottom:7px}.ws-store small{display:block;font-size:13px;line-height:1.4;color:#607180}.ws-store b{font-size:12px;color:#1769aa}.ws-selected{border-color:#1769aa;background:#f0f7fd}.ws-foot{border-top:1px solid #e1e6ec;padding-top:16px;margin-top:20px}.ws-foot a{color:#245f8d}.ws-dialog :focus-visible{outline:3px solid #69a6d6;outline-offset:3px}.ws-retry{background:#1769aa;color:white;border:0;border-radius:8px;padding:13px 20px;font:700 15px system-ui;cursor:pointer}';
    global.StoreSelection = Object.freeze({ get: () => copy(selected), open, close, set, clear, ready, version: '1.1.0' });
    try { document.head.append(style); } catch { }
    ready().catch(() => { });
})(window);
