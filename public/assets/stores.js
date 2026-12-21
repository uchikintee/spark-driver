/* Store directories: Walmart from BlueCart, Sam's Club from public club pages.
 * Store identity is not inventory evidence. All product eligibility is checked by the server. */
(function (global) {
    'use strict';
    const KEY = 'driver-kit:walmart-selected-store:v2';
    let selected = null, lastWalmart = null, rows = null, loading = null, dialog = null, opener = null;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const copy = s => s ? { ...s } : null;
    const title = s => String(s || '').replace(/\b\w/g, c => c.toUpperCase());
    const clubRetailer = value => /sam'?s\s*club/i.test(String(value || ''));
    function walmartRow(r) { const id = String(r?.store_id || ''); if (!/^\d{1,6}$/.test(id))
        return null; let u; try {
        u = new URL(r.canonical_url);
        if (u.protocol !== 'https:' || u.hostname !== 'www.walmart.com' || !u.pathname.startsWith('/store/' + id + '-'))
            return null;
    }
    catch {
        return null;
    } return { id, storeId: id, retailer: 'Walmart', name: String(r.store_name || 'Walmart Store #' + id).slice(0, 150), address: String(r.address || '').slice(0, 250), city: title(r.city).slice(0, 100), state: String(r.state || '').toUpperCase().slice(0, 20), postalCode: String(r.postal_code || '').slice(0, 15), url: u.href }; }
    function clubRow(r) { const storeId = String(r?.store_id || ''); if (!/^\d{1,6}$/.test(storeId))
        return null; let u; try {
        u = new URL(r.canonical_url || ('https://www.samsclub.com/club/' + storeId));
        if (u.protocol !== 'https:' || u.hostname !== 'www.samsclub.com' || !u.pathname.startsWith('/club/' + storeId))
            return null;
    }
    catch {
        return null;
    } const city = title(r.city).slice(0, 100), name = String(r.store_name || ("Sam's Club #" + storeId)).slice(0, 150); return { id: 'sams-' + storeId, storeId, retailer: "Sam's Club", name, address: String(r.address || '').slice(0, 250), city, state: String(r.state || '').toUpperCase().slice(0, 20), postalCode: String(r.postal_code || '').slice(0, 15), url: u.href }; }
    function sameStore(a, b) { return !!(a && b && a.id === b.id && a.retailer === b.retailer); }
    function customStore(stored) {
        const club = clubRetailer(stored?.retailer) || String(stored?.id || '').startsWith('sams-');
        const storeId = String(stored?.storeId || stored?.id || '').replace(/^sams-/, '');
        if (!/^\d{1,6}$/.test(storeId))
            return null;
        const address = String(stored.address || '').trim().slice(0, 250), city = title(stored.city).slice(0, 100), state = String(stored.state || '').trim().toUpperCase().slice(0, 20), postalCode = String(stored.postalCode || '').trim().slice(0, 15);
        if (!address || !city || !state || !postalCode)
            return null;
        const name = String(stored.name || (club ? "Sam's Club #" + storeId : 'Walmart Store #' + storeId)).trim().slice(0, 150);
        return { id: club ? 'sams-' + storeId : storeId, storeId, retailer: club ? "Sam's Club" : 'Walmart', name, address, city, state, postalCode, url: '', custom: true };
    }
    function nextCustomId() {
        const used = new Set((rows || []).map(r => r.storeId));
        if (selected?.storeId)
            used.add(selected.storeId);
        if (lastWalmart?.storeId)
            used.add(lastWalmart.storeId);
        for (let n = 900001; n <= 999999; n++)
            if (!used.has(String(n)))
                return String(n);
        return String(Date.now()).slice(-6);
    }
    try {
        const stored = JSON.parse(global.localStorage.getItem(KEY) || 'null');
        const id = String(stored?.storeId || stored?.id || '');
        if (stored?.chosen === true && stored.custom === true)
            selected = customStore(stored);
        else if (stored?.chosen === true && /^\d{1,6}$/.test(id.replace(/^sams-/, ''))) {
            if (clubRetailer(stored.retailer) || String(stored.id || '').startsWith('sams-'))
                selected = { id: 'sams-' + id.replace(/^sams-/, ''), storeId: id.replace(/^sams-/, ''), retailer: "Sam's Club", name: stored.name || ("Sam's Club #" + id.replace(/^sams-/, '')), address: stored.address || '', city: stored.city || '', state: stored.state || '', postalCode: stored.postalCode || '', url: stored.url || ('https://www.samsclub.com/club/' + id.replace(/^sams-/, '')) };
            else
                selected = { id, storeId: id, retailer: 'Walmart', name: stored.name || ('Walmart Store #' + id), address: stored.address || '', city: stored.city || '', state: stored.state || '', postalCode: stored.postalCode || '', url: stored.url || ('https://www.walmart.com/store/' + id) };
        }
        const prior = stored?.lastWalmart;
        if (prior?.custom === true)
            lastWalmart = customStore({ ...prior, retailer: 'Walmart', id: String(prior.storeId || prior.id || '') });
        else if (prior && /^\d{1,6}$/.test(String(prior.storeId || prior.id || '')))
            lastWalmart = { id: String(prior.storeId || prior.id), storeId: String(prior.storeId || prior.id), retailer: 'Walmart', name: prior.name || ('Walmart Store #' + (prior.storeId || prior.id)), address: prior.address || '', city: prior.city || '', state: prior.state || '', postalCode: prior.postalCode || '', url: prior.url || '' };
        else if (selected?.retailer === 'Walmart')
            lastWalmart = copy(selected);
    }
    catch { }
    function emit(previousStore) { global.dispatchEvent(new CustomEvent('walmart-store-change', { detail: { store: copy(selected), previousStore: copy(previousStore) } })); }
    function persist() { try {
        global.localStorage.setItem(KEY, JSON.stringify(selected ? { chosen: true, ...selected, lastWalmart: lastWalmart || null } : { chosen: false, lastWalmart: lastWalmart || null }));
    }
    catch { } }
    async function loadJson(path) { const response = await fetch(path, { credentials: 'same-origin', mode: 'same-origin', headers: { Accept: 'application/json' } }); if (!response.ok)
        throw new Error('The store directory is unavailable. Try again.'); const data = await response.json(); if (!Array.isArray(data))
        throw new Error('The store directory could not be read.'); return data; }
    async function ready() { if (rows)
        return copy(selected); if (!loading)
        loading = (async () => { const walmart = (await loadJson('/assets/walmart-stores.json')).map(walmartRow).filter(Boolean); let clubs = []; try {
            clubs = (await loadJson('/assets/sams-club-stores.json')).map(clubRow).filter(Boolean);
        }
        catch { clubs = []; } rows = walmart.concat(clubs); if (!walmart.length)
            throw new Error('The store directory is empty.'); const before = selected; if (selected?.custom)
            selected = customStore(selected); else
            selected = selected ? (rows.find(r => sameStore(r, selected) || (r.storeId === selected.storeId && r.retailer === selected.retailer)) || null) : null; if (selected?.retailer === 'Walmart')
            lastWalmart = copy(selected); else if (lastWalmart?.custom)
            lastWalmart = customStore({ ...lastWalmart, retailer: 'Walmart' }); else if (lastWalmart)
            lastWalmart = rows.find(r => r.retailer === 'Walmart' && r.storeId === lastWalmart.storeId) || lastWalmart; persist(); if (JSON.stringify(before) !== JSON.stringify(selected))
            emit(before); return copy(selected); })().catch(error => { loading = null; throw error; }); return loading; }
    async function set(id) { await ready(); const match = rows.find(r => r.id === String(id)); if (!match)
        throw new Error('Choose a store or club from the directory.'); const before = selected; selected = copy(match); if (selected.retailer === 'Walmart')
        lastWalmart = copy(selected); persist(); if (!sameStore(before, selected))
        emit(before); return copy(selected); }
    async function addAddress(input) {
        await ready();
        const club = clubRetailer(input?.retailer);
        let storeId = String(input?.storeId || '').trim();
        if (storeId && !/^\d{1,6}$/.test(storeId))
            throw new Error('Store or club number must be 1 to 6 digits.');
        if (!storeId)
            storeId = nextCustomId();
        const listed = rows.find(r => r.storeId === storeId && r.retailer === (club ? "Sam's Club" : 'Walmart'));
        if (listed)
            return set(listed.id);
        const store = customStore({ ...input, storeId, retailer: club ? "Sam's Club" : 'Walmart' });
        if (!store)
            throw new Error('Enter the street address, city, state and ZIP.');
        const before = selected;
        selected = store;
        if (selected.retailer === 'Walmart')
            lastWalmart = copy(selected);
        persist();
        if (!sameStore(before, selected))
            emit(before);
        return copy(selected);
    }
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
        d.innerHTML = '<div class="ws-head"><div><h2 id="ws-title">Choose a location</h2><p>Search Walmart stores and Sam’s Club locations, or add the address if search cannot find it.</p></div><button type="button" class="ws-close" aria-label="Close store picker">×</button></div><div class="ws-body"><label class="ws-label" for="ws-search">Find a store or club</label><input id="ws-search" type="search" autocomplete="postal-code" placeholder="ZIP, city, store # or club #" value="' + esc(preset || selected?.postalCode || selected?.city || '') + '"><p class="ws-status" role="status" aria-live="polite">Loading the store directory…</p><div class="ws-results"></div><div class="ws-add"></div><p class="ws-foot">Walmart addresses come from the <a href="https://bluecartapi.ams3.cdn.digitaloceanspaces.com/walmart-stores.json" target="_blank" rel="noopener noreferrer">Walmart store directory supplied by BlueCart</a>. Sam’s Club addresses come from public club pages. With no location, search lists nearby stores.</p></div>';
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
            renderAdd(d, true);
        }
    }
    function renderAdd(d, forceOpen) {
        const box = d.querySelector('.ws-add');
        if (!box)
            return;
        const query = d.querySelector('#ws-search')?.value.trim() || '';
        const openForm = forceOpen || d.dataset.wsAdd === '1';
        if (openForm && box.querySelector('.ws-add-form'))
            return;
        if (!openForm) {
            box.innerHTML = '<button type="button" class="ws-add-open">Can’t find this store? Add the address</button>';
            box.querySelector('.ws-add-open').onclick = () => { d.dataset.wsAdd = '1'; renderAdd(d, true); box.querySelector('[name="address"]')?.focus(); };
            return;
        }
        const zip = /^\d{5}$/.test(query) ? query : '';
        box.innerHTML = '<form class="ws-add-form"><p>Add the store address if search cannot find it.</p><label>Store type<select name="retailer"><option value="Walmart">Walmart</option><option value="Sam\'s Club">Sam’s Club</option></select></label><label>Store or club number<input name="storeId" inputmode="numeric" maxlength="6" placeholder="Optional"></label><label>Store name<input name="name" maxlength="150" placeholder="Optional"></label><label>Street address<input name="address" maxlength="250" required placeholder="Street address"></label><label>City<input name="city" maxlength="100" required></label><div class="ws-add-row"><label>State<input name="state" maxlength="2" required placeholder="CA"></label><label>ZIP<input name="postalCode" inputmode="numeric" maxlength="10" required value="' + esc(zip) + '"></label></div><p class="ws-add-error" role="status"></p><button class="ws-retry" type="submit">Use this address</button></form>';
        box.querySelector('form').onsubmit = async event => {
            event.preventDefault();
            const form = event.currentTarget, data = new FormData(form), button = form.querySelector('button');
            button.disabled = true;
            try {
                await addAddress({ retailer: data.get('retailer'), storeId: data.get('storeId'), name: data.get('name'), address: data.get('address'), city: data.get('city'), state: data.get('state'), postalCode: data.get('postalCode') });
                close();
            }
            catch (error) {
                form.querySelector('.ws-add-error').textContent = error.message;
                button.disabled = false;
            }
        };
    }
    function render(d) { if (dialog !== d || !rows)
        return; const query = d.querySelector('input').value.trim().toLowerCase(), words = query.split(/\s+/).filter(Boolean); const matches = rows.filter(r => words.every(w => [r.name, r.retailer, r.address, r.city, r.state, r.postalCode, r.storeId, r.id, r.retailer === "Sam's Club" ? 'club' : 'walmart'].join(' ').toLowerCase().includes(w))).sort((a, b) => (sameStore(a, selected) ? -1 : sameStore(b, selected) ? 1 : 0)); const visible = matches.slice(0, 60); const none = '<button type="button" class="ws-store ' + (!selected ? 'ws-selected' : '') + '" data-ws-none><span><strong>What\'s near</strong><small>No store is selected. Search checks the website and the nearest stores.</small></span><b>' + (!selected ? 'Selected' : 'Use') + '</b></button>'; d.querySelector('.ws-status').textContent = matches.length ? (matches.length + ' ' + (matches.length === 1 ? 'location' : 'locations') + ' found' + (matches.length > 60 ? ' · showing the first 60. Add a ZIP or city to narrow the list.' : '.')) : 'No store or club matches that search. Add the store address below, or try a ZIP, city, store number or club number.'; d.querySelector('.ws-results').innerHTML = none + visible.map(r => '<button type="button" class="ws-store ' + (sameStore(r, selected) ? 'ws-selected' : '') + '" data-ws-id="' + esc(r.id) + '"><span><strong>' + esc(r.name) + '</strong><small>' + esc(r.address) + '</small><small>' + esc(r.retailer === "Sam's Club" ? "Sam's Club #" + r.storeId : 'Walmart Store #' + r.storeId) + '</small></span><b>' + (sameStore(r, selected) ? 'Selected' : 'Select') + '</b></button>').join(''); d.querySelector('[data-ws-none]').onclick = () => { clear(); close(); }; d.querySelectorAll('[data-ws-id]').forEach(b => b.onclick = async () => { b.disabled = true; try {
        await set(b.dataset.wsId);
        close();
    }
    catch (error) {
        d.querySelector('.ws-status').textContent = error.message;
        b.disabled = false;
    } }); if (!matches.length && query)
        d.dataset.wsAdd = '1'; renderAdd(d, !matches.length && !!query); }
    const style = document.createElement('style');
    style.textContent = '.ws-dialog{padding:0;border:0;border-radius:20px;width:min(95vw,620px);max-height:90dvh;overflow:auto;background:white;color:#17212e;font:16px/1.45 system-ui;box-shadow:0 28px 90px #0005}.ws-dialog::backdrop{background:#132238aa;backdrop-filter:blur(3px)}.ws-head{display:flex;gap:20px;align-items:center;padding:22px;border-bottom:1px solid #dfe6ed;position:sticky;top:0;background:#fff}.ws-head h2{font-size:23px;letter-spacing:-.5px;margin:0}.ws-head p{font-size:14px;color:#607081;margin:7px 0 0}.ws-close{margin-left:auto;flex:none;width:44px;height:44px;border:0;border-radius:50%;font-size:26px;background:#eef2f6;cursor:pointer}.ws-body{padding:20px 22px}.ws-label{display:block;font-size:14px;font-weight:700;margin-bottom:8px}.ws-dialog input,.ws-dialog select{box-sizing:border-box;width:100%;min-height:48px;border:1px solid #b7c4d0;border-radius:10px;padding:12px;font:16px system-ui;background:white;color:#17212e}.ws-status,.ws-foot{font-size:13px;color:#647384}.ws-results{display:grid;gap:10px}.ws-store{border:1px solid #dbe3ea;border-radius:12px;display:flex;gap:10px;align-items:center;text-align:left;background:#fff;padding:15px;color:#17212e;font:15px system-ui;cursor:pointer;min-height:86px}.ws-store span{flex:1}.ws-store strong{display:block;margin-bottom:7px}.ws-store small{display:block;font-size:13px;line-height:1.4;color:#607180}.ws-store b{font-size:12px;color:#1769aa}.ws-selected{border-color:#1769aa;background:#f0f7fd}.ws-add{margin-top:16px}.ws-add-open{width:100%;border:1px dashed #8aa4bb;border-radius:12px;background:#f7fbfe;color:#1769aa;padding:14px;font:700 15px system-ui;cursor:pointer}.ws-add-form{display:grid;gap:10px;border:1px solid #dbe3ea;border-radius:12px;padding:14px}.ws-add-form p{margin:0;font-size:14px;color:#3d4d5c}.ws-add-form label{display:grid;gap:6px;font-size:13px;font-weight:700;color:#3d4d5c}.ws-add-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ws-add-error{min-height:1.2em;color:#9b2c2c}.ws-foot{border-top:1px solid #e1e6ec;padding-top:16px;margin-top:20px}.ws-foot a{color:#245f8d}.ws-dialog :focus-visible{outline:3px solid #69a6d6;outline-offset:3px}.ws-retry{background:#1769aa;color:white;border:0;border-radius:8px;padding:13px 20px;font:700 15px system-ui;cursor:pointer}';
    global.StoreSelection = Object.freeze({ get: () => copy(selected), getWalmart: () => copy(selected?.retailer === 'Walmart' ? selected : lastWalmart), open, close, set, addAddress, clear, ready, version: '1.3.0' });
    try { document.head.append(style); } catch { }
    ready().catch(() => { });
})(window);
