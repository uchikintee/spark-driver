(() => {
    'use strict';
    const $ = s => document.querySelector(s), icons = { parcel: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10"/>', home: '<path d="m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9"/>', trips: '<path d="m5 7 2-4h10l2 4m-15 4 1-4h14l1 4v7H4zM6 18v3m12-3v3M7 13h2m6 0h2"/>', earnings: '<path d="M12 2v20m6-16H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H5" transform="translate(0 -2)"/>', bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>', more: '<circle cx="4" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="20" cy="12" r="1.5"/>', pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>', bag: '<path d="M5 7h14l2 14H3L5 7ZM8 8V6a4 4 0 0 1 8 0v2"/>', user: '<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>', chevron: '<path d="m9 5 7 7-7 7"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12 5 5L20 7"/>', scan: '<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 8v8m3-8v8m4-8v8m3-8v8"/>', package: '<path d="m3 6 9-4 9 4v12l-9 4-9-4V6Zm0 0 9 4 9-4M12 10v12M7 4l9 4v5"/>', shield: '<path d="M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6l-9-4Z"/><path d="m8 12 3 3 5-6"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 5m0 3v.1"/>', camera: '<path d="M3 6h5l2-3h4l2 3h5v15H3V6Z"/><circle cx="12" cy="13" r="4"/>', receipt: '<path d="M5 2h14v20l-3-2-4 2-4-2-3 2V2Zm4 5h6M9 11h6M9 16h4"/>', star: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/>', route: '<circle cx="5" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="M5 8v8a3 3 0 0 0 3 3h8M8 5h8a3 3 0 0 1 0 6H9"/>', reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 1 8"/>', wallet: '<path d="M21 7H3V3h16v4M3 7v14h18V7M16 11h5v6h-5z"/>', message: '<path d="M3 3h18v14H9l-6 4V3Zm4 5h10M7 12h7"/>' };
    const icon = (n, c = '') => `<svg aria-hidden="true" class="${c}" viewBox="0 0 24 24">${icons[n] || icons.package}</svg>`;
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const money = n => typeof n === 'number' && Number.isFinite(n) ? '$' + (n / 100).toFixed(2) : 'Price pending', KEY = 'driver-kit:shopping:v1';
    const ipadOffers = window.IpadOrders ? [1, 2].map(qty => ({ id: 'SP-IPAD-' + qty, type: 'shopping', ipadOnly: true, base: qty === 1 ? 1349 : 1880, tip: qty === 1 ? 500 : 600, miles: qty === 1 ? 3.6 : 4.8, mins: qty === 1 ? 25 : 32, drops: 1, items: qty, store: 'Selected Walmart store', zone: 'Selected store', time: 'ASAP', tag: qty === 1 ? 'iPad shopping order' : 'Two-iPad shopping order', flags: ['Shopping', 'Electronics'], customers: ['Customer delivery'], orderLines: [window.IpadOrders.createLine(qty)] })) : [];
    const sparkOffers = Array.isArray(window.SparkOffers) ? window.SparkOffers : [];
    const stockOffers = Array.isArray(window.StockOffers) ? window.StockOffers : [];
    const offers = sparkOffers.concat(ipadOffers);
    const seed = [];
    function stockDriver() { return /^driver\s*3$/i.test(String(window.DriverAccount?.getProfile?.().name || '').trim()); }
    function shoppingKey() { return stockDriver() ? KEY + ':driver-3' : KEY; }
    function currentOffers() { return stockDriver() && stockOffers.length ? stockOffers : offers; }
    function newBasket() { return { id: 'DK-S-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), items: [], ipadOnly: true, tax: 0, taxSettings: { basis: 'store', storeRatePercent: null, shippingAddress: '', shippingState: '', shippingRatePercent: null }, store: 'Shopping order' }; }
    function fresh() { return { basket: newBasket(), shoppingHistory: [], online: true, active: null, completed: seed.map(o => ({ ...o })), cancelled: [], rejected: [], prefs: { notifications: true, sounds: false }, notices: [] }; }
    let state;
    function loadShoppingState() {
        try {
            state = JSON.parse(localStorage.getItem(shoppingKey())) || fresh();
            if (!Array.isArray(state.completed))
                state = fresh();
        }
        catch {
            state = fresh();
        }
        if (!state.basket || !Array.isArray(state.basket.items))
            state.basket = newBasket();
        if (!state.basket.items.length)
            state.basket.ipadOnly = true;
        if (!Array.isArray(state.shoppingHistory))
            state.shoppingHistory = [];
    }
    loadShoppingState();
    let tripFocus = { tripId: null, itemId: null, view: 'focus' };
    function openingScreen() {
        const requested = new URLSearchParams(location.search).get('screen');
        const signedIn = window.DriverAccount?.isSignedIn?.() === true;
        const next = signedIn ? (requested || 'home') : 'welcome';
        return ['home', 'trips', 'earnings', 'notifications', 'account', 'receipt', 'shop', 'welcome', 'setup'].includes(next) ? next : 'home';
    }
    let screen = openingScreen(), filter = 'all', tripTab = 'active', period = 'week', shoppingTab = 'basket', receiptPane = 'pass', receiptReturn = 'pass', toastTimer, offerTimerHandle = 0, exitClockHandle = 0, returnFocus, taxEditorCleanup;
    if (!['home', 'trips', 'earnings', 'notifications', 'account', 'receipt', 'shop', 'welcome', 'setup'].includes(screen))
        screen = 'home';
    const save = () => { try {
        localStorage.setItem(shoppingKey(), JSON.stringify(state));
    }
    catch { } };
    let shareNote = '';
    function mergeSharedOrders(remote) {
        if (!Array.isArray(remote))
            return false;
        const seen = new Set(state.shoppingHistory.map(r => r && r.orderId).filter(Boolean));
        let changed = false;
        for (const order of remote) {
            if (!order || typeof order !== 'object' || !order.orderId || seen.has(order.orderId))
                continue;
            state.shoppingHistory.push(order);
            seen.add(order.orderId);
            changed = true;
        }
        if (changed) {
            state.shoppingHistory.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            save();
        }
        return changed;
    }
    function shareOrders(extra) {
        const sync = window.OrderSync;
        if (!sync?.refresh)
            return;
        const local = state.shoppingHistory.slice(0, 40);
        if (extra?.orderId && !local.some(r => r.orderId === extra.orderId))
            local.unshift(extra);
        Promise.resolve(sync.refresh(local)).then(result => {
            if (!result)
                return;
            shareNote = result.code === 'SIGN_IN' ? 'sign-in' : result.ok ? 'shared' : 'offline';
            const changed = result.orders ? mergeSharedOrders(result.orders) : false;
            if ((changed || screen === 'shop') && shoppingTab === 'history' && screen === 'shop')
                shopping();
        }).catch(() => { shareNote = 'offline'; });
    }
    function sharedOrdersBanner() {
        if (shareNote === 'offline')
            return '<p class="pickup-status needs-check">The shared list could not be reached. Orders already on this phone are still here.</p>';
        if (!window.OrderSync?.ready?.()) {
            const suggested = /driver\s*[123]/i.test(window.DriverAccount?.getProfile?.().name || '') ? window.DriverAccount.getProfile().name : 'Driver 1';
            return `<div class="card shared-order-gate"><h3>See orders from both phones</h3><p>Enter Driver 1, Driver 2, Driver 3, or your email and the password once. Finished orders then show on every phone.</p><form id="share-orders-form"><label class="field">Name<input name="name" autocomplete="username" value="${esc(suggested)}"></label><label class="field">Password<input name="password" type="password" autocomplete="current-password"></label><p data-share-status role="status"></p><button class="primary full" type="submit">Share orders</button></form></div>`;
        }
        return '<p class="muted label">Orders saved on any signed-in phone show here.</p>';
    }
    function bindSharedOrderSignIn() {
        const form = $('#share-orders-form');
        if (!form)
            return;
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const message = form.querySelector('[data-share-status]');
            message.textContent = 'Checking…';
            const ok = await window.OrderSync.signIn(new FormData(form).get('name'), new FormData(form).get('password'));
            if (!ok) {
                message.textContent = 'That name or password does not match. Use Driver 1, Driver 2, Driver 3, or your email.';
                return;
            }
            shareNote = '';
            shareOrders();
        });
    }
    if (state.active?.type === 'shopping') {
        ensureTripShopping(state.active);
        save();
    }
    const total = o => o.base + (o.tip || 0), payShown = o => total(o) + (o.incentive || 0), steps = ['Accept', 'Pick up', 'Deliver', 'Done'];
    function title(k, h, p) { return `<div class="page-title"><div><div class="eyebrow">${k}</div><h1>${h}</h1><p>${p}</p></div><span class="zone-tag">${esc(screen === 'shop' ? (selectedPickupStore()?.city || 'Choose store') : screen === 'receipt' ? receiptLocation(state.retailReceipt) : 'Madison, WI')}</span></div>`; }
    function nav() {
        const items = [['home', 'home', 'Home'], ['trips', 'trips', 'Trips'], ['earnings', 'earnings', 'Earnings'], ['account', 'user', 'Account']], profile = window.DriverAccount?.getProfile?.() || {}, name = String(profile.name || 'Driver'), photo = String(profile.avatar || profile.photo || profile.avatarDataUrl || ''), validPhoto = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo), initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
        const mark = '<img class="spark-logo" src="/icons/spark.svg" alt="">';
        const html = items.map(([s, i, l]) => `<button class="nav ${screen === s ? 'active' : ''}" data-nav="${s}" ${screen === s ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span>${s === 'trips' && state.active ? '<span class="badge" aria-label="Active trip">1</span>' : ''}</button>`).join('');
        $('#side-nav').innerHTML = html;
        $('#bottom-nav').innerHTML = html;
        $('#online-toggle').setAttribute('aria-checked', String(state.online));
        $('#online-toggle').innerHTML = `${icon('parcel')}<span>${state.online ? 'Pause offers' : 'Go online'}</span><span class="toggle"></span>`;
        $('#brand-icon').innerHTML = mark;
        $('#mobile-icon').innerHTML = mark;
        const wordmark = $('.mobile-logo .logo > span:last-child');
        if (wordmark)
            wordmark.textContent = 'Spark Driver';
        $('#bell').innerHTML = icon('bell');
        $('#close').innerHTML = icon('close');
        $('#zone-label').innerHTML = `<button class="driver-header-avatar" data-nav="account" aria-label="Open driver account">${validPhoto ? `<img src="${esc(photo)}" alt="">` : `<span>${esc(initials || 'D')}</span>`}</button>`;
    }
    function go(s) { if (taxEditorCleanup) {
        taxEditorCleanup();
        taxEditorCleanup = null;
    } screen = s; history.pushState({}, '', `?screen=${s}`); render(); window.scrollTo(0, 0); }
    function toast(s) { $('#toast').textContent = s; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 4200); }
    function modal(title, body) { returnFocus = document.activeElement; $('#modal-title').textContent = title; $('#modal-body').innerHTML = body; $('#modal-wrap').hidden = false; document.body.style.overflow = 'hidden'; $('#close').focus(); enhanceInteractions(); }
    function close() { $('#modal-wrap').classList.remove('offer-sheet'); $('#modal-wrap').hidden = true; document.body.style.overflow = ''; if (returnFocus && returnFocus.isConnected)
        returnFocus.focus(); }
    function progress(n) { return `<div class="progress">${steps.map((s, i) => `<span class="${i <= n ? 'done' : ''}"></span>`).join('')}</div><div class="progress-labels">${steps.map(s => `<span>${s}</span>`).join('')}</div>`; }
    function route(o) { return `<div class="route"><div class="stop"><span class="stop-mark">P</span><div><strong>${o.store}</strong><p>${o.type === 'shopping' ? 'Shop in store' : 'Curbside pickup'} · ${o.time}</p></div></div>${o.customers.map((c, i) => `<div class="stop"><span class="stop-mark square">${i + 1}</span><div><strong>${c}</strong><p>Delivery area · ${Math.ceil((o.items + (o.extraItems || []).reduce((n, i) => n + i.qty, 0)) / o.drops)} items</p></div></div>`).join('')}</div>`; }
    function summary(o) { return `<div class="summary"><strong>${o.drops + 1}</strong> stops <span class="dot">·</span><strong>${o.miles}</strong> miles <span class="dot">·</span><strong>${o.mins}</strong> mins</div>`; }
    function offerProductImages(o) { const lines = Array.isArray(o.orderLines) ? o.orderLines : []; if (!lines.length)
        return ''; return `<div class="offer-product-images">${lines.slice(0, 4).map(item => `<span>${itemImage(item.image) ? `<img src="${esc(itemImage(item.image))}" alt="${esc(item.name)}">` : icon('bag')}</span>`).join('')}</div>`; }
    function offerIncludes(o) {
        const pills = [];
        if (o.tip)
            pills.push(`<span class="spark-pill"><span class="spark-diamond">◆</span>${money(o.tip)} estimated tip</span>`);
        if (o.incentive)
            pills.push(`<span class="spark-pill"><span class="spark-diamond">◆</span>${money(o.incentive)} incentive</span>`);
        return pills.length ? `<div class="spark-includes"><div class="spark-includes-label">Total includes</div><div class="spark-pillrow">${pills.join('')}</div></div>` : '';
    }
    function offerTags(o) {
        const tags = Array.isArray(o.tags) && o.tags.length ? o.tags : [o.type === 'shopping' ? 'Shopping' : 'Curbside'];
        return `<div class="spark-tags">${tags.map(tag => `<span class="spark-tag ${/express|shopping|restaurant/i.test(tag) ? 'gold' : ''}">${esc(tag)}</span>`).join('')}</div>`;
    }
    function offerCard(o) {
        const place = offerPlace(o);
        const just = o.justForYou === true;
        const seconds = Number(o.timerSeconds) > 0 ? Number(o.timerSeconds) : 45;
        const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        const kind = o.type === 'shopping' ? 'Shopping' : 'Curbside pickup';
        const who = Array.isArray(o.customers) ? o.customers.filter(Boolean).join(' · ') : '';
        const banner = just ? `<div class="spark-just"><span>Just for you</span><div class="spark-timer" data-offer-timer="${seconds}">${clock}</div></div>` : '';
        const eligible = o.eligible ? `<div class="spark-eligible"><span class="spark-diamond">◆</span>${esc(o.eligible)}</div>` : '';
        const mark = clubOffer(o) ? '/icons/sams-club.svg' : '/icons/spark.svg';
        return `<article class="card offer-card ref-offer spark-offer${clubOffer(o) ? ' club-offer' : ''}">${banner}<div class="spark-payline"><strong class="money num">${money(payShown(o))}</strong><button class="spark-chev" type="button" data-detail="${esc(o.id)}" aria-label="Offer details">›</button></div>${offerProductImages(o)}${offerIncludes(o)}${eligible}<hr class="spark-sep"><div class="spark-tripstat">${o.drops + 1} stops · ${esc(String(o.miles))} miles · ${esc(String(o.mins))} min</div><div class="spark-loc"><img class="spark-mark" src="${mark}" alt="${clubOffer(o) ? "Sam's Club" : 'Walmart'}"><div><b>${esc(o.time || 'ASAP')} · ${kind}</b>${place ? `<small>${esc(place)}</small>` : ''}</div></div><div class="spark-loc"><span class="spark-person" aria-hidden="true"></span><div>${who ? `<b>${esc(who)}</b>` : ''}<small>${o.drops} ${o.drops === 1 ? 'drop-off' : 'drop-offs'}</small></div></div>${offerTags(o)}<div class="actions spark-actions"><button class="spark-reject" type="button" data-reject="${esc(o.id)}" ${state.active ? 'disabled' : ''}>REJECT</button><button class="spark-accept" type="button" data-accept="${esc(o.id)}" ${state.active ? 'disabled' : ''}>ACCEPT</button></div></article>`;
    }
    function syncOfferTimers() {
        clearInterval(offerTimerHandle);
        if (!document.querySelector('[data-offer-timer]'))
            return;
        offerTimerHandle = setInterval(() => {
            document.querySelectorAll('[data-offer-timer]').forEach(node => {
                const left = Math.max(0, Number(node.dataset.offerTimer) - 1);
                node.dataset.offerTimer = String(left);
                node.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
            });
        }, 1000);
    }
    function daily() { const rows = state.completed.filter(x => x.day === 0); return { pay: rows.reduce((a, o) => a + total(o), 0), trips: rows.length, tip: rows.reduce((a, o) => a + o.tip, 0) }; }
    function home() {
        const profile = window.DriverAccount?.getProfile?.() || {}, name = String(profile.name || 'Driver').trim().split(/\s+/)[0] || 'Driver', store = selectedPickupStore(), hour = new Date().getHours(), greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening', list = currentOffers().filter(o => !(o.ipadOnly && sparkOffers.length) && (filter === 'all' || o.type === filter) && !state.rejected.includes(o.id) && (o.sparkOffer || state.active?.id !== o.id && !state.completed.some(c => c.id === o.id) && !state.cancelled.some(c => c.id === o.id))), qty = state.basket.items.reduce((sum, item) => sum + item.qty, 0);
        const filters = [['all', 'All orders'], ['shopping', 'Shopping'], ['curbside', 'Curbside']].map(([value, label]) => `<button data-filter="${value}" aria-pressed="${filter === value}">${label}</button>`).join('');
        $('#screen').innerHTML = `<section class="driver-home ref-home"><div class="driver-hero"><div class="driver-greeting"><p>${greeting}</p><h1>${esc(name)}</h1></div><button class="online-pill ${state.online ? '' : 'off'}" data-action="online" type="button">${state.online ? 'Online' : 'Offline'}</button></div><div class="ref-home-map" aria-hidden="true"><span>${esc(store?.name || "What's near")}</span><span>${esc(store ? (clubStore(store) ? 'Club #' : 'Store #') + store.storeId + (store.city ? ' · ' + store.city : '') : 'Zone')}</span></div><div class="driver-offer-content"><button class="driver-location-strip" data-action="select-pickup-store">${icon('pin')}<span><strong>${esc(store?.name || "What's near")}</strong><small>${store ? (clubStore(store) ? 'Club #' : 'Store #') + esc(store.storeId) + ' · ' + esc(store.city) + (store.state ? ', ' + esc(store.state) : '') : 'No location selected. Search Walmart stores and Sam’s Club locations.'}</small></span>${icon('chevron')}</button>${state.active ? `<button class="driver-active-trip" data-nav="trips">${icon('trips')}<span><strong>Continue your trip</strong><small>${esc(shownStopName(state.active) || 'Selected store')}</small></span>${icon('chevron')}</button>` : ''}<div class="driver-offer-heading"><div><h2>Pick an offer</h2><p>${list.length ? list.length + ' available' + (store?.city ? ' near ' + esc(store.city) : '') : 'Go online to see offers'}</p></div><button class="driver-basket-shortcut" data-action="start-shopping" aria-label="Open shopping basket${qty ? ', ' + qty + ' items' : ''}">${icon('bag')}${qty ? `<span>${qty}</span>` : ''}</button></div><div class="driver-home-tools"><div class="driver-offer-filters" aria-label="Offer type">${filters}</div><button class="driver-scan-shortcut" data-action="scan-basket">${icon('scan')}Scan cart</button></div><div class="ipad-order-actions"><button class="secondary" data-action="find-basket">Add iPad to basket</button><button class="secondary" data-nav="shop">Open basket</button></div>${list.length || state.online ? (list.length ? `<div class="offer-grid">${list.map(offerCard).join('')}</div>` : `<div class="empty"><h3>No more offers</h3><p>Try another offer type or restore offers you declined.</p><button class="secondary" data-action="restore-offers">Restore offers</button></div>`) : `<div class="empty driver-offline">${icon('parcel')}<h3>You’re offline</h3><p>Go online when you’re ready.<br>Your current trip is still available.</p><button class="primary" data-action="online">Go online</button></div>`}</div></section>`;
    }
    function details(id) {
        const o = currentOffers().find(item => item.id === id) || state.active;
        if (!o)
            return;
        const store = offerPickup(o), shopping = o.type === 'shopping';
        const club = clubOffer(o);
        modal('Offer details', `<div class="driver-offer-sheet"><div class="eyebrow">${esc(o.tag || 'Your offer')}</div><div class="modal-pay num">${money(payShown(o))}</div>${offerProductImages(o)}${offerIncludes(o)}<p class="muted label">Estimated trip earnings</p><div class="sheet-stats"><span>${icon(shopping ? 'bag' : 'package')}${shopping ? 'Shopping' : 'Curbside pickup'}</span><span>${esc(o.id)}</span><span>${o.items} ${o.items === 1 ? 'item' : 'items'}</span><span>${o.miles} mi</span><span>${icon('clock')}${o.mins} min</span></div><div class="driver-sheet-store">${icon('pin')}<div><strong>${esc(o.time)} · ${shopping ? 'Shopping' : 'Pickup'}</strong><p>${esc(shopping && store ? (club ? store.name + ' #' + store.storeId : store.name) : o.store)}</p>${shopping && store ? `<p>${esc(store.address)}</p>` : ''}</div></div>${shopping ? `<div class="trip-store-card"><div class="eyebrow">Shopping location</div><h3>${esc(store ? (club ? store.name + ' #' + store.storeId : store.name) : 'Choose a store')}</h3><p>${esc(store?.address || 'Choose a directory store to continue.')}</p><div class="driver-selected-store"><span>${store ? 'Use Store #' + esc(store.storeId) + ' for this trip' : 'No store selected'}</span>${club ? '' : '<button class="text-button" data-action="select-pickup-store">Change</button>'}</div></div><p class="trip-location-note">${club ? 'This Sam’s Club is saved with this trip. After shopping, show the Exit Pass at the door.' : 'The chosen store is saved with this trip. Offer pay and distance remain the original estimates.'}</p>` : ''}<div class="driver-sheet-drop">${icon('package')}<div><strong>${o.drops} ${o.drops === 1 ? 'drop-off' : 'drop-offs'}</strong><p>${o.customers.map(esc).join(' · ')}</p></div></div><details class="driver-pay-details"><summary>Pay breakdown</summary><div class="item-line"><span>Trip pay</span><strong>${money(o.base)}</strong></div><div class="item-line"><span>Expected tip</span><strong>${money(o.tip || 0)}</strong></div>${o.incentive ? `<div class="item-line"><span>Incentive</span><strong>${money(o.incentive)}</strong></div>` : ''}${o.eligible ? `<p class="spark-eligible"><span class="spark-diamond">◆</span>${esc(o.eligible)}</p>` : ''}</details><div class="actions"><button class="secondary" data-reject="${o.id}" ${state.active ? 'disabled' : ''}>Decline</button><button class="primary" data-confirm="${o.id}" ${shopping ? `data-confirm-store="${esc(store?.storeId || '')}"` : ''} ${state.active || shopping && !store ? 'disabled' : ''}>Accept</button></div><button class="driver-sheet-dismiss" data-action="close">See all offers</button></div>`);
        $('#modal-wrap').classList.add('offer-sheet');
    }
    function accept(id) { const o = currentOffers().find(x => x.id === id); if (!o || state.active || !o.sparkOffer && state.completed.some(x => x.id === id))
        return toast('Finish your active trip before accepting another.'); return details(id); }
    function claim(id, expectedStore) { const repeat = currentOffers().find(x => x.id === id); if (state.active || !repeat?.sparkOffer && (state.completed.some(x => x.id === id) || state.cancelled.some(x => x.id === id)))
        return; const o = repeat; if (!o)
        return; const pinned = o.storeSnapshot && o.storeSnapshot.storeId ? o.storeSnapshot : null, store = pinned || (clubOffer(o) ? selectedPickupStore() : selectedWalmartStore()); if (o.type === 'shopping' && (!store || !pinned && expectedStore !== store.storeId))
        return accept(id); state.active = { ...o, orderLines: Array.isArray(o.orderLines) ? JSON.parse(JSON.stringify(o.orderLines)) : undefined, stage: o.type === 'shopping' ? 'driving' : 'accepted', scanned: [], shopping: [], stop: 0, proof: false, verifiedDrops: [], houseConfirmed: false, bay: '', method: 'door' }; if (o.type === 'shopping') {
        state.active.originalStore = o.store;
        state.active.storeSnapshot = JSON.parse(JSON.stringify(store));
        state.active.store = store.name + ' · ' + (clubStore(store) ? 'Club #' : 'Store #') + store.storeId;
        state.active.zone = store.city;
        ensureTripShopping(state.active);
    } state.notices.unshift({ title: 'Offer accepted', text: `${o.id} is ready to begin.`, when: 'Just now' }); save(); close(); tripTab = 'active'; go('trips'); toast(o.type === 'shopping' ? (clubStore(store) ? "Offer accepted. Head to Sam's Club." : 'Offer accepted. Head to your selected store.') : 'Offer accepted. Start your trip.'); }
    function art() { return `<div class="delivery-art" aria-hidden="true"><svg viewBox="0 0 360 140"><path d="M16 119h330" stroke="#a4bde1"/><path d="m205 60 55-38 55 38v58H205Z" fill="#fff" stroke="#1b4d9a"/><path d="M194 62h133L261 15Z" fill="#d9e8fd" stroke="#1b4d9a"/><path d="M248 84h25v34h-25Z" fill="#1758ba" stroke="#1758ba"/><path d="M220 72h17v18h-17Z" fill="#ffc928" stroke="#1b4d9a"/><path d="M286 72h17v18h-17Z" fill="#ffc928" stroke="#1b4d9a"/><path d="m39 96 14-24h56l16 24h14v22H25V96Z" fill="#fff" stroke="#1b4d9a"/><path d="m60 78-9 18h60l-11-18Z" fill="#cfe2ff" stroke="#1b4d9a"/><circle cx="50" cy="116" r="10" fill="#d9e8fd" stroke="#1b4d9a"/><circle cx="117" cy="116" r="10" fill="#d9e8fd" stroke="#1b4d9a"/><path d="M167 116V74" stroke="#1b4d9a"/><ellipse cx="167" cy="65" rx="14" ry="24" fill="#b4d8b4" stroke="#418353"/></svg></div>`; }
    function stageName(o) { return ({ accepted: 'Ready to start', driving: 'On the way to pickup', checkin: 'Curbside check-in', code: 'Driver code', scan: 'Verify your pickup', shopping: 'Shopping in progress', checkout: 'Ready to leave the store', delivery: 'On the way to drop-off', arrived: 'Confirm the handoff' })[o.stage] || 'In progress'; }
    function tripStage(o) {
        let body = '';
        if (o.stage === 'accepted')
            body = `<h3>Your offer is accepted.</h3><p>Review the pickup and delivery stops, then start when you’re ready.</p><button class="primary full" data-action="start-trip">Start trip</button>`;
        if (o.stage === 'driving')
            body = storeDirectionsMarkup(o) + `<button class="primary full" data-action="arrive-store">I’ve arrived</button>`;
        if (o.stage === 'checkin')
            body = `<h3>Where are you parked?</h3><p>Choose a pickup parking spot so the associate can find you.</p><label class="field">Parking spot<select id="bay"><option value="">Select a spot</option>${['A', 'B', 'C', 'D', 'E', 'F'].map(b => `<option value="${b}">Spot ${b}</option>`).join('')}</select></label><button class="primary full" data-action="checkin">Check in</button>`;
        if (o.stage === 'code')
            body = `<h3>You’re checked in.</h3><p>Parking spot <strong>${esc(o.bay)}</strong> · Order ready</p><div class="code-box"><div class="label muted">Your driver code</div><div class="driver-code num">2794</div><p>Show this code to the pickup associate.</p></div><button class="primary full" data-action="code-confirm">Code confirmed</button>`;
        if (o.stage === 'scan')
            body = `<h3>Verify your pickup.</h3><p>Scan the package label for each delivery. Use your camera, a barcode image, or enter its code.</p>${o.customers.map((c, i) => `<div class="scan-row">${icon('scan')}<div class="copy"><strong>Order ${o.id}-${i + 1}</strong><p>${c} · CG-PKG-${1001 + i}</p></div>${o.scanned.includes(i) ? `<span class="done-text">${icon('check')}Scanned</span>` : `<button class="secondary" data-scan="${i}">Scan</button>`}</div>`).join('')}<button class="primary full" data-action="start-delivery" ${o.scanned.length < o.drops ? 'disabled' : ''}>Start delivery</button>`;
        if (o.stage === 'shopping')
            body = tripShoppingRows(o);
        if (o.stage === 'checkout')
            body = `<h3>${esc(receiptPaymentPresentation({ kind: 'trip-summary', paymentStatus: o.paymentStatus }).label)}</h3><p>Review the item details, then continue your delivery trip.</p><button class="secondary full" style="margin-top:16px" data-action="retail-receipt">View order summary</button><button class="primary full" data-action="start-delivery">Continue delivery</button>`;
        if (o.stage === 'delivery')
            body = art() + `<h3>Drop-off ${o.stop + 1} of ${o.drops}</h3><p>${o.customers[o.stop]} · Delivery area</p><div class="info"><strong>Customer note:</strong> Leave at the front door. Please keep the walkway clear.</div><button class="primary full" data-action="arrive-customer">Confirm arrival</button>`;
        if (o.stage === 'arrived')
            body = `<h3>Complete this drop-off.</h3><p>${o.customers[o.stop]} · ${o.id}-${o.stop + 1}</p><div class="scan-row">${icon('scan')}<div class="copy"><strong>Verify delivery package</strong><p>CG-PKG-${1001 + o.stop}</p></div>${(o.verifiedDrops || []).includes(o.stop) ? `<span class="done-text">${icon('check')}Verified</span>` : `<button class="secondary" data-drop-scan="${o.stop}">Scan label</button>`}</div><label class="check"><input id="house-confirm" type="checkbox" ${o.houseConfirmed ? 'checked' : ''}>I confirmed the house or unit number.</label><div class="radio-row"><label><input type="radio" name="handoff" value="door" ${o.method === 'door' ? 'checked' : ''}>Leave at door</label><label><input type="radio" name="handoff" value="handed" ${o.method === 'handed' ? 'checked' : ''}>Hand to customer</label></div><div class="proof">${icon(o.proof ? 'check' : 'camera')}<p>${o.proof ? 'Photo selected for this drop-off.' : 'Choose a delivery photo to complete this drop-off.'}</p><button class="secondary" style="margin-top:12px" data-action="proof">${o.proof ? 'Retake photo' : 'Use photo'}</button></div><button class="primary full" data-action="complete-trip">Complete trip</button>`;
        return `<div class="stage-box">${body}</div>`;
    }
    function activeTrip() { const o = state.active; if (!o)
        return `<div class="empty">${icon('trips')}<h3>No active trips.</h3><p>Choose an offer to begin your next trip.</p><button class="primary" data-nav="home">Explore offers</button></div>`; let n = ['accepted', 'driving'].includes(o.stage) ? 0 : ['checkin', 'code', 'scan', 'shopping', 'checkout'].includes(o.stage) ? 1 : 2; return `<article class="card"><div class="trip-head"><div><strong>${o.type === 'shopping' ? 'Shopping & delivery' : 'Curbside pickup'}</strong><p>Trip ${o.id}</p></div><span class="status">${stageName(o)}</span></div>${route(o)}<div class="mini-stats"><span>${icon('route')}${o.miles} miles</span><span>${icon('clock')}${o.mins} min est.</span></div><div class="trip-pay num">${money(total(o))}<small class="muted label" style="font-weight:400"> estimate</small></div>${progress(n)}${tripStage(o)}<div class="actions"><button class="primary" data-action="complete-trip">Complete trip</button><button class="secondary" data-action="trip-help">Get help</button><button class="text-button" data-action="cancel">Cancel trip</button></div></article>`; }
    function receiptRows(rows) { return rows.length ? `<div class="card">${rows.map(o => `<div class="completed-row"><span class="store-symbol">${icon('parcel')}</span><div class="copy"><strong>${o.store}</strong><small>${o.day === 0 ? 'Today' : o.day === 1 ? 'Yesterday' : o.day + ' days ago'} · ${o.id}</small></div><div class="amount num">${money(total(o))}<small>${o.paid ? 'Paid earnings' : 'Pending earnings'}</small></div><button class="receipt-btn" data-receipt="${o.id}" aria-label="View trip earnings ${o.id}">${icon('chevron')}</button></div>`).join('')}</div>` : `<div class="empty">${icon('receipt')}<h3>No trips here yet.</h3><p>Your completed trips will appear here.</p></div>`; }
    function trips() { const dedicated = tripTab === 'active' && state.active && ['driving', 'shopping', 'checkout'].includes(state.active.stage); document.body.classList.toggle('trip-flow-view', !!dedicated); if (dedicated) {
        $('#screen').innerHTML = tripFlowPage(state.active);
        enhanceInteractions();
        return;
    } let content = tripTab === 'active' ? activeTrip() : tripTab === 'completed' ? receiptRows(state.completed.slice().reverse()) : state.cancelled.length ? `<div class="card">${state.cancelled.map(o => `<div class="completed-row"><div class="copy"><strong>${o.store}</strong><small>${o.id} · Cancelled by driver</small></div><span class="status">Cancelled</span></div>`).join('')}</div>` : `<div class="empty">${icon('shield')}<h3>No cancelled trips.</h3><p>Cancelled trips stay here for a clear history.</p></div>`; $('#screen').innerHTML = title('Your delivery day', 'Trips', 'One clear next step, all the way to done.') + `<div class="tabs" role="tablist" aria-label="Trip status">${[['active', 'In progress', state.active ? 1 : 0], ['completed', 'Completed', state.completed.length], ['cancelled', 'Cancelled', state.cancelled.length]].map(([s, l, n]) => `<button class="tab" role="tab" aria-selected="${tripTab === s}" data-tab="${s}">${l} <small>${n}</small></button>`).join('')}</div><div class="layout"><div class="trip-stack">${content}</div><aside class="rail"><div class="card"><h3>The delivery journey</h3><div style="margin-top:22px">${[['1', 'Start your trip', 'Review the offer and head to pickup.'], ['2', 'Verify the order', 'Check in and scan the correct labels.'], ['3', 'Make every drop-off', 'Follow notes and confirm the handoff.'], ['4', 'See your earnings', 'The trip is recorded once, with clear pay.']].map(([n, t, s]) => `<div class="milestone"><span>${n}</span><div><strong>${t}</strong><small>${s}</small></div></div>`).join('')}</div></div><div class="card"><h3>Need a hand?</h3><p class="muted label" style="margin:9px 0 16px">Review an issue and find help with your trip.</p><button class="secondary full" data-action="trip-help">Driver support</button></div></aside></div>`; enhanceInteractions(); }
    function earnings() { const rows = state.completed.filter(o => period === 'week' || o.day === 0), base = rows.reduce((s, o) => s + o.base, 0), tips = rows.reduce((s, o) => s + o.tip, 0), incentives = rows.reduce((s, o) => s + (o.incentive || 0), 0), paid = rows.filter(o => o.paid).reduce((s, o) => s + total(o) + (o.incentive || 0), 0), vals = [6, 5, 4, 3, 2, 1, 0].map(d => state.completed.filter(o => o.day === d).reduce((s, o) => s + total(o) + (o.incentive || 0), 0)), max = Math.max(...vals, 1); $('#screen').innerHTML = title('Every trip counts', 'Earnings', 'Your effort, clearly accounted for.') + `<div class="filters" aria-label="Earnings period">${[['today', 'Today'], ['week', 'This week']].map(([s, l]) => `<button class="filter" data-period="${s}" aria-pressed="${period === s}">${l}</button>`).join('')}</div><div class="earnings-grid"><div class="earning-hero"><div class="eyebrow">Total earnings · ${period === 'week' ? 'This week' : 'Today'}</div><div class="total num">${money(base + tips + incentives)}</div><div class="earning-parts"><div><span>Trip pay</span><strong class="num">${money(base)}</strong></div><div><span>Confirmed tips</span><strong class="num">${money(tips)}</strong></div>${incentives ? `<div><span>Incentives</span><strong class="num">${money(incentives)}</strong></div>` : ''}<div><span>Trips</span><strong>${rows.length}</strong></div></div></div><div class="card payout"><div class="eyebrow muted">Pending earnings</div><div class="money num">${money(base + tips + incentives - paid)}</div><p>Completed trips awaiting settlement.</p><div class="item-line" style="margin-top:14px"><span>Already paid</span><strong class="num">${money(paid)}</strong></div><button class="text-button" style="align-self:start;padding-left:0" data-action="payout">How payouts work</button></div></div><div class="card chart-wrap"><div class="list-head"><h2>Your week at a glance</h2><span>Trip pay + tips</span></div><div class="chart" role="img" aria-label="Daily earnings: ${vals.map(money).join(', ')}">${vals.map((v, i) => `<div class="chart-col"><div class="chart-value num">${money(v)}</div><div class="chart-bar" style="height:${Math.max(5, 110 * v / max)}px"></div><span>${['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Today'][i]}</span></div>`).join('')}</div></div><div class="list-head"><h2>Trip history</h2><span>${rows.length} completed</span></div>${receiptRows(rows.slice().reverse())}<p class="demo-note" style="margin-top:16px">Trip pay and tips are shown separately. Pending amounts have not been paid out.</p>`; }
    function notifications() { let items = [...state.notices, { title: 'Your zone is ready', text: 'Choose a store to get started.', when: 'Today' }, { title: 'Try a shopping offer', text: 'Shopping trips include item scanning and checkout before delivery.', when: 'Today' }, { title: 'Welcome to your workspace', text: 'Manage offers, pickups, deliveries and earnings in one place.', when: 'Getting started' }]; $('#screen').innerHTML = title('Stay in the loop', 'Notifications', 'Trip updates and useful reminders.') + `<div class="card" style="max-width:850px">${items.map((o, i) => `<div class="notice"><span class="notice-icon">${icon(i ? 'bell' : 'check')}</span><div><h3>${esc(o.title)}</h3><p>${esc(o.text)}</p><small>${esc(o.when)}</small></div></div>`).join('')}</div>`; }
    function welcome() { if (window.DriverAccount?.renderWelcome)
        return window.DriverAccount.renderWelcome($('#screen')); $('#screen').innerHTML = '<section class="driver-welcome"><h1>Driver workspace</h1><a href="/?screen=home">Continue</a></section>'; }
    function account() { if (window.DriverAccount?.render)
        return window.DriverAccount.render($('#screen')); $('#screen').innerHTML = '<div class="card"><h1>Account</h1><p>Your account tools could not be loaded. Reload to try again.</p><button class="secondary" data-action="install-app">Add to iPhone</button></div>'; }
    function flashBarcodeAccepted() { try {
        document.querySelector('.match-ack')?.remove();
        const node = document.createElement('div');
        node.className = 'match-ack';
        node.setAttribute('role', 'status');
        node.innerHTML = `<div class="match-ack-mark" aria-hidden="true">${icon('check')}</div><strong>Barcode accepted</strong>`;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
            node.classList?.add('match-ack-still');
        document.body.append(node);
        setTimeout(() => node.remove?.(), 900);
    }
    catch { } }
    function receiptMatchesShopping(receipt, lines, total) { if (!receipt || !Array.isArray(receipt.lines) || !Array.isArray(lines) || receipt.lines.length !== lines.length)
        return false; if (Number.isSafeInteger(total) && receipt.total !== total)
        return false; return receipt.lines.every((line, i) => line.id === lines[i].id && line.qty === lines[i].qty && line.price === lines[i].price); }
    function scanCode(kind, index) {
        const o = state.active;
        if (!o)
            return;
        const expectedStage = kind === 'item' ? 'shopping' : kind === 'drop' ? 'arrived' : 'scan', lines = kind === 'item' ? ensureTripShopping(o) : [];
        if (o.stage !== expectedStage || !Number.isInteger(index) || index < 0 || index >= (kind === 'item' ? lines.length : o.drops))
            return;
        const line = lines[index], id = o.id, expected = kind === 'item' ? tripExpectedBarcode(line) : `CG-PKG-${1001 + index}`, signature = kind === 'item' ? tripLineSignature(line) : '';
        if (kind === 'item' && line.requiresSerial === true && tripSerials(o, line).length < tripBarcodeQty(o, line))
            return scanTripSerial(index);
        if (kind === 'item' && tripItemQty(o, line) >= scanNeed(line))
            return toast('All units of this item are already recorded.');
        if (!expected)
            return toast('This item has no saved barcode to match.');
        if (!window.DemoScanner)
            return toast('Scanner is unavailable. Reload the app to try again.');
        let consumed = false;
        const live = { index, signature, at: 0, code: '' };
        const validateScan = value => { const active = state.active; if (consumed)
            return 'This scan is already recorded.'; if (!active || active.id !== id || active.stage !== expectedStage)
            return 'This trip has changed. Close the scanner and return to your order.'; const current = kind === 'item' ? ensureTripShopping(active)[live.index] : null; if (kind === 'item' && (!current || tripLineSignature(current) !== live.signature))
            return 'This item has changed. Return to the item list.'; if (kind === 'item' && tripItemQty(active, current) >= scanNeed(current))
            return 'All requested units are already recorded.'; const want = kind === 'item' ? tripExpectedBarcode(current) : expected; return tripBarcodeMatches(want, value) ? true : 'Barcode does not match. Scan the requested ' + (kind === 'item' ? current.name : 'package') + '.'; };
        window.DemoScanner.open({ validateScan, autoStartCamera: kind === 'item', hud: kind === 'item', passWithoutBarcode: kind === 'item', title: kind === 'item' ? 'Scan item barcode' : 'Scan package label', itemName: kind === 'item' ? line.name : undefined, scanPrompt: kind === 'item' ? `Tap the screen to scan · ${tripBarcodeQty(o, line) + 1} of ${scanNeed(line)}` : undefined, onPassTap: kind === 'item' ? () => markTripPass(id) : undefined, description: kind === 'item' ? 'Match the barcode on the requested item.' : '', sampleCodes: kind === 'item' ? [] : [{ label: `Package ${index + 1}`, value: expected }], showBarcodeSheet: kind !== 'item', onUnread: kind === 'item' ? () => { if (!consumed && state.active?.id === id && state.active.stage === 'shopping') openCatalog('trip', undefined, undefined, false, line.name); } : undefined, onScan: value => {
                if (!state.active || state.active.id !== id || state.active.stage !== expectedStage)
                    return false;
                if (kind !== 'item') {
                    if (consumed)
                        return false;
                    consumed = true;
                }
                const active = state.active, current = kind === 'item' ? ensureTripShopping(active)[live.index] : null;
                if (kind === 'item' && (!current || tripLineSignature(current) !== live.signature || tripItemQty(active, current) >= scanNeed(current)))
                    return false;
                const want = kind === 'item' ? tripExpectedBarcode(current) : expected;
                if (!tripBarcodeMatches(want, value)) {
                    modal('Barcode does not match', `<p class="label">The scanned code does not belong to this ${kind === 'item' ? 'shopping item' : 'delivery package'}.</p><div class="item-line"><span>Expected code</span><strong>${esc(want)}</strong></div><div class="info">Nothing was marked complete. Scan the matching barcode.</div><div class="actions"><button class="secondary" data-action="close">Go back</button><button class="primary" data-retry-kind="${kind}" data-retry-index="${live.index}">Try scanning again</button></div>`);
                    return false;
                }
                if (kind === 'item' && value === live.code && Date.now() - live.at < 900)
                    return { title: current.name, prompt: `Scan item barcode · ${tripBarcodeQty(active, current) + 1} of ${scanNeed(current)}` };
                if (kind === 'item') {
                    live.code = value;
                    live.at = Date.now();
                    active.verifiedItemQty[current.id] = Math.min(scanNeed(current), tripBarcodeQty(active, current) + 1);
                    active.shopping = ensureTripShopping(active).map((item, i) => tripItemQty(active, item) >= scanNeed(item) ? i : -1).filter(i => i >= 0);
                }
                else {
                    const list = kind === 'drop' ? (active.verifiedDrops || (active.verifiedDrops = [])) : active.scanned;
                    if (!list.includes(index))
                        list.push(index);
                }
                save();
                if (kind === 'item')
                    focusAfterTripScan(active, current.id);
                trips();
                if (kind === 'item')
                    focusShoppingHeading();
                if (kind === 'item' && current.requiresSerial === true)
                    return scanTripSerial(live.index);
                if (kind === 'item')
                    flashBarcodeAccepted();
                if (kind !== 'item')
                    return toast('Package barcode verified.');
                return false;
            } });
    }
    function showPassStep(name, prompt) {
        const title = document.querySelector('#cg-scanner-title'), promptEl = document.querySelector('#cg-scanner-prompt'), dialog = document.querySelector('.cg-scanner');
        if (title) title.textContent = name;
        if (promptEl) promptEl.textContent = prompt;
        dialog?.classList?.add('cg-scan-flash');
        setTimeout(() => dialog?.classList?.remove('cg-scan-flash'), 280);
    }
    function markTripPass(tripId) {
        const active = state.active;
        if (!active || active.id !== tripId || active.stage !== 'shopping') return;
        const current = ensureTripShopping(active).find(line => tripItemQty(active, line) < scanNeed(line));
        if (!current) {
            window.DemoScanner?.close();
            trips();
            return;
        }
        if (!active.verifiedItemQty || typeof active.verifiedItemQty !== 'object') active.verifiedItemQty = {};
        active.verifiedItemQty[current.id] = Math.min(scanNeed(current), tripBarcodeQty(active, current) + 1);
        if (current.requiresSerial === true) {
            if (!active.itemSerials || typeof active.itemSerials !== 'object') active.itemSerials = {};
            if (!Array.isArray(active.itemSerials[current.id])) active.itemSerials[current.id] = [];
            const serials = active.itemSerials[current.id];
            if (serials.length < tripBarcodeQty(active, current)) serials.push('PASS' + serials.length);
        }
        active.shopping = ensureTripShopping(active).map((item, i) => tripItemQty(active, item) >= scanNeed(item) ? i : -1).filter(i => i >= 0);
        save();
        focusAfterTripScan(active, current.id);
        window.DemoScanner?.close();
        trips();
        focusShoppingHeading();
        flashBarcodeAccepted();
    }
    function retailReceiptPage() { const receipt = state.retailReceipt; if (!receipt) {
        $('#screen').innerHTML = title('Shopping orders', 'Order summaries', 'Save a shopping basket to view its summary.') + `<div class="empty">${icon('receipt')}<h3>No order yet.</h3><p>Build a basket by scanning a barcode or finding a product.</p><button class="primary" data-action="start-shopping">Start shopping</button></div>`;
        return;
    } if (receiptPane === 'kiosk')
        return kioskCheckoutPage(receipt);
    if (receiptPane === 'checkout') {
        $('#screen').innerHTML = clubReceipt(receipt) ? exitPassMarkup(receipt) : selfCheckoutMarkup(receipt);
        return;
    }
    if (showingExitPass(receipt))
        $('#screen').innerHTML = exitPassMarkup(receipt);
    else
        shoppingSummaryPage(receipt); }
    function basketTaxSettings(basket = state.basket) { if (!basket.taxSettings || typeof basket.taxSettings !== 'object')
        basket.taxSettings = { basis: 'store', storeRatePercent: null, shippingAddress: '', shippingState: '', shippingRatePercent: null }; const selectedId = selectedPickupStore()?.storeId || ''; if (basket.taxStoreId !== selectedId) {
        basket.taxSettings = { ...basket.taxSettings, storeRatePercent: null };
        basket.taxStoreId = selectedId;
        save();
    } return basket.taxSettings; }
    function basketTaxLines(basket = state.basket) { return basket.items.map(item => ({ id: item.id, name: item.name, code: /^\d{8,14}$/.test(String(item.code || '')) ? String(item.code) : /^\d{8,14}$/.test(String(item.requestedBarcode || '')) ? String(item.requestedBarcode) : String(item.code || ''), unitPriceCents: linePrice(item), qty: item.qty, taxTreatment: ['auto', 'taxable', 'exempt'].includes(item.taxTreatment) ? item.taxTreatment : 'auto' })); }
    function calculateBasketTax(basket = state.basket) { const settings = basketTaxSettings(basket); return window.OrderTax?.calculate ? window.OrderTax.calculate(basketTaxLines(basket), settings, selectedPickupStore()) : { ready: false, status: 'pending', subtotalCents: linesSubtotal(basket.items), taxCents: null, totalCents: null, ratePercent: null, basis: settings.basis, assumptions: ['Tax estimates are loading. Try again shortly.'] }; }
    function taxDisplayMoney(value) { return value === null || value === undefined ? 'Not included' : money(value); }
    function orderTotalPresentation(tax, subtotalCents) {
        const taxKnown = Number.isSafeInteger(tax?.taxCents) && Number.isSafeInteger(tax?.totalCents);
        return {
            taxText: taxKnown ? money(tax.taxCents) : 'Not included',
            rateText: typeof tax?.ratePercent === 'number' ? String(tax.ratePercent) + '%' : 'No rate for this store',
            totalLabel: taxKnown ? 'Items + estimated tax' : 'Item total',
            totalText: taxKnown ? money(tax.totalCents) : money(subtotalCents)
        };
    }
    function basketTaxSummary(tax, basket = state.basket) { const pending = pendingItemCount(basket.items), subtotal = linesSubtotal(basket.items), shown = orderTotalPresentation(tax, subtotal); return `<div class="item-line"><span>${pending ? 'Known item subtotal' : 'Item subtotal'}</span><strong>${money(subtotal)}</strong></div><div class="item-line"><span>Estimated sales tax</span><strong>${esc(shown.taxText)}</strong></div><div class="item-line"><span>Tax rate</span><strong>${esc(shown.rateText)}</strong></div><div class="item-line"><span>Shipping / delivery fees</span><strong>Not quoted</strong></div><div class="item-line" style="margin-top:16px;font-size:18px"><strong>${esc(shown.totalLabel)}</strong><strong>${shown.totalText}</strong></div><p class="summary-fee-note">${shown.totalLabel === 'Item total' ? 'This total is the item subtotal. Sales tax is not included because this store has no verified rate.' : 'Excludes unquoted shipping or delivery fees.'}</p>${!tax.ready ? `<p class="tax-pending-note">${Array.isArray(tax.issues) && tax.issues.length ? tax.issues.slice(0, 3).map(esc).join('<br>') : 'Checkout can continue. The amount shown is the item total.'}</p>` : ''}`; }
    function refreshBasketTaxTotals() { const tax = calculateBasketTax(), region = $('#basket-tax-summary'), button = $('#basket-review-order'); if (region)
        region.innerHTML = basketTaxSummary(tax); if (button)
        button.disabled = !state.basket.items.length; return tax; }
    function bindBasketTaxEditor() { if (taxEditorCleanup) {
        taxEditorCleanup();
        taxEditorCleanup = null;
    } if (!window.OrderTax?.bindEditor)
        return; const basket = state.basket; taxEditorCleanup = window.OrderTax.bindEditor($('#basket-tax-editor'), basketTaxSettings(basket), selectedPickupStore(), next => { if (state.basket.id !== basket.id)
        return; basket.taxSettings = { ...next }; basket.taxStoreId = selectedPickupStore()?.storeId || ''; save(); refreshBasketTaxTotals(); const editor = $('#basket-tax-editor'), focusedField = editor?.contains?.(document.activeElement) ? document.activeElement?.getAttribute?.('data-ot-field') : null; if (editor) {
        editor.innerHTML = window.OrderTax.editorHTML(basket.taxSettings, selectedPickupStore());
        bindBasketTaxEditor();
        if (['basis', 'storeRatePercent', 'shippingAddress', 'shippingState', 'shippingRatePercent'].includes(focusedField))
            editor.querySelector?.('[data-ot-field="' + focusedField + '"]')?.focus?.({ preventScroll: true });
    } }); }
    function savedOrderTimeZone(receipt) { const candidate = receipt?.timeZone || receipt?.storeSnapshot?.timeZone || receipt?.storeSnapshot?.timezone; try {
        if (candidate) {
            new Intl.DateTimeFormat('en-US', { timeZone: String(candidate) }).format();
            return String(candidate);
        }
    }
    catch { } return 'America/Chicago'; }
    function savedOrderDateTime(receipt) { const time = Date.parse(receipt?.createdAt || ''); if (!Number.isFinite(time))
        return 'Date unavailable'; return new Intl.DateTimeFormat('en-US', { timeZone: savedOrderTimeZone(receipt), year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(time)); }
    function savedReceiptAmount(value) { return Number.isSafeInteger(value) && value >= 0 ? money(value) : 'Not recorded'; }
    function flatLineTax(cents) { return Number((BigInt(cents) * 70000n + 500000n) / 1000000n); }
    function flatOrderTax(lines) { if (!Array.isArray(lines) || !lines.length)
        return null; let subtotal = 0, tax = 0; for (const line of lines) {
        const price = Number.isSafeInteger(line?.price) ? line.price : line?.unitPriceCents, qty = line?.qty; if (!Number.isSafeInteger(price) || price < 0 || !Number.isSafeInteger(qty) || qty < 1)
            return null; const gross = price * qty; if (!Number.isSafeInteger(gross))
            return null; subtotal += gross; tax += line?.taxTreatment === 'exempt' ? 0 : flatLineTax(gross);
    } const total = subtotal + tax; return Number.isSafeInteger(total) ? { subtotalCents: subtotal, taxCents: tax, totalCents: total, ratePercent: 7 } : null; }
    function receiptShownMoney(receipt) { if (Number.isSafeInteger(receipt?.total) && receipt.total >= 0)
        return { subtotal: Number.isSafeInteger(receipt.subtotal) ? receipt.subtotal : receipt.total, tax: Number.isSafeInteger(receipt.tax) ? receipt.tax : null, total: receipt.total, taxKnown: Number.isSafeInteger(receipt.tax) }; const flat = flatOrderTax(receipt?.lines); return flat ? { subtotal: flat.subtotalCents, tax: flat.taxCents, total: flat.totalCents, taxKnown: true } : null; }
    function savedItemCount(receipt) { if (!Array.isArray(receipt.lines) || receipt.lines.some(item => !Number.isInteger(item.qty) || item.qty < 0))
        return null; return receipt.lines.reduce((sum, item) => sum + item.qty, 0); }
    function overviewLocationMarkup(receipt) { const store = receipt.storeSnapshot, complete = store && store.storeId && store.address && store.city && store.state && store.postalCode, savedName = receipt.store; return `<div class="order-overview-location">${icon('pin')}<div><strong>${complete ? (receipt.storeRole === 'selected-shopping-location' ? 'Selected shopping location' : 'Store location') + ' · Store #' + esc(store.storeId) : 'Store'}</strong>${complete ? `<p>${esc(store.name || (clubStore(store) ? "Sam's Club" : 'Walmart'))}</p><p>${esc(store.address)}</p>` : `${savedName ? `<p>${esc(savedName)}</p>` : ''}<p>Store details unverified.</p>`}</div></div>`; }
    function receiptTaxRows(receipt) { if (receipt.taxSnapshot?.ready && window.OrderTax?.receiptHTML)
        return window.OrderTax.receiptHTML(receipt.taxSnapshot); const shown = receiptShownMoney(receipt); return `<div class="item-line"><span>Estimated sales tax</span><strong>${shown?.taxKnown ? savedReceiptAmount(shown.tax) : savedReceiptAmount(receipt.tax)}</strong></div><div class="item-line"><span>Tax rate</span><strong>${shown?.taxKnown ? '7%' : 'Not recorded'}</strong></div><p class="tax-basis-note">Estimated at 7% for every store. Shipping and fees are not included.</p>`; }
    function savedReceiptPerson(receipt, role) { const direct = receipt[role + 'Name'], nested = receipt[role]?.name, value = typeof direct === 'string' ? direct : typeof nested === 'string' ? nested : ''; return value.trim().slice(0, 120); }
    function exitDriverName(receipt) {
        const account = String(window.DriverAccount?.getProfile?.().name || '').trim();
        const saved = savedReceiptPerson(receipt, 'driver');
        if (account && account !== 'Driver') return account.slice(0, 80);
        if (saved && saved !== 'Driver') return saved.slice(0, 80);
        return account || saved || 'Driver';
    }
    const clientPaymentLabels = { paid: 'Paid', prepaid: 'Prepaid delivery', cancelled: 'Cancelled', refunded: 'Refunded', expired: 'Expired', missing: 'No matching transaction' };
    function receiptPaymentPresentation(receipt) {
        if (receipt && receipt.connected === true && window.OrderStatus?.present) {
            const view = window.OrderStatus.present(receipt);
            if (view && view.paymentLabel && view.paymentLabel !== 'Not confirmed') {
                const code = typeof receipt.transaction?.state === 'string' ? receipt.transaction.state : 'confirmed';
                return { label: view.paymentLabel, code };
            }
        }
        if (receipt && Object.prototype.hasOwnProperty.call(clientPaymentLabels, receipt.paymentStatus))
            return { label: clientPaymentLabels[receipt.paymentStatus], code: receipt.paymentStatus };
        if (receipt?.kind === 'trip-summary')
            return { label: 'Prepaid delivery', code: 'prepaid' };
        if (receipt?.paymentStatus === 'not-processed')
            return { label: 'Paid', code: 'ready' };
        return { label: 'Paid', code: 'paid' };
    }
    function receiptPaymentMarkup(receipt) { const status = receiptPaymentPresentation(receipt); return `<div class="receipt-payment-row"><span>Customer payment</span><strong data-payment-status="${esc(status.code)}">${esc(status.label)}</strong></div>`; }
    function receiptCountLabel(receipt) { const count = savedItemCount(receipt); return count === null ? 'Item count unavailable' : count + (count === 1 ? ' item' : ' items'); }
    function receiptSavedTotals(receipt) { const shown = receiptShownMoney(receipt), explicit = receipt.totalBasis === 'items-and-estimated-tax-excludes-unquoted-fulfillment'; const taxKnown = shown ? shown.taxKnown : Number.isSafeInteger(receipt.tax); const subtotal = shown ? shown.subtotal : receipt.subtotal; const tax = shown && shown.taxKnown ? shown.tax : receipt.tax; const total = shown ? shown.total : receipt.total; const totalLabel = taxKnown ? (explicit || !Number.isSafeInteger(receipt.total) ? 'Items + estimated tax' : 'Total') : 'Item total'; return `<div class="receipt-saved-totals"><div><span>Item subtotal</span><strong>${savedReceiptAmount(subtotal)}</strong></div><div><span>Estimated sales tax</span><strong>${taxKnown ? savedReceiptAmount(tax) : 'Not included'}</strong></div><div><span>Shipping / delivery fees</span><strong>Not quoted</strong></div><div class="receipt-total-row"><strong>${totalLabel}</strong><strong>${savedReceiptAmount(total)}</strong></div>${taxKnown ? '<p class="receipt-fee-note">Estimated at 7% for every store. Shipping and fees are not included.</p>' : ''}</div>`; }
    function receiptSummaryItems(receipt) { const lines = Array.isArray(receipt.lines) ? receipt.lines : []; return lines.length ? `<div class="receipt-summary-items">${lines.map(item => `<div class="receipt-summary-item"><span class="product-image">${itemImage(item.image) ? `<img src="${esc(itemImage(item.image))}" alt="${esc(item.name)}" loading="lazy" referrerpolicy="no-referrer">` : icon('bag')}</span><span class="copy"><strong>${esc(item.name || 'Item')}</strong>${item.size ? `<small>${esc(item.size)}</small>` : ''}<small>Qty ${esc(item.qty)} · ${savedReceiptAmount(item.price)} each</small>${item.code ? `<small>${esc(productCodeLabel(item.code))}</small>` : ''}${Array.isArray(item.serials) && item.serials.length ? `<small>Recorded serials: ${item.serials.map(esc).join(', ')}</small>` : ''}${productSource(item)}</span><strong>${savedReceiptAmount(lineAmount(item))}</strong></div>`).join('')}</div>` : '<p class="tax-basis-note">Item details were not recorded with this order.</p>'; }
    function exitPassWhen(date = new Date()) {
        const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date);
        const clockTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(date);
        return {
            clock: weekday + ', ' + clockTime,
            day: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date).replace(/(\w+)\s/, '$1. ')
        };
    }
    function syncExitPassClock() {
        clearInterval(exitClockHandle);
        const clock = document.querySelector('[data-exit-clock]'), day = document.querySelector('[data-exit-day]');
        if (!clock || !day)
            return;
        const paint = () => { const when = exitPassWhen(); clock.textContent = when.clock; day.textContent = when.day; };
        paint();
        exitClockHandle = setInterval(paint, 15000);
    }
    function cleanCustomerName(value) {
        return String(value || '').replace(/[\u0000-\u001F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    }
    function exitCustomerLabel(value) {
        const parts = String(value || '').trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2 && parts[0] !== 'Customer')
            return parts[0] + ' ' + parts[parts.length - 1].slice(0, 1).toUpperCase() + '.';
        return parts.join(' ') || 'Customer';
    }
    function offeredCustomerName(order) {
        const raw = cleanCustomerName(Array.isArray(order?.customers) ? order.customers[0] : '');
        return raw.split(/\s+/)[0] === 'Customer' ? '' : raw;
    }
    function exitScanText(receipt) {
        const count = savedItemCount(receipt);
        const qty = count === null ? '' : String(count);
        const total = savedReceiptAmount(receiptShownMoney(receipt)?.total ?? receipt.total).replace(/[^\x20-\x7E]/g, '');
        const order = String(receipt.orderId || 'EXIT').replace(/[^\x20-\x7E]/g, '');
        const full = [qty, total, order].filter(Boolean).join(' ');
        if (full.length <= 32) return full;
        return [qty, order].filter(Boolean).join(' ').slice(0, 32) || 'EXIT';
    }
    function exitBarcode(receipt) {
        const text = exitScanText(receipt);
        const code = window.PassCode?.svg?.(text) || '';
        return `<figure class="spark-exit-barcode"><div class="spark-exit-bars"><div class="spark-exit-symbol">${code}</div><i class="spark-exit-laser" aria-hidden="true"></i></div><figcaption class="spark-exit-caption">${esc(text)}</figcaption></figure>`;
    }
    function exitQr(receipt) {
        const text = exitScanText(receipt);
        const code = window.PassCode?.qr?.(text) || '';
        return `<figure class="spark-exit-qr"><div class="spark-exit-qr-mark">${code}</div><figcaption>QR code</figcaption><figcaption class="spark-exit-caption">${esc(text)}</figcaption></figure>`;
    }
    function selfCheckoutIcon(kind) {
        const paths = {
            barcode: '<path d="M4 5h2v14H4zM8 5h1.4v14H8zM11 5h2.2v14H11zM15 5h1.2v14H15zM18 5h2v14h-2z"/>',
            tag: '<path d="M14.5 4.5 20 10l-8.2 8.2a2 2 0 0 1-2.8 0L4 13.2a2 2 0 0 1 0-2.8L12.2 2.2h2.3ZM16 8.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z"/><path d="M8 16.5c2.2-1.2 3.4-2.8 4.2-4.6" fill="none" stroke="#3b6ff0" stroke-width="1.6" stroke-linecap="round"/>',
            cart: '<path d="M6 6h15l-1.6 8.2H8.2L6 6Z"/><path d="M6 6 5 3H2" fill="none" stroke="#3b6ff0" stroke-width="1.7" stroke-linecap="round"/><circle cx="9" cy="18.2" r="1.5"/><circle cx="17" cy="18.2" r="1.5"/>',
            help: '<circle cx="12" cy="12" r="9" fill="none" stroke="#3b6ff0" stroke-width="1.8"/><path d="M9.2 9.1a2.8 2.8 0 1 1 3.6 2.7c-.8.3-1.3 1-1.3 1.8" fill="none" stroke="#3b6ff0" stroke-width="1.7" stroke-linecap="round"/><circle cx="11.5" cy="16.6" r=".9"/>'
        };
        return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[kind] || ''}</svg>`;
    }
    function selfCheckoutMarkup(receipt) {
        return `<section class="self-checkout" data-receipt-view="self-checkout" aria-label="Self-Checkout Process">
    <header class="self-checkout-top"><span></span><h1>Self-Checkout Process</h1><button type="button" data-action="trip-help" aria-label="Help">${icon('help')}</button></header>
    <img class="self-checkout-art" src="/assets/self-checkout-art.png" alt="Scan the phone at the register, or use a handheld scanner.">
    <article class="self-checkout-card">
      <h2>Here's your checkout barcode:</h2>
      <img class="self-checkout-code" src="/assets/checkout-barcode.png?v=sharpie" alt="Checkout barcode 071641371613">
      <details class="self-checkout-fallback">
        <summary>Barcode won't scan?</summary>
        <p>Show this code to an associate if the barcode does not read.</p>
        ${exitQr(receipt)}
      </details>
    </article>
    <ul class="self-checkout-steps">
      <li>${selfCheckoutIcon('barcode')}<p><strong>Barcode scan:</strong> You can use the scanner on the register or the handheld scanner.</p></li>
      <li>${selfCheckoutIcon('tag')}<p><strong>Personal items:</strong> We suggest keeping personal items you're buying separate from the customer's order.</p></li>
      <li>${selfCheckoutIcon('cart')}<p><strong>Cart review:</strong> We'll let you know if an associate needs to review your cart.</p></li>
      <li>${selfCheckoutIcon('help')}<p><strong>Need help?</strong> If you have any questions, feel free to ask an associate.</p></li>
    </ul>
    <button type="button" class="self-checkout-leave" data-action="show-exit-pass">Go to Exit Pass</button>
    ${state.active ? '<button type="button" class="secondary full" data-action="complete-trip">Complete trip</button>' : ''}
    <button type="button" class="self-checkout-summary" data-action="view-order-summary">View order summary</button>
  </section>`;
    }
    function exitPassMarkup(receipt) {
        const when = exitPassWhen(), shown = receiptPaymentPresentation(receipt), count = receiptCountLabel(receipt);
        const payment = shown.code === 'ready' ? { label: 'Prepaid delivery', code: 'prepaid' } : shown;
        const driver = exitDriverName(receipt);
        const customer = exitCustomerLabel(savedReceiptPerson(receipt, 'customer'));
        return `<section class="spark-exit" data-receipt-view="exit-pass" aria-label="Exit Pass">
    <div class="spark-exit-tools"><button type="button" data-action="trip-help" aria-label="Messages">${icon('message')}</button><button type="button" data-action="trip-help" aria-label="Help">${icon('help')}</button></div>
    <h1>Thanks for shopping for your community!</h1>
    <article class="spark-exit-card">
      <div class="spark-exit-top"><em>Exit Pass</em><div class="spark-exit-chip" data-payment-status="${esc(payment.code)}">${esc(payment.label)}</div></div>
      <div class="spark-exit-when"><div><strong data-exit-clock>${esc(when.clock)}</strong><span data-exit-day>${esc(when.day)}</span></div><b>${esc(count)}</b></div>
      <p class="spark-exit-driver">Driver<strong>${esc(driver)}</strong></p>
      <div class="spark-exit-box"><div class="spark-exit-people"><div><small>Customer</small><strong>${esc(customer)}</strong></div><div class="spark-exit-total"><small>Total</small><strong>${savedReceiptAmount(receiptShownMoney(receipt)?.total ?? receipt.total)}</strong></div></div>${exitBarcode(receipt)}</div>
      <button type="button" class="spark-exit-summary" data-action="view-order-summary">View order summary</button>
    </article>
    ${clubReceipt(receipt) ? `<div class="spark-exit-note"><span aria-hidden="true">${icon('shield')}</span><p><strong>Club exit:</strong> Show this Exit Pass at the door. An associate may scan the pass and a few items in the cart.</p></div><div class="spark-exit-note"><span aria-hidden="true">${icon('check')}</span><p><strong>No self-checkout:</strong> Sam’s Club shopping orders do not use a register barcode. This pass confirms the prepaid order.</p></div>` : `<div class="spark-exit-note"><span aria-hidden="true">${icon('shield')}</span><p><strong>Anti-theft devices:</strong> If an item has a security device, an associate can remove it before bagging.</p></div><div class="spark-exit-note"><span aria-hidden="true">${icon('check')}</span><p><strong>Proof of purchase:</strong> If requested, you can show this exit pass.</p></div>`}
    <button type="button" class="spark-exit-leave" data-action="start-delivery">I've left the store</button>
    ${state.active ? '<button type="button" class="secondary full" data-action="complete-trip">Complete trip</button>' : ''}
  </section>`;
    }
    function kioskBarcode(receipt) {
        const code = window.PassCode?.svg?.(exitScanText(receipt)) || '';
        return `<figure class="kiosk-barcode"><div class="kiosk-bars">${code}</div></figure>`;
    }
    function kioskCheckoutPage(receipt) {
        const customer = exitCustomerLabel(savedReceiptPerson(receipt, 'customer'));
        $('#screen').innerHTML = `<section class="kiosk-checkout" aria-label="Check out">
    <header class="kiosk-top"><span></span><h1>Check out</h1><button type="button" data-action="trip-help" aria-label="Help">${icon('help')}</button></header>
    <p class="kiosk-lead">Scan this barcode at self-checkout.</p>
    <p class="kiosk-sub">The order is prepaid. Do not scan each item or pay at the register.</p>
    <article class="kiosk-card">
      <div class="kiosk-meta"><span>${esc(customer)}</span><strong>${esc(receiptCountLabel(receipt))}</strong></div>
      ${kioskBarcode(receipt)}
      <details class="kiosk-backup">
        <summary>Can't scan barcode?</summary>
        <p>Hold this code up to the scanner if the barcode does not read.</p>
        ${exitQr(receipt)}
      </details>
    </article>
    <div class="kiosk-notes">
      <p>Review bagging before you leave the register. An associate can remove a security tag.</p>
      <p>If the register says invalid barcode, cancel the transaction. Scan again when it is back at the start screen.</p>
    </div>
    <button class="kiosk-next" type="button" data-action="show-exit-pass">Go to Exit Pass</button>
  </section>`;
    }
    function showingExitPass(receipt) { if (!receipt || receiptPane === 'summary' || receiptPane === 'kiosk')
        return false; if (receipt.kind === 'independent')
        return true; return receipt.kind === 'trip-summary' && state.active?.stage === 'checkout' && (state.active.id === receipt.tripId || state.active.receiptId === receipt.orderId); }
    function sparkSummaryItems(receipt) {
        const lines = Array.isArray(receipt.lines) ? receipt.lines : [];
        if (!lines.length)
            return '<p class="spark-summary-empty">Item details were not recorded with this order.</p>';
        return `<ul class="spark-summary-items">${lines.map(item => `<li class="spark-summary-item"><span class="thumb">${itemImage(item.image) ? `<img src="${esc(itemImage(item.image))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : icon('bag')}</span><span class="copy"><strong>${esc(item.name || 'Item')}</strong>${item.size ? `<small>${esc(item.size)}</small>` : ''}<small>Qty ${esc(item.qty)}</small></span><b>${savedReceiptAmount(lineAmount(item))}</b></li>`).join('')}</ul>`;
    }
    function sparkPickupMarkup(receipt) {
        const store = receipt.storeSnapshot;
        const complete = store && store.address && store.city;
        const name = complete ? (store.name || (clubStore(store) ? "Sam's Club" : 'Walmart')) : (receipt.store || 'Walmart');
        const city = complete ? [store.city, store.state, store.postalCode].filter(Boolean).join(', ') : '';
        return `<div class="spark-summary-pickup"><p>Pickup</p><strong>${esc(name)}</strong>${complete ? `<span>${esc(store.address)}</span><span>${esc(city)}</span>` : '<span>Store details unverified.</span>'}<span class="spark-summary-when">${esc(savedOrderDateTime(receipt))}</span></div>`;
    }
    function shoppingSummaryPage(receipt) {
        const customer = exitCustomerLabel(savedReceiptPerson(receipt, 'customer'));
        const shown = receiptShownMoney(receipt);
        const continueTrip = receipt.kind !== 'independent' && state.active && (state.active.id === receipt.orderId || state.active.id === receipt.tripId);
        const backToPass = receipt.kind === 'independent' || (receipt.kind === 'trip-summary' && state.active?.stage === 'checkout' && (state.active.id === receipt.tripId || state.active.receiptId === receipt.orderId));
        const back = backToPass ? (receiptReturn === 'checkout' && !clubReceipt(receipt) ? 'show-self-checkout' : 'show-exit-pass') : 'shopping-history';
        const code = String(receipt.orderId || '').replace(/^DK-[A-Z]-/i, '');
        $('#screen').innerHTML = `<section class="receipt-flow spark-summary" data-receipt-view="summary" aria-label="Order summary">
    <header class="receipt-flow-header"><button type="button" data-action="${back}" aria-label="${back === 'show-self-checkout' ? 'Back to self-checkout' : back === 'show-exit-pass' ? 'Back to exit pass' : 'View orders'}">${icon('chevron', 'back-icon')}</button><h1>Order summary</h1><span></span></header>
    <article class="spark-summary-card">
      <div class="spark-summary-top"><div><p class="spark-summary-kicker">Customer</p><h2 class="spark-summary-name">${esc(customer)}</h2><p class="spark-summary-meta">${receiptCountLabel(receipt)} · Prepaid · ${esc(code)}</p></div><strong class="spark-summary-total">${savedReceiptAmount(shown?.total ?? receipt.total)}</strong></div>
      ${sparkSummaryItems(receipt)}
      <div class="spark-summary-lines"><div><span>Subtotal</span><b>${savedReceiptAmount(shown?.subtotal ?? receipt.subtotal)}</b></div><div class="due"><span>Amount due at pickup</span><b>${money(0)}</b></div><div class="grand"><span>Prepaid total</span><b>${savedReceiptAmount(shown?.total ?? receipt.total)}</b></div></div>
      ${sparkPickupMarkup(receipt)}
    </article>
    ${continueTrip ? '<button class="receipt-main-button blue" data-action="continue-trip">Continue trip</button>' : ''}
  </section>`;
    }
    function parseMoney(value) { const t = String(value).trim(); if (!t)
        return 0; if (!/^\d{1,7}(\.\d{0,2})?$/.test(t))
        return null; const [w, d = ''] = t.split('.'); const n = parseInt(w, 10) * 100 + parseInt((d + '00').slice(0, 2), 10); return Number.isSafeInteger(n) && n >= 0 && n <= 100000000 ? n : null; }
    function linesSubtotal(items) { return items.reduce((sum, i) => sum + (lineAmount(i) ?? 0), 0); }
    function ensureTripShopping(o) { if (!Array.isArray(o.orderLines))
        o.orderLines = orderedLines().map(i => ({ ...i })); if (!o.verifiedItemQty || typeof o.verifiedItemQty !== 'object') {
        o.verifiedItemQty = {};
        for (const index of Array.isArray(o.shopping) ? o.shopping : []) {
            const item = o.orderLines[index];
            if (item)
                o.verifiedItemQty[item.id] = 1;
        }
    } if (!o.itemSerials || typeof o.itemSerials !== 'object')
        o.itemSerials = {}; return [...o.orderLines, ...(Array.isArray(o.extraItems) ? o.extraItems : [])]; }
    function scanNeed(item) { const qty = Number.isInteger(item?.qty) && item.qty > 0 ? Math.min(99, item.qty) : 1; return Math.max(2, qty); }
    function tripBarcodeQty(o, item) { const n = o.verifiedItemQty?.[item.id]; return Number.isInteger(n) ? Math.min(scanNeed(item), Math.max(0, n)) : 0; }
    function tripSerials(o, item) { return Array.isArray(o.itemSerials?.[item.id]) ? o.itemSerials[item.id] : []; }
    function tripItemQty(o, item) { return item.requiresSerial === true ? Math.min(tripBarcodeQty(o, item), tripSerials(o, item).length) : tripBarcodeQty(o, item); }
    function tripLineSignature(item) { return JSON.stringify([item.id, String(item.code || ''), tripExpectedBarcode(item), item.qty, item.requiresSerial === true]); }
    function tripBarcodeMatches(expected, value) { const clean = x => String(x || '').trim().toUpperCase(), a = clean(expected), b = clean(value); if (/^\d{8,14}$/.test(a) && /^\d{8,14}$/.test(b))
        return a.replace(/^0+/, '') === b.replace(/^0+/, ''); return a !== '' && a === b; }
    function tripUnitsReady(o) { const lines = ensureTripShopping(o); return lines.length > 0 && lines.every(i => tripItemQty(o, i) === scanNeed(i)); }
    function tripLinePriceIssue(o, item) { if (!validPrice(item.price))
        return 'Price pending. Recheck the Walmart listing.'; if (item.external !== true)
        return ''; const offer = normalizedRetailerOffer(item.retailerOffer); if (item.price === null || !offer || offer.priceCents !== item.price || !window.CatalogData?.eligible?.({ ...item, retailerOffer: offer }, tripStore(o)?.storeId))
        return 'Recheck the current Walmart price before saving.'; return ''; }
    function tripShoppingReady(o) { return tripUnitsReady(o) && ensureTripShopping(o).every(i => !tripLinePriceIssue(o, i)); }
    function tripExpectedBarcode(item) { const code = String(item.code || ''); if (/^\d{8,14}$/.test(code) || /^CG-ITEM-/i.test(code))
        return code; return ['verified', 'reviewed_mapping'].includes(item.barcodeMatch) && /^\d{8,14}$/.test(String(item.requestedBarcode || '')) ? String(item.requestedBarcode) : ''; }
    function tripShoppingProgress(o) { const lines = ensureTripShopping(o); return { found: lines.reduce((n, i) => n + tripItemQty(o, i), 0), total: lines.reduce((n, i) => n + scanNeed(i), 0) }; }
    function basketShoppingActive() { return state.basket?.stage === 'shopping' && Array.isArray(state.basket.items) && state.basket.items.length > 0; }
    function ensureBasketShopping(b = state.basket) { if (!b.verifiedItemQty || typeof b.verifiedItemQty !== 'object')
        b.verifiedItemQty = {}; if (!b.itemSerials || typeof b.itemSerials !== 'object')
        b.itemSerials = {}; return Array.isArray(b.items) ? b.items : []; }
    function basketBarcodeQty(b, item) { const n = b.verifiedItemQty?.[item.id]; return Number.isInteger(n) ? Math.min(scanNeed(item), Math.max(0, n)) : 0; }
    function basketSerials(b, item) { return Array.isArray(b.itemSerials?.[item.id]) ? b.itemSerials[item.id] : []; }
    function basketItemQty(b, item) { return item.requiresSerial === true ? Math.min(basketBarcodeQty(b, item), basketSerials(b, item).length) : basketBarcodeQty(b, item); }
    function basketLineSignature(item) { return JSON.stringify([item.id, String(item.code || ''), tripExpectedBarcode(item), item.qty, item.requiresSerial === true]); }
    function basketUnitsReady(b) { const lines = ensureBasketShopping(b); return lines.length > 0 && lines.every(i => basketItemQty(b, i) === scanNeed(i)); }
    function basketShoppingProgress(b) { const lines = ensureBasketShopping(b); return { found: lines.reduce((n, i) => n + basketItemQty(b, i), 0), total: lines.reduce((n, i) => n + scanNeed(i), 0) }; }
    function basketShownTotal(b) { const tax = calculateBasketTax(b); return Number.isSafeInteger(tax.totalCents) ? tax.totalCents : linesSubtotal(b.items); }
    function startBasketShopping(id) { const b = state.basket; if (!b || b.id !== id || !b.items.length)
        return; b.customerName = cleanCustomerName($('#checkout-customer')?.value) || b.customerName || ''; b.stage = 'shopping'; ensureBasketShopping(b); save(); close(); shoppingTab = 'basket'; go('shop'); }
    function editBasket() { if (!state.basket)
        return; state.basket.stage = 'basket'; save(); shoppingTab = 'basket'; shopping(); }
    function scanNextBasketItem() { const b = state.basket; if (b?.stage !== 'shopping')
        return; const index = ensureBasketShopping(b).findIndex(i => basketItemQty(b, i) < scanNeed(i)); if (index >= 0)
        return scanBasketItem(index); if (basketUnitsReady(b))
        finalizeBasket(b.id); }
    function scanBasketSerial(index) { const b = state.basket; if (b?.stage !== 'shopping')
        return; const item = ensureBasketShopping(b)[index]; if (!item || item.requiresSerial !== true || basketSerials(b, item).length >= basketBarcodeQty(b, item))
        return; const id = b.id, signature = basketLineSignature(item), unit = basketSerials(b, item).length; let consumed = false; const validateScan = value => { const basket = state.basket; if (consumed)
        return 'This serial is already recorded.'; if (basket?.id !== id || basket.stage !== 'shopping')
        return 'This basket changed. Return to the item list.'; const current = ensureBasketShopping(basket)[index]; if (!current || basketLineSignature(current) !== signature || basketSerials(basket, current).length !== unit || basketBarcodeQty(basket, current) <= unit)
        return 'This item changed. Return to the item list.'; const serial = String(value || '').trim().toUpperCase(); if (!/^[A-Z0-9][A-Z0-9._-]{3,79}$/.test(serial))
        return 'Scan or enter the unit serial number.'; if (ensureBasketShopping(basket).some(i => tripBarcodeMatches(tripExpectedBarcode(i) || i.code, serial)))
        return 'That is the product barcode. Scan the unit serial instead.'; if (Object.values(basket.itemSerials).flat().includes(serial))
        return 'That serial is already recorded. Scan the next unit’s serial.'; return true; }; window.DemoScanner?.open({ validateScan, autoStartCamera: true, acceptedNotice: 'Barcode accepted', title: 'Record item serial', itemName: item.name, scanPrompt: `Scan serial number · ${unit + 1} of ${scanNeed(item)}`, description: 'Record the individual unit serial. This does not validate it with the manufacturer.', inputLabel: 'Enter unit serial number', sampleCodes: [], showBarcodeSheet: false, onScan: value => { if (consumed || state.basket?.id !== id || state.basket.stage !== 'shopping')
            return; const check = validateScan(value); consumed = true; if (check !== true) {
            shopping();
            return toast(check);
        } const current = ensureBasketShopping(state.basket)[index], serial = String(value || '').trim().toUpperCase(); if (!current || basketLineSignature(current) !== signature || basketSerials(state.basket, current).length !== unit || basketBarcodeQty(state.basket, current) <= unit)
            return; if (!state.basket.itemSerials[current.id])
            state.basket.itemSerials[current.id] = []; state.basket.itemSerials[current.id].push(serial); save(); shopping(); toast('Unit serial recorded.'); } }); }
    function scanBasketItem(index) { const b = state.basket; if (b?.stage !== 'shopping')
        return; const lines = ensureBasketShopping(b); if (!Number.isInteger(index) || index < 0 || index >= lines.length)
        return; const line = lines[index], id = b.id, expected = tripExpectedBarcode(line), signature = basketLineSignature(line); if (line.requiresSerial === true && basketSerials(b, line).length < basketBarcodeQty(b, line))
        return scanBasketSerial(index); if (basketItemQty(b, line) >= scanNeed(line))
        return toast('All units of this item are already recorded.'); if (!expected)
        return toast('This item has no saved barcode to match.'); if (!window.DemoScanner)
        return toast('Scanner is unavailable. Reload the app to try again.'); let consumed = false; const live = { index, signature, at: 0, code: '' }; const validateScan = value => { const basket = state.basket; if (consumed)
        return 'This scan is already recorded.'; if (!basket || basket.id !== id || basket.stage !== 'shopping')
        return 'This basket has changed. Close the scanner and return to your order.'; const current = ensureBasketShopping(basket)[live.index]; if (!current || basketLineSignature(current) !== live.signature)
        return 'This item has changed. Return to the item list.'; if (basketItemQty(basket, current) >= scanNeed(current))
        return 'All requested units are already recorded.'; const want = tripExpectedBarcode(current); return tripBarcodeMatches(want, value) ? true : 'Barcode does not match. Scan the requested ' + current.name + '.'; }; window.DemoScanner.open({ validateScan, autoStartCamera: true, hud: true, passWithoutBarcode: true, title: 'Scan item barcode', itemName: line.name, scanPrompt: `Tap the screen to scan · ${basketBarcodeQty(b, line) + 1} of ${scanNeed(line)}`, onPassTap: () => markBasketPass(id), description: 'Match the barcode on the requested item.', sampleCodes: [], showBarcodeSheet: false, onScan: value => {
            if (!state.basket || state.basket.id !== id || state.basket.stage !== 'shopping')
                return false;
            const basket = state.basket, current = ensureBasketShopping(basket)[live.index];
            if (!current || basketLineSignature(current) !== live.signature || basketItemQty(basket, current) >= scanNeed(current))
                return false;
            const want = tripExpectedBarcode(current);
            if (!tripBarcodeMatches(want, value)) {
                modal('Barcode does not match', `<p class="label">The scanned code does not belong to this shopping item.</p><div class="item-line"><span>Expected code</span><strong>${esc(want)}</strong></div><div class="info">Nothing was marked complete. Scan the matching barcode.</div><div class="actions"><button class="secondary" data-action="close">Go back</button><button class="primary" data-retry-basket="${live.index}">Try scanning again</button></div>`);
                return false;
            }
            if (value === live.code && Date.now() - live.at < 900)
                return { title: current.name, prompt: `Scan item barcode · ${basketBarcodeQty(basket, current) + 1} of ${scanNeed(current)}` };
            live.code = value;
            live.at = Date.now();
            basket.verifiedItemQty[current.id] = Math.min(scanNeed(current), basketBarcodeQty(basket, current) + 1);
            save();
            shopping();
            if (current.requiresSerial === true)
                return scanBasketSerial(live.index);
            flashBarcodeAccepted();
            return false;
        } }); }
    function markBasketPass(basketId) { const basket = state.basket; if (!basket || basket.id !== basketId || basket.stage !== 'shopping')
        return; const current = ensureBasketShopping(basket).find(line => basketItemQty(basket, line) < scanNeed(line)); if (!current) {
        window.DemoScanner?.close();
        shopping();
        return;
    } if (!basket.verifiedItemQty || typeof basket.verifiedItemQty !== 'object')
        basket.verifiedItemQty = {}; basket.verifiedItemQty[current.id] = Math.min(scanNeed(current), basketBarcodeQty(basket, current) + 1); if (current.requiresSerial === true) {
        if (!basket.itemSerials || typeof basket.itemSerials !== 'object')
            basket.itemSerials = {};
        if (!Array.isArray(basket.itemSerials[current.id]))
            basket.itemSerials[current.id] = [];
        const serials = basket.itemSerials[current.id];
        if (serials.length < basketBarcodeQty(basket, current))
            serials.push('PASS' + serials.length);
    } save(); window.DemoScanner?.close(); shopping(); flashBarcodeAccepted(); }
    function basketShoppingPage(b) { const progress = basketShoppingProgress(b), done = basketUnitsReady(b), store = selectedPickupStore(), place = store ? store.city + ', ' + store.state + ' ' + store.postalCode : '', customer = exitCustomerLabel(b.customerName || ''); const rows = ensureBasketShopping(b).map((line, index) => { const qty = basketItemQty(b, line), complete = qty >= scanNeed(line); const placeBits = [['Aisle', line.aisle], ['Section', line.section], ['Modular', line.modular]].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== ''); return `<article class="ref-shop-row"><span class="ref-shop-index ${complete ? 'done' : ''}">${complete ? icon('check') : index + 1}</span><span class="ref-shop-photo">${itemImage(line.image) ? `<img src="${esc(itemImage(line.image))}" alt="" referrerpolicy="no-referrer">` : icon('bag')}</span><span class="ref-shop-copy"><strong>${esc(line.name)}</strong>${line.size ? `<small>${esc(line.size)}</small>` : ''}${placeBits.map(([label, value]) => `<small class="ref-aisle">${label} <strong>${esc(String(value).slice(0, 40))}</strong></small>`).join('')}${complete ? '<small>All requested units recorded</small>' : ''}</span><span class="ref-shop-side"><strong>${money(line.price)}</strong><small>${qty}/${scanNeed(line)}</small>${complete ? '' : `<button data-basket-shop="${index}">${line.requiresSerial === true && basketSerials(b, line).length < basketBarcodeQty(b, line) ? 'SERIAL' : 'SCAN'}</button>`}<button type="button" data-item-remove="${esc(line.id)}" data-item-scope="basket">Remove</button></span></article>`; }).join(''); return `<section class="focus-shopping-screen ref-shop"><header class="focus-shopping-header"><button data-action="basket-edit" aria-label="Back to basket">${icon('chevron', 'back-icon')}</button><h1>Shopping</h1><span></span></header><div class="ref-order"><p class="ref-order-code">IN PROGRESS · ${esc(b.id)}</p><p class="ref-order-who">#${esc(b.id)} · ${esc(customer)}</p><p class="ref-order-meta">${progress.found} of ${progress.total} scanned · ${money(basketShownTotal(b))} · ${esc(place)}</p></div><main class="focus-shopping-content" data-driver-sheet data-sheet-expanded="true"><button type="button" data-sheet-handle hidden aria-label="Expand or collapse item details"></button><div data-sheet-body><div class="ref-shop-list">${rows}</div><div class="ref-shop-notes"><p>Bag electronics separately.</p><p>Scan each item twice. Scan the barcode, then the serial number when asked.</p><p>Do not substitute high-value items.</p></div></div></main><footer class="focus-shopping-footer ref-shop-footer">${done ? '<p class="ref-done">You’re done shopping</p>' : ''}<button class="focus-scan-button" data-action="${done ? 'basket-self-checkout' : 'scan-next-basket-item'}">${done ? 'Continue to self-checkout' : 'Scan next item'}</button><button class="ref-cancel" type="button" data-action="basket-edit">Back to basket</button></footer></section>`; }
    function scanNextTripItem() { const o = state.active; if (o?.stage !== 'shopping')
        return; const index = ensureTripShopping(o).findIndex(i => tripItemQty(o, i) < scanNeed(i)); if (index >= 0)
        scanCode('item', index);
    else {
        const item = ensureTripShopping(o).find(i => tripLinePriceIssue(o, i));
        if (item)
            return openCatalog('trip', catalogRecheckCode(item), item.id);
        reviewTripOrder();
    } }
    function scanTripSerial(index) { const o = state.active; if (o?.stage !== 'shopping')
        return; const item = ensureTripShopping(o)[index]; if (!item || item.requiresSerial !== true || tripSerials(o, item).length >= tripBarcodeQty(o, item))
        return; const id = o.id, signature = tripLineSignature(item), unit = tripSerials(o, item).length; let consumed = false; const validateScan = value => { const active = state.active; if (consumed)
        return 'This serial is already recorded.'; if (active?.id !== id || active.stage !== 'shopping')
        return 'This trip changed. Return to the order.'; const current = ensureTripShopping(active)[index]; if (!current || tripLineSignature(current) !== signature || tripSerials(active, current).length !== unit || tripBarcodeQty(active, current) <= unit)
        return 'This item changed. Return to the item list.'; const serial = String(value || '').trim().toUpperCase(); if (!/^[A-Z0-9][A-Z0-9._-]{3,79}$/.test(serial))
        return 'Scan or enter the unit serial number.'; if (ensureTripShopping(active).some(i => tripBarcodeMatches(tripExpectedBarcode(i) || i.code, serial)))
        return 'That is the product barcode. Scan the unit serial instead.'; if (Object.values(active.itemSerials).flat().includes(serial))
        return 'That serial is already recorded. Scan the next unit’s serial.'; return true; }; window.DemoScanner?.open({ validateScan, autoStartCamera: true, acceptedNotice: 'Barcode accepted', title: 'Record item serial', itemName: item.name, scanPrompt: `Scan serial number · ${unit + 1} of ${scanNeed(item)}`, description: 'Record the individual unit serial. This does not validate it with the manufacturer.', inputLabel: 'Enter unit serial number', sampleCodes: [], showBarcodeSheet: false, onScan: value => { if (consumed || state.active?.id !== id || state.active.stage !== 'shopping')
            return; const check = validateScan(value); consumed = true; if (check !== true) {
            trips();
            return toast(check);
        } const current = ensureTripShopping(state.active)[index], serial = String(value || '').trim().toUpperCase(); if (!current || tripLineSignature(current) !== signature || tripSerials(state.active, current).length !== unit || tripBarcodeQty(state.active, current) <= unit)
            return; if (!state.active.itemSerials[current.id])
            state.active.itemSerials[current.id] = []; state.active.itemSerials[current.id].push(serial); save(); focusAfterTripScan(state.active, current.id); trips(); focusShoppingHeading(); toast('Unit serial recorded.'); } }); }
    function tripStore(o) { const store = o?.storeSnapshot; if (store && store.storeId && store.address && store.city && store.state && store.postalCode)
        return store; if (o?.type === 'shopping' && !clubOffer(o)) {
        const picked = selectedWalmartStore();
        if (picked)
            return picked;
    } return null; }
    function shownStopName(order) { const store = tripStore(order); if (store)
        return (store.name || 'Store') + ' · Store #' + store.storeId; return String(order?.store || ''); }
    function storeDirectionsMarkup(o) { const store = tripStore(o); return `<div class="trip-store-card"><div class="eyebrow">${o.type === 'shopping' ? 'Selected shopping location' : 'Pickup location'}</div><h3>${esc(store?.name || shownStopName(o) || 'Choose a store')}</h3><p>${esc(store?.address || 'Choose a shopping location for this order.')}</p>${store ? `<p>Store #${esc(store.storeId)}</p><a class="secondary outline full" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(store.address)}" target="_blank" rel="noopener noreferrer">${icon('route')}Open directions</a>` : o.type === 'shopping' ? '<button class="secondary full" style="margin-top:16px" data-action="trip-location">Choose shopping location</button>' : ''}</div>`; }
    function tripLocationPicker() { const o = state.active, s = clubOffer(o) ? selectedPickupStore() : selectedWalmartStore(); if (o?.type !== 'shopping' || !['accepted', 'driving'].includes(o.stage))
        return; modal('Choose your shopping location', `<p class="label">This store will be saved with this trip. Your previous order summaries stay unchanged.</p><div class="trip-store-card"><h3>${esc(s?.name || 'Choose a store')}</h3><p>${esc(s?.address || 'No location selected')}</p><button class="text-button" data-action="select-pickup-store">Change location</button></div><button class="primary full" data-action="use-trip-location" ${!s ? 'disabled' : ''}>Use ${clubStore(s) ? 'Club' : 'Store'} #${esc(s?.storeId || '—')}</button>`); }
    function tripShoppingRows(o) { return `<div class="trip-shopping-list">${ensureTripShopping(o).map((item, index) => { const found = tripItemQty(o, item), done = found >= scanNeed(item); return `<article class="trip-item-row"><span class="trip-item-number ${done ? 'done' : ''}">${done ? icon('check') : index + 1}</span><div class="trip-item-photo">${itemImage(item.image) ? `<img src="${esc(itemImage(item.image))}" alt="${esc(item.name)}">` : icon('bag')}</div><div class="trip-item-copy"><strong>${esc(item.name)}</strong><p>${esc(item.size || 'Quantity ' + item.qty)}</p><small>${esc(item.code || 'Barcode not recorded')}</small>${(o.extraItems || []).some(i => i.id === item.id) ? `<small>${tripLinePriceIssue(o, item) ? esc(tripLinePriceIssue(o, item)) : !tripExpectedBarcode(item) ? 'Product barcode needed before scanning.' : 'Added to this order'}</small><button class="text-button" style="min-height:40px;font-size:12px;padding:4px 8px 4px 0" data-recheck-trip-item="${esc(item.id)}">Recheck item</button><button class="text-button" style="min-height:40px;font-size:12px;padding:4px 0" data-item-remove="${esc(item.id)}" data-item-scope="trip">Remove</button>` : ''}${item.requiresSerial === true ? `<small>${tripSerials(o, item).length} unit serials recorded</small>` : ''}</div><div class="trip-item-state"><strong>${money(item.price)}</strong><small>${found}/${scanNeed(item)} recorded</small>${done ? '<small style="color:#177245">Complete</small>' : `<button data-shop="${index}" aria-label="Scan ${esc(item.name)}" ${!tripExpectedBarcode(item) ? 'disabled' : ''}>${item.requiresSerial === true && tripSerials(o, item).length < tripBarcodeQty(o, item) ? 'SERIAL' : 'SCAN'}</button>`}</div></article>`; }).join('')}</div>`; }
    function focusAfterTripScan(o, id) { const item = ensureTripShopping(o).find(line => line.id === id); if (item && tripItemQty(o, item) < scanNeed(item))
        tripFocus = { tripId: o.id, itemId: id, view: 'focus' };
    else
        focusNextTripItem(o); }
    function focusNextTripItem(o) { const next = ensureTripShopping(o).find(item => tripItemQty(o, item) < scanNeed(item)); tripFocus = { tripId: o.id, itemId: next?.id || null, view: 'focus' }; }
    function focusedTripItem(o) { const lines = ensureTripShopping(o); if (tripFocus.tripId !== o.id)
        focusNextTripItem(o); const item = lines.find(item => item.id === tripFocus.itemId); if (item)
        return item; const next = lines.find(item => tripItemQty(o, item) < scanNeed(item)); tripFocus.itemId = next?.id || null; return next || null; }
    function focusShoppingHeading() { const heading = $('#focused-product-name'); heading?.focus?.({ preventScroll: true }); }
    function chooseTripItem(id) { const o = state.active; if (o?.stage !== 'shopping' || !ensureTripShopping(o).some(item => item.id === id))
        return; tripFocus = { tripId: o.id, itemId: id, view: 'focus' }; trips(); focusShoppingHeading(); }
    function scanFocusedTripItem() { const o = state.active; if (o?.stage !== 'shopping')
        return; const item = focusedTripItem(o); if (!item)
        return scanNextTripItem(); if (tripItemQty(o, item) >= scanNeed(item)) {
        focusNextTripItem(o);
        trips();
        return focusShoppingHeading();
    } const index = ensureTripShopping(o).findIndex(line => line.id === item.id); scanCode('item', index); }
    function tripItemLocation(item) { const values = [['Aisle', item.aisle], ['Section', item.section], ['Modular', item.modular]].filter(([, value]) => (typeof value === 'string' && value.trim()) || (typeof value === 'number' && Number.isFinite(value))); return values.length ? `<div class="focused-aisle">${values.map(([label, value]) => `<span>${label} <strong>${esc(String(value).slice(0, 40))}</strong></span>`).join('')}</div>` : ''; }
    function sparkPlace(item) { const aisle = item?.aisle ? String(item.aisle).slice(0, 40) : '—', section = item?.section ? String(item.section).slice(0, 40) : '—', modular = item?.modular ? String(item.modular).slice(0, 40) : '—'; return `<p class="spark-place">Aisle <strong>${esc(aisle)}</strong><span>|</span>Section <strong>${esc(section)}</strong><span>|</span>Modular <strong>${esc(modular)}</strong></p>`; }
    function focusedItemMarkup(o, item) { const found = tripItemQty(o, item), expected = tripExpectedBarcode(item), external = (o.extraItems || []).some(line => line.id === item.id), issue = tripLinePriceIssue(o, item), serial = item.requiresSerial === true && tripSerials(o, item).length < tripBarcodeQty(o, item); return `${sparkPlace(item)}<article class="focused-product" data-focused-item="${esc(item.id)}"><div class="focused-product-image">${itemImage(item.image) ? `<img src="${esc(itemImage(item.image))}" alt="${esc(item.name)}" referrerpolicy="no-referrer">` : `<div class="focused-image-missing">${icon('bag')}<span>Product image unavailable</span></div>`}</div><div class="focused-qty"><strong>${item.qty} qty</strong><span>${found}/${scanNeed(item)} recorded</span></div><h2 id="focused-product-name" tabindex="-1">${esc(item.name)}</h2>${item.size ? `<p class="focused-product-size">${esc(item.size)}</p>` : ''}<div class="focused-product-codes"><span>Price <strong>${money(item.price)}</strong></span><span>${/^\d{12}$/.test(expected) ? 'UPC' : /^\d+$/.test(expected) ? 'Barcode' : 'Order code'} <strong>${esc(expected || 'Not recorded')}</strong></span></div>${serial ? '<p class="focused-inline-state">Barcode matched. Record this unit’s serial number.</p>' : found >= scanNeed(item) ? '<p class="focused-inline-state complete">All requested units recorded.</p>' : ''}${issue && external ? `<div class="focused-price-issue"><span>${esc(issue)}</span><button data-recheck-trip-item="${esc(item.id)}">Recheck price</button></div>` : ''}${window.IpadOrders?.isReferenceLine(item) ? productSource(item) : ''}${!expected ? '<p class="focused-inline-state">No product barcode is saved. Recheck the item before scanning.</p>' : ''}</article>`; }
    function focusedShoppingPage(o) {
        const progress = tripShoppingProgress(o), item = focusedTripItem(o), listing = tripFocus.view === 'list', done = !item && tripUnitsReady(o), ready = tripShoppingReady(o);
        const primary = done ? (ready ? 'Finish shopping' : 'Recheck item prices') : 'Scan next item';
        const action = done ? (ready ? 'checkout' : 'scan-next-trip-item') : 'scan-focused-trip-item';
        const rows = ensureTripShopping(o).map((line, index) => {
            const qty = tripItemQty(o, line), complete = qty >= scanNeed(line);
            const place = [['Aisle', line.aisle], ['Section', line.section], ['Modular', line.modular]].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '');
            return `<article class="ref-shop-row"><span class="ref-shop-index ${complete ? 'done' : ''}">${complete ? icon('check') : index + 1}</span><span class="ref-shop-photo">${itemImage(line.image) ? `<img src="${esc(itemImage(line.image))}" alt="" referrerpolicy="no-referrer">` : icon('bag')}</span><span class="ref-shop-copy"><strong>${esc(line.name)}</strong>${line.size ? `<small>${esc(line.size)}</small>` : ''}${place.map(([label, value]) => `<small class="ref-aisle">${label} <strong>${esc(String(value).slice(0, 40))}</strong></small>`).join('')}${complete && item && line.id === item.id ? '<small>All requested units recorded</small>' : ''}</span><span class="ref-shop-side"><strong>${money(line.price)}</strong><small>${qty}/${scanNeed(line)}</small>${complete ? '' : `<button data-shop="${index}">SCAN</button>`}<button type="button" data-item-remove="${esc(line.id)}" data-item-scope="trip">Remove</button></span></article>`;
        }).join('');
        const store = tripStore(o), place = store ? store.city + ', ' + store.state + ' ' + store.postalCode : (o.zone || '');
        const customer = exitCustomerLabel(Array.isArray(o.customers) ? o.customers[0] : '');
        const notes = clubOffer(o) ? `<div class="ref-shop-notes"><p>Use the club boxes for this order.</p><p>Exchange pickup tickets for locked items.</p><p>Scan each item twice. Aisle and section help locate the item.</p><p>After shopping, show the Exit Pass at the door.</p></div>` : `<div class="ref-shop-notes"><p>Bag electronics separately.</p><p>Scan each item twice. Scan the barcode, then the serial number when asked.</p><p>Do not substitute high-value items.</p></div>`;
        const body = listing ? tripFocusList(o) : `<div class="ref-shop-list">${rows}</div>${notes}`;
        return `<section class="focus-shopping-screen ref-shop"><header class="focus-shopping-header"><button data-nav="home" aria-label="Back to offers">${icon('chevron', 'back-icon')}</button><h1>Shopping</h1><span></span></header><div class="ref-order"><p class="ref-order-code">IN PROGRESS · ${esc(o.id)}</p><p class="ref-order-who">#${esc(o.ticket || o.id)} · ${esc(customer)}</p><p class="ref-order-meta">${progress.found} of ${progress.total} scanned · ${money(tripShownTotal(o))} Prepaid · ${esc(place)}</p></div><main class="focus-shopping-content" data-driver-sheet data-sheet-expanded="true"><button type="button" data-sheet-handle hidden aria-label="Expand or collapse item details"></button><div data-sheet-body>${body}</div></main><footer class="focus-shopping-footer ref-shop-footer"><div class="ref-pay"><span>Your pay</span><strong>${money(total(o))}</strong></div>${done ? '<p class="ref-done">You’re done shopping</p>' : ''}<button class="ref-add" type="button" data-action="add-trip-item">Add item</button><button class="focus-scan-button" data-action="${action}" ${done && !ready ? 'disabled' : ''}>${primary}</button><button class="secondary full" type="button" data-action="complete-trip">Complete trip</button><button class="ref-cancel" type="button" data-action="cancel">Cancel order</button></footer></section>`;
    }
    function tripFocusList(o) { return `<div class="focused-item-list" aria-label="Shopping item list">${ensureTripShopping(o).map(item => { const qty = tripItemQty(o, item), done = qty >= scanNeed(item); return `<button class="focused-list-row" data-focus-trip-item="${esc(item.id)}"><span class="focused-list-status ${done ? 'done' : ''}">${done ? icon('check') : qty + '/' + scanNeed(item)}</span><span class="focused-list-image">${itemImage(item.image) ? `<img src="${esc(itemImage(item.image))}" alt="" referrerpolicy="no-referrer">` : icon('bag')}</span><span class="copy"><strong>${esc(item.name)}</strong><small>${done ? 'Complete' : scanNeed(item) - qty + ' left'}${tripLinePriceIssue(o, item) ? ' · Price needs review' : ''}</small></span><span>${money(item.price)}</span></button>`; }).join('')}</div>`; }
    function tripShoppingOptions() { const o = state.active; if (o?.stage !== 'shopping')
        return; const item = focusedTripItem(o), extra = item && (o.extraItems || []).some(line => line.id === item.id); modal('Shopping options', `<div class="shopping-options-list"><button class="secondary full" data-action="browse-trip">${clubOffer(o) ? 'Find products' : 'Find Walmart products'}</button><button class="secondary full" data-action="add-trip-item">Add item to this order</button><button class="primary full" data-action="scan-trip-item">${icon('scan')}Scan &amp; add</button>${extra ? `<button class="secondary full" data-recheck-trip-item="${esc(item.id)}">Recheck this item</button><button class="text-button" data-item-remove="${esc(item.id)}" data-item-scope="trip">Remove this item</button>` : ''}<button class="secondary full" data-action="trip-item-list">View item list</button><button class="flow-cancel" data-action="cancel">Cancel trip</button></div>`); }
    function tripFlowPage(o) { if (o.stage === 'shopping')
        return focusedShoppingPage(o); if (o.stage === 'checkout') {
        const receipt = state.shoppingHistory.find(r => r.tripId === o.id) || (state.retailReceipt?.tripId === o.id ? state.retailReceipt : null);
        if (receipt)
            return receiptPane === 'pass' || clubReceipt(receipt) ? exitPassMarkup(receipt) : selfCheckoutMarkup(receipt);
    } const shopping = o.stage === 'shopping', complete = o.stage === 'checkout', label = shopping ? 'Shopping' : complete ? 'Order summary' : 'Head to store', p = shopping ? tripShoppingProgress(o) : null; return `<section class="flow-screen"><header class="flow-head"><button data-nav="home" aria-label="Back to offers">${icon('chevron', 'back-icon')}</button><h1>${label}</h1><button data-action="trip-help" aria-label="Trip help">${icon('help')}</button></header>${shopping ? `<div class="shop-order-meta"><div class="eyebrow">In progress · ${esc(o.id)}</div><strong>${esc(o.store)}</strong><p>${p.found} of ${p.total} units recorded · ${esc(tripStore(o)?.city || o.zone)}</p></div>${tripShoppingRows(o)}<div class="trip-shopping-notes">Match each requested barcode before moving on.<br>Record every unit in the listed quantity.<br><div class="actions"><button class="secondary" data-action="add-trip-item">Add item to this order</button><button class="primary" data-action="scan-trip-item">${icon('scan')}Scan &amp; add</button></div></div>` : complete ? `<div class="flow-body"><h2>${esc(receiptPaymentPresentation({ kind: 'trip-summary', paymentStatus: o.paymentStatus }).label)}</h2><p>Review the item details and shopping location.</p>${storeDirectionsMarkup(o)}<button class="secondary full" data-action="retail-receipt">View order summary</button></div>` : `<div class="ref-route-map" aria-hidden="true"><span>${esc(String(o.miles))} mi remaining</span></div><div class="flow-body"><h2>${clubOffer(o) ? "Head to Sam's Club." : 'Head to your selected store.'}</h2><p>Open directions in your maps app, then confirm when you arrive.</p><div class="store-journey-art" aria-hidden="true">${icon('pin')}</div>${storeDirectionsMarkup(o)}<p class="trip-location-note">The address is saved with this trip. Location and travel progress are not tracked.</p></div>`}<footer class="flow-footer"><div class="flow-pay"><span>Estimated trip pay</span><strong>${money(total(o))}</strong></div><button class="primary full" data-action="${shopping ? (tripShoppingReady(o) ? 'checkout' : 'scan-next-trip-item') : complete ? 'start-delivery' : 'arrive-store'}">${shopping ? (tripShoppingReady(o) ? 'Review order summary' : tripUnitsReady(o) ? 'Recheck item prices' : 'Scan next item') : complete ? 'Continue delivery' : 'I’ve arrived'}</button><button class="secondary full" type="button" data-action="complete-trip">Complete trip</button><button class="flow-cancel" data-action="cancel">Cancel trip</button></footer></section>`; }
    function tripShownTotal(o) { const tax = tripTaxSnapshot(o); return Number.isSafeInteger(tax.totalCents) ? tax.totalCents : linesSubtotal(ensureTripShopping(o)); }
    function tripTaxSnapshot(o) { const lines = ensureTripShopping(o).map(i => ({ id: i.id, name: i.name, code: tripExpectedBarcode(i) || i.code, unitPriceCents: i.price, qty: i.qty, price: i.price, taxTreatment: i.taxTreatment || 'auto' })); const snapshot = window.OrderTax?.calculate?.(lines, { basis: 'store', storeRatePercent: 7 }, tripStore(o)); const flat = flatOrderTax(lines); if (snapshot?.ready)
        return snapshot; if (snapshot && flat)
        return { ...JSON.parse(JSON.stringify(snapshot)), ready: true, status: 'estimated', ratePercent: 7, subtotalCents: flat.subtotalCents, taxCents: flat.taxCents, totalCents: flat.totalCents }; if (flat)
        return { ready: true, status: 'estimated', ratePercent: 7, subtotalCents: flat.subtotalCents, taxCents: flat.taxCents, totalCents: flat.totalCents }; return { ready: false, subtotalCents: linesSubtotal(ensureTripShopping(o)), taxCents: null, totalCents: null }; }
    function reviewTripOrder() { const o = state.active; if (o?.stage !== 'shopping' || !tripShoppingReady(o))
        return toast('Scan every requested unit and recheck pending item prices before reviewing.'); const tax = tripTaxSnapshot(o), shown = orderTotalPresentation(tax, tax.subtotalCents); modal('Order summary', `${storeDirectionsMarkup(o)}${receiptLineMarkup(ensureTripShopping(o))}<label class="field">Customer name<input id="checkout-customer" maxlength="80" autocomplete="name" placeholder="First and last name" value="${esc(offeredCustomerName(o))}"></label><div class="item-line"><span>Item subtotal</span><strong>${money(tax.subtotalCents)}</strong></div><div class="item-line"><span>Estimated sales tax</span><strong>${esc(shown.taxText)}</strong></div><div class="item-line"><strong>${esc(shown.totalLabel)}</strong><strong>${shown.totalText}</strong></div><p class="summary-fee-note">${shown.totalLabel === 'Item total' ? 'This total is the item subtotal. Sales tax is not included because this store has no verified rate.' : 'Shipping or delivery fees are not quoted.'} ${esc(receiptPaymentPresentation({ kind: 'trip-summary' }).label)}.</p><button class="primary full" style="margin-top:20px" data-action="save-trip-summary">Save &amp; view summary</button>`); }
    function saveTripSummary() { const o = state.active; if (o?.stage !== 'shopping' || !tripShoppingReady(o))
        return; const lines = ensureTripShopping(o), taxNow = tripTaxSnapshot(o), prior = state.shoppingHistory.find(r => r.tripId === o.id); if (prior && receiptMatchesShopping(prior, lines, taxNow.totalCents)) {
        state.retailReceipt = prior;
        o.stage = 'checkout';
        o.receiptId = prior.orderId;
        receiptPane = clubOffer(o) ? 'pass' : 'checkout';
        save();
        close();
        return go('receipt');
    } const typedCustomer = cleanCustomerName($('#checkout-customer')?.value), tax = JSON.parse(JSON.stringify(taxNow)), store = tripStore(o), receipt = { orderId: 'DK-T-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) + '-' + Math.random().toString(36).slice(2, 12)).toUpperCase(), tripId: o.id, kind: 'trip-summary', driverName: window.DriverAccount?.getProfile?.().name || '', store: o.store, storeSnapshot: store ? JSON.parse(JSON.stringify(store)) : null, storeRole: 'selected-shopping-location', mode: 'Shopping trip', status: 'saved', paymentStatus: 'not-processed', customerName: typedCustomer || (Array.isArray(o.customers) ? String(o.customers[0] || '').slice(0, 120) : ''), capturedScans: JSON.parse(JSON.stringify(o.capturedScans || [])), lines: lines.map(i => JSON.parse(JSON.stringify({ ...i, serials: tripSerials(o, i) }))), subtotal: tax.subtotalCents, tax: tax.taxCents, total: tax.totalCents, taxSnapshot: tax, fulfillmentFees: null, totalBasis: 'items-and-estimated-tax-excludes-unquoted-fulfillment', createdAt: new Date().toISOString() }; if (prior)
        state.shoppingHistory = state.shoppingHistory.filter(r => r.tripId !== o.id); state.shoppingHistory.unshift(receipt); state.retailReceipt = receipt; o.stage = 'checkout'; o.receiptId = receipt.orderId; receiptPane = clubOffer(o) ? 'pass' : 'checkout'; save(); shareOrders(receipt); close(); go('receipt'); }
    function orderedLines() { return [{ id: 'ordered-1', code: 'CG-ITEM-1001', name: 'Fresh produce', qty: 2, price: 249 }, { id: 'ordered-2', code: 'CG-ITEM-1002', name: 'Pantry essentials', qty: 2, price: 399 }, { id: 'ordered-3', code: 'CG-ITEM-1003', name: 'Household items', qty: 2, price: 449 }]; }
    function clubText(value) { return /sam'?s\s*club/i.test(String(value || '')); }
    function clubStore(store) { if (!store || typeof store !== 'object')
        return false; return clubText(store.name) || clubText(store.retailer) || clubText(store.address) || (String(store.storeId || store.id || '') === '8255' && /melbourne/i.test(String(store.city || '') + String(store.address || ''))); }
    function clubOffer(o) { return o?.retailer === "Sam's Club" || clubStore(o?.storeSnapshot) || clubText(o?.sparkPlace) || clubText(o?.store); }
    function clubReceipt(receipt) { return clubStore(receipt?.storeSnapshot) || clubText(receipt?.store); }
    function offerPlace(o) { if (clubOffer(o)) {
        const store = o.storeSnapshot;
        if (store?.storeId)
            return (store.name || "Sam's Club") + ' #' + store.storeId + (store.city ? ' · ' + store.city : '');
        return o.sparkPlace || o.store || "Sam's Club";
    } const pinned = o?.storeSnapshot; if (pinned?.storeId && pinned.address)
        return (pinned.name || 'Store') + ' #' + pinned.storeId + (pinned.city ? ' · ' + pinned.city : '');
    const named = o?.sparkPlace || o?.store || ''; if (o?.type !== 'shopping' && named)
        return named; const store = selectedWalmartStore(); if (!store)
        return named; return (store.name || 'Store') + ' #' + store.storeId + (store.city ? ' · ' + store.city : ''); }
    function replaceClubStop(order) { if (!order)
        return false; const hit = clubStore(order.storeSnapshot) || clubText(order.store) || clubText(order.zone) || clubText(order.sparkPlace) || clubText(order.tag) || clubText(order.originalStore); if (!hit)
        return false; const picked = selectedPickupStore(); if (picked && !clubStore(picked)) {
        order.storeSnapshot = JSON.parse(JSON.stringify(picked));
        order.store = picked.name + ' · Store #' + picked.storeId;
        order.zone = picked.city || '';
    } else {
        order.storeSnapshot = null;
        if (clubText(order.store))
            order.store = '';
        if (clubText(order.zone))
            order.zone = '';
    } if (clubText(order.originalStore))
        order.originalStore = order.store || ''; if (clubText(order.sparkPlace))
        delete order.sparkPlace; if (clubText(order.tag))
        order.tag = 'Shopping'; return true; }
    function offerPickup(o) { const pinned = o?.storeSnapshot; if (pinned && pinned.storeId && pinned.address)
        return pinned; return o?.type === 'shopping' ? (clubOffer(o) ? selectedPickupStore() : selectedWalmartStore()) : null; }
    function itemImage(value) { const remote = safeLink(value); if (remote)
        return remote; const path = String(value || ''); return /^\/products\/[a-z0-9.-]+\.(?:jpe?g|png|webp)$/i.test(path) ? path : ''; }
    function safeLink(value) { try {
        const u = new URL(String(value));
        return u.protocol === 'https:' ? u.href : '';
    }
    catch {
        return '';
    } }
    function productSource(item) { if (window.IpadOrders?.isReferenceLine(item))
        return '<span class="ipad-price-source">Reference order price · not a live Walmart quote</span>'; const source = String(item.source || 'Walmart website'), url = safeLink(item.sourceUrl), offer = normalizedRetailerOffer(item.retailerOffer); if (!item.external)
        return ''; const availability = offer ? catalogAvailabilityText(offer) : ''; return `<div class="product-source">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(source)}</a>` : esc(source)}${offer ? `<br><a href="${esc(offer.url)}" target="_blank" rel="noopener noreferrer">${offer.priceKind === 'pending-online' ? 'Saved Walmart item' : offer.priceKind === 'observed-online' ? 'Saved reference price' : offer.priceKind === 'live-localpickup' ? 'Walmart local quote · Store #' + esc(offer.storeId) : 'Walmart website quote'} · ${money(offer.priceCents)}</a>${offer.fetchedAt ? ' · Fetched ' + esc(offerFetchedLabel(offer.fetchedAt)) : offer.checkedOn ? ' · Checked ' + esc(offer.checkedOn) : ''}<br>Seller: ${esc(offer.seller || 'Not yet confirmed')}${offer.condition ? ' · Condition: ' + esc(offer.condition) : ''}${availability ? '<br>' + esc(availability) : ''}` : ''}</div>`; }
    function normalizedRetailerOffer(value) { if (!value || typeof value !== 'object' || !['pending-online', 'observed-online', 'live-online', 'live-localpickup'].includes(value.priceKind))
        return null; const kind = value.priceKind, pending = kind === 'pending-online', hasPrice = Number.isSafeInteger(value.priceCents) && value.priceCents >= 0 && value.priceCents <= 100000000 && value.currency === 'USD'; if (pending && value.priceCents !== null)
        return null; if (!hasPrice && !(value.priceCents === null && ['pending-online', 'live-online'].includes(kind)))
        return null; const itemId = String(value.itemId || '').trim(); let url; try {
        const u = new URL(String(value.url));
        const match = u.pathname.match(/^\/ip\/(?:[^/]+\/)?(\d+)\/?$/);
        if (u.protocol !== 'https:' || u.username || u.password || u.port || !['walmart.com', 'www.walmart.com'].includes(u.hostname.toLowerCase()) || String(value.retailer || '').toLowerCase() !== 'walmart' || !/^\d{1,20}$/.test(itemId) || !match || match[1] !== itemId)
            return null;
        url = u.href;
    }
    catch {
        return null;
    } let fetchedAt = '', checkedOn = ''; const live = ['live-online', 'live-localpickup'].includes(kind); if (live) {
        const raw = String(value.fetchedAt || '');
        if (value.live !== true || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw) || !Number.isFinite(Date.parse(raw)))
            return null;
        try {
            if (new Date(raw.slice(0, 10) + 'T00:00:00.000Z').toISOString().slice(0, 10) !== raw.slice(0, 10))
                return null;
            fetchedAt = new Date(raw).toISOString();
        }
        catch {
            return null;
        }
    } const date = String(value.checkedOn || fetchedAt.slice(0, 10) || ''); try {
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date + 'T00:00:00.000Z').toISOString().slice(0, 10) === date)
            checkedOn = date;
    }
    catch { } if (kind === 'observed-online' && !checkedOn)
        return null; const bool = x => typeof x === 'boolean' ? x : null, seller = typeof value.seller === 'object' ? value.seller?.name : value.seller; return { retailer: 'Walmart', itemId, url, priceCents: hasPrice ? value.priceCents : null, currency: 'USD', priceKind: kind, pricePending: !hasPrice, checkedOn, fetchedAt, locationNote: String(value.locationNote || '').slice(0, 200), live, seller: seller ? String(seller).slice(0, 200) : null, condition: value.condition ? String(value.condition).slice(0, 100) : null, storeId: kind === 'live-localpickup' && /^\d{1,6}$/.test(String(value.storeId || '')) ? String(value.storeId) : null, eligible: value.eligible === true, storeVerified: bool(value.storeVerified), walmartSeller: bool(value.walmartSeller), pickup: bool(value.pickup), inStock: bool(value.inStock), isMarketplace: bool(value.isMarketplace), fulfillment: fulfillmentSnapshot(value.fulfillment), availability: availabilitySnapshot(value.availability) }; }
    function selectedPickupStore() { const s = window.StoreSelection?.get?.(); if (!s || !/^\d{1,6}$/.test(String(s.storeId || '').replace(/^sams-/, '') || String(s.id || '').replace(/^sams-/, '')))
        return null; const storeId = String(s.storeId || s.id || '').replace(/^sams-/, ''), club = clubStore(s) || String(s.id || '').startsWith('sams-'); const out = { storeId, retailer: club ? "Sam's Club" : 'Walmart', name: String(s.name || '').trim().slice(0, 200), address: String(s.address || '').trim().slice(0, 300), city: String(s.city || '').trim().slice(0, 100), state: String(s.state || '').trim().slice(0, 30), postalCode: String(s.postalCode || '').trim().slice(0, 20) }; try {
        const timeZone = String(s.timeZone || s.timezone || '');
        if (timeZone) {
            new Intl.DateTimeFormat('en-US', { timeZone }).format();
            out.timeZone = timeZone;
        }
    }
    catch { } return out.name && out.address && out.city && out.state && out.postalCode ? out : null; }
    function selectedWalmartStore() { const current = selectedPickupStore(); if (current && !clubStore(current))
        return current; const s = window.StoreSelection?.getWalmart?.(); if (!s || !/^\d{1,6}$/.test(String(s.storeId || s.id || '')))
        return null; const out = { storeId: String(s.storeId || s.id), retailer: 'Walmart', name: String(s.name || '').trim().slice(0, 200), address: String(s.address || '').trim().slice(0, 300), city: String(s.city || '').trim().slice(0, 100), state: String(s.state || '').trim().slice(0, 30), postalCode: String(s.postalCode || '').trim().slice(0, 20) }; return out.name && out.address && out.city && out.state && out.postalCode ? out : null; }
    function validPrice(value) { return Number.isSafeInteger(value) && value >= 0 && value <= 100000000; }
    function linePrice(item) { return validPrice(item.price) ? item.price : null; }
    function lineAmount(item) { const price = linePrice(item); return price === null ? null : price * item.qty; }
    function pendingItemCount(items) { return items.filter(i => linePrice(i) === null).reduce((n, i) => n + i.qty, 0); }
    function fulfillmentSnapshot(value) { const bool = x => typeof x === 'boolean' ? x : null; return { pickup: bool(value?.pickup), deliveryFromStore: bool(value?.deliveryFromStore), shipping: bool(value?.shipping), message: value?.message ? String(value.message).slice(0, 300) : null }; }
    function availabilitySnapshot(value) { return { inStock: typeof value?.inStock === 'boolean' ? value.inStock : null, preorder: typeof value?.preorder === 'boolean' ? value.preorder : null, description: value?.description ? String(value.description).slice(0, 300) : null }; }
    function walmartItemIdentity(item) { const offer = normalizedRetailerOffer(item?.retailerOffer), id = String(item?.walmartItemId || offer?.itemId || ''); return /^\d+$/.test(id) ? id : ''; }
    function sameCatalogItem(a, b) { const ai = walmartItemIdentity(a), bi = walmartItemIdentity(b); return ai && bi ? ai === bi : !!a.code && a.code === b.code; }
    function catalogAvailabilityText(offer) { const parts = []; if (offer.availability?.preorder === true)
        parts.push('Preorder'); if (offer.availability?.inStock === false || offer.inStock === false)
        parts.push('Reported out of stock');
    else if (offer.availability?.inStock === true || offer.inStock === true)
        parts.push('Reported in stock'); if (offer.fulfillment?.shipping === true)
        parts.push('Shipping listed'); if (offer.fulfillment?.pickup === true)
        parts.push('Pickup listed'); if (offer.fulfillment?.deliveryFromStore === true)
        parts.push('Store delivery listed'); return parts.join(' · '); }
    function catalogIdentity(product) { return { sourceType: String(product.sourceType || '').slice(0, 80), fulfillment: fulfillmentSnapshot(product.fulfillment || product.retailerOffer?.fulfillment), availability: availabilitySnapshot(product.availability || product.retailerOffer?.availability), scope: product.scope || ((product.retailerOffer?.priceKind === 'live-localpickup') ? 'store' : 'online'), identificationOnly: product.identificationOnly === true, referenceOnly: product.referenceOnly === true, requiresItemVerification: product.requiresItemVerification === true, pricePending: product.price === null || product.pricePending === true, walmartItemId: String(product.walmartItemId || product.retailerOffer?.itemId || '').slice(0, 100), walmartUrl: safeLink(product.walmartUrl || product.retailerOffer?.url), model: String(product.model || '').slice(0, 150), barcodeMatch: String(product.barcodeMatch || '').slice(0, 80), requestedBarcode: product.requestedBarcode ? String(product.requestedBarcode).slice(0, 100) : null, identityCheckedOn: String(product.identityCheckedOn || '').slice(0, 20), identitySources: Array.isArray(product.identitySources) ? product.identitySources.slice(0, 4).map(x => ({ label: String(x.label || 'Source').slice(0, 100), url: safeLink(x.url) })).filter(x => x.url) : [] }; }
    function catalogAddable(product) { return !!window.CatalogData?.addable?.(product); }
    function catalogRecheckCode(product) { const offer = normalizedRetailerOffer(product.retailerOffer), url = safeLink(product.walmartUrl || offer?.url); if (url)
        return url; const id = String(product.walmartItemId || offer?.itemId || ''); return /^\d+$/.test(id) ? 'Walmart:' + id : String(product.code || ''); }
    function quoteLineIssue(item) { if (window.IpadOrders?.isReferenceLine(item))
        return ''; const price = linePrice(item); if (price === null)
        return 'Price pending. Recheck the Walmart listing to confirm its current price.'; const offer = normalizedRetailerOffer(item.retailerOffer); if (!offer || offer.priceCents !== price)
        return 'Price needs confirmation. Recheck the Walmart listing.'; const issue = pickupIssue(offer); if (issue)
        return issue; const product = { ...item, price, pricePending: false, retailerOffer: offer }; if (!window.CatalogData?.eligible?.(product, selectedWalmartStore()?.storeId))
        return 'A fresh confirmed price is needed before checkout.'; return ''; }
    function pickupIssue(value) { const o = normalizedRetailerOffer(value); if (!o || o.priceCents === null || !['live-online', 'live-localpickup'].includes(o.priceKind))
        return 'Price pending. Recheck the Walmart listing.'; if (o.priceKind === 'live-localpickup') {
        const store = selectedWalmartStore();
        if (!store || o.storeId !== store.storeId)
            return 'This local price belongs to another store. Recheck the website listing.';
        if (o.eligible !== true || o.storeVerified !== true || o.walmartSeller !== true || o.pickup !== true || o.inStock !== true || o.isMarketplace === true)
            return 'The saved local quote needs a fresh check.';
    } const age = Date.now() - Date.parse(o.fetchedAt); if (!Number.isFinite(age) || age < -60000 || age > 300000)
        return 'Price check expired. Recheck the Walmart listing before checkout.'; return ''; }
    function pickupItemsReady(items) { return items.length > 0 && items.every(i => !quoteLineIssue(i)); }
    function pickupStoreToolbar() { const s = selectedWalmartStore(); return '<section class="pickup-store-toolbar"><div><strong>Walmart website catalog</strong><p>' + (s ? 'Selected shopping location · Store #' + esc(s.storeId) + '<br>' + esc(s.address) : 'Choose a Walmart location for your order record. Sam’s Club locations stay available in location search.') + '</p><small>Website items can be added even when price or availability is pending. </small></div><button class="secondary" data-action="select-pickup-store">Change location</button></section>'; }
    function pickupStatus(value, price) { const issue = price === null ? 'Price pending. Recheck the listing before checkout.' : pickupIssue(value), offer = normalizedRetailerOffer(value); return '<div class="pickup-status ' + (issue ? 'needs-check' : 'verified') + '">' + (issue ? esc(issue) : offer?.priceKind === 'live-localpickup' ? 'Fresh local price · Store #' + esc(offer.storeId) : 'Fresh Walmart website price · online listing') + '</div>'; }
    function receiptLocation(receipt) { const s = receipt?.storeSnapshot; return s && s.storeId && s.address && s.city && s.state && s.postalCode ? s.city + ', ' + s.state : 'Location unverified'; }
    function receiptStoreMarkup(s, role = 'fulfillment') { if (!s || !s.storeId || !s.address || !s.city || !s.state || !s.postalCode)
        return '<div class="receipt-store missing-store">Store details unverified.</div>'; return '<div class="receipt-store"><strong>' + (role === 'selected-shopping-location' ? 'Selected shopping location' : 'Walmart fulfillment') + ' · Store #' + esc(s.storeId) + '</strong><p>' + esc(s.name) + '</p><p>' + esc(s.address) + '</p>' + (role === 'selected-shopping-location' ? '<p>Location recorded for this order; fulfillment is not arranged.</p>' : '') + '</div>'; }
    function ensureStoreSelection() {
        if (window.StoreSelection?.open && window.StoreSelection.version !== 'stub')
            return Promise.resolve(window.StoreSelection);
        if (ensureStoreSelection.pending)
            return ensureStoreSelection.pending;
        ensureStoreSelection.pending = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/assets/stores.js?v=5';
            script.onload = () => window.StoreSelection?.open ? resolve(window.StoreSelection) : reject(new Error('missing'));
            script.onerror = () => reject(new Error('missing'));
            document.head.append(script);
        }).finally(() => { ensureStoreSelection.pending = null; });
        return ensureStoreSelection.pending;
    }
    function choosePickupStore() {
        close();
        if (window.StoreSelection?.open)
            return window.StoreSelection.open();
        toast('Loading the store list…');
        ensureStoreSelection().then(api => api.open()).catch(() => toast('The store list could not be loaded. Check the connection and tap Change location again.'));
    }
    function offerFetchedLabel(value) { return new Date(value).toLocaleString('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }); }
    function productCodeLabel(value) { const code = String(value || ''), match = code.match(/^wmitem-(\d+)$/i); return match ? 'Walmart item: ' + match[1] : code ? 'Product code: ' + code : ''; }
    function sameRetailerOffer(a, b) { return JSON.stringify(normalizedRetailerOffer(a)) === JSON.stringify(normalizedRetailerOffer(b)); }
    function snapshotShoppingLine(item) { return JSON.parse(JSON.stringify({ ...item, retailerOffer: normalizedRetailerOffer(item.retailerOffer) })); }
    function normalizedProduct(product) { if (!product || typeof product !== 'object')
        return null; const price = product.price, qty = product.qty; if (!(price === null || validPrice(price)) || !Number.isInteger(qty) || qty < 1 || qty > 99)
        return null; const name = String(product.name || '').trim().slice(0, 200); if (!name)
        return null; const identity = catalogIdentity(product); return { requiresSerial: window.IpadOrders?.matches(product) === true, id: 'line-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), ...identity, code: String(product.code || ('wmitem-' + identity.walmartItemId)).trim().slice(0, 100), name, brand: String(product.brand || '').slice(0, 100), size: String(product.size || '').slice(0, 100), image: safeLink(product.image), source: String(product.source || 'Walmart website').slice(0, 100), sourceUrl: safeLink(product.sourceUrl), price, pricePending: price === null, taxTreatment: ['auto', 'taxable', 'exempt'].includes(product.taxTreatment) ? product.taxTreatment : 'auto', qty, external: true, retailerOffer: normalizedRetailerOffer(product.retailerOffer) }; }
    function shoppingLines(items, scope) { return `<div class="shopping-lines">${items.map(i => `<article class="shopping-line">${safeLink(i.image) ? `<img src="${esc(safeLink(i.image))}" alt="${esc(i.name)}" loading="lazy" referrerpolicy="no-referrer">` : `<div class="product-placeholder">${icon('bag')}</div>`}<div class="product-copy"><strong>${esc(i.name)}</strong><p>${[i.brand, i.size].filter(Boolean).map(esc).join(' · ')}</p><small>${esc(productCodeLabel(i.code))}</small>${productSource(i)}${window.IpadOrders?.isReferenceLine(i) ? '' : pickupStatus(i.retailerOffer, i.price)}${scope === 'basket' ? `<label class="item-tax-treatment">Tax treatment<select data-tax-treatment="${i.id}" aria-label="Tax treatment for ${esc(i.name)}">${[['auto', 'Auto'], ['taxable', 'Taxable'], ['exempt', 'Exempt']].map(([value, label]) => `<option value="${value}" ${(i.taxTreatment || 'auto') === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>` : ''}${quoteLineIssue(i) && scope === 'basket' ? `<button class="secondary recheck-item" data-recheck-item="${i.id}" data-item-scope="${scope}">Recheck Walmart price</button>` : ''}<div class="quantity-control"><button aria-label="Decrease quantity of ${esc(i.name)}" data-item-minus="${i.id}" data-item-scope="${scope}" ${i.qty <= 1 ? 'disabled' : ''}>−</button><span>${i.qty}</span><button aria-label="Increase quantity of ${esc(i.name)}" data-item-plus="${i.id}" data-item-scope="${scope}" ${i.qty >= 99 ? 'disabled' : ''}>+</button><button class="remove-item" data-item-remove="${i.id}" data-item-scope="${scope}">Remove</button></div></div><div class="product-price num"><strong>${money(lineAmount(i))}</strong>${i.price === null ? '' : `<small>${money(i.price)} each</small>`}</div></article>`).join('')}</div>`; }
    function openTripCatalog(code, replaceId, autoAddScan = false, findName) { const o = state.active; if (o?.type !== 'shopping' || o.stage !== 'shopping')
        return; ensureTripShopping(o); const tripId = o.id; let consumed = false; window.ProductCatalog.open({ ...(code !== undefined ? { code: String(code) } : {}), ...(findName ? { query: String(findName), productName: String(findName) } : {}), autoAddScan: autoAddScan === true && !replaceId, title: replaceId ? 'Recheck this order item' : 'Add item to this order', onBarcode: value => { if (consumed || state.active?.id !== tripId || state.active?.stage !== 'shopping')
            return false; if (!replaceId && !captureBarcode('trip', value))
            return false; code = String(value); autoAddScan = true; return true; }, onSelect: product => { const active = state.active; if (consumed || active?.id !== tripId || active.stage !== 'shopping')
            return; if (!catalogAddable(product))
            return toast('Choose an identified Walmart website item.'); const item = normalizedProduct(product); if (!item)
            return toast('Confirm a valid item and quantity.'); if (item.retailerOffer?.priceKind === 'live-localpickup' && item.retailerOffer.storeId !== tripStore(active)?.storeId)
            return toast('That local price belongs to another store. Recheck for this trip’s saved store.'); if (!Array.isArray(active.extraItems))
            active.extraItems = []; const lines = replaceId && active.orderLines.some(i => i.id === replaceId) ? active.orderLines : active.extraItems; let target; if (replaceId) {
            const index = lines.findIndex(i => i.id === replaceId);
            if (index < 0)
                return toast('This item is no longer in the order.');
            const previous = lines[index];
            if (!sameCatalogItem(previous, item))
                return toast('The result does not match this order item.');
            item.id = previous.id;
            item.qty = previous.qty;
            item.taxTreatment = previous.taxTreatment || 'auto';
            if (previous.requiresSerial === true)
                item.requiresSerial = true;
            if (tripExpectedBarcode(previous) !== tripExpectedBarcode(item)) {
                active.verifiedItemQty[item.id] = 0;
                delete active.itemSerials[item.id];
            }
            lines[index] = item;
            target = item;
        }
        else {
            const match = lines.find(i => sameCatalogItem(i, item) && i.price === item.price && sameRetailerOffer(i.retailerOffer, item.retailerOffer));
            if (match) {
                if (match.qty + item.qty > 99)
                    return toast('A product can have up to 99 units.');
                const qty = match.qty + item.qty, id = match.id, taxTreatment = match.taxTreatment || 'auto';
                Object.assign(match, item, { id, qty, taxTreatment });
                target = match;
            }
            else {
                lines.push(item);
                target = item;
            }
        } consumed = true; if (code !== undefined && !replaceId)
            matchCapturedBarcode('trip', code, target); const verifiedScan = autoAddScan === true && !replaceId && ['verified', 'reviewed_mapping'].includes(item.barcodeMatch) && tripBarcodeMatches(tripExpectedBarcode(item), code) && !tripLinePriceIssue(active, item); if (verifiedScan) {
            active.verifiedItemQty[target.id] = Math.min(target.qty, tripBarcodeQty(active, target) + 1);
            focusAfterTripScan(active, target.id);
        }
        else
            tripFocus = { tripId: active.id, itemId: target.id, view: 'focus' }; save(); tripTab = 'active'; go('trips'); toast(replaceId ? 'Order item updated.' : item.name + ' added to this order' + (item.price === null ? ' · Price pending.' : '.')); } }); }
    function openCatalog(scope, code, replaceId, autoAddScan = false, findName) { if (!window.ProductCatalog)
        return toast('Product search is loading. Please try again.'); if (scope === 'trip')
        return openTripCatalog(code, replaceId, autoAddScan, findName); const targetId = state.basket.id; let consumed = false; window.ProductCatalog.open({ ...(code !== undefined ? { code: String(code) } : {}), ...(findName ? { query: String(findName), productName: String(findName) } : {}), autoAddScan: autoAddScan === true && !replaceId, title: replaceId ? 'Recheck Walmart item' : 'Add a Walmart item', onBarcode: value => { if (consumed || state.basket.id !== targetId)
            return false; if (!replaceId && !captureBarcode('basket', value))
            return false; code = String(value); autoAddScan = true; return true; }, onSelect: product => { if (consumed)
            return; if (state.basket.id !== targetId)
            return toast('This basket has changed. Find the product again.'); if (!catalogAddable(product))
            return toast('Choose an identified Walmart website item.'); const item = normalizedProduct(product); if (!item)
            return toast('Confirm a valid product and quantity.'); const lines = state.basket.items; let target; if (replaceId) {
            const index = lines.findIndex(i => i.id === replaceId);
            if (index < 0)
                return toast('This item is no longer in the basket.');
            if (!sameCatalogItem(lines[index], item))
                return toast('The result does not match this basket item.');
            item.id = lines[index].id;
            item.qty = lines[index].qty;
            item.taxTreatment = lines[index].taxTreatment || 'auto';
            lines[index] = item;
            target = item;
        }
        else {
            const match = lines.find(i => sameCatalogItem(i, item) && i.price === item.price && sameRetailerOffer(i.retailerOffer, item.retailerOffer));
            if (match) {
                if (match.qty + item.qty > 99)
                    return toast('A product can have up to 99 units.');
                const qty = match.qty + item.qty, id = match.id, taxTreatment = match.taxTreatment || 'auto';
                Object.assign(match, item, { id, qty, taxTreatment });
                target = match;
            }
            else {
                lines.push(item);
                target = item;
            }
        } consumed = true; if (code !== undefined && !replaceId)
            matchCapturedBarcode('basket', code, target); save(); shoppingTab = 'basket'; go('shop'); toast(replaceId ? 'Walmart item updated.' : item.name + ' added' + (item.price === null ? ' · Price pending.' : '.')); } }); }
    function openIpadPicker(scope) { if (!window.IpadOrders)
        return toast('The iPad catalog is loading. Reload to try again.'); if (scope === 'trip' && state.active?.stage !== 'shopping')
        return; const item = window.IpadOrders.createLine(); modal(scope === 'trip' ? 'Add iPad to order' : 'Add iPad to basket', `<div class="ipad-picker"><img src="${esc(item.image)}" alt="${esc(item.name)}" referrerpolicy="no-referrer"><div><h3>${esc(item.name)}</h3><p>${esc(item.size)}</p><p class="ipad-picker-price">${money(item.price)}</p>${productSource(item)}</div><label for="ipad-qty">Quantity<input id="ipad-qty" type="number" inputmode="numeric" min="1" max="99" step="1" value="1"></label><p>Product barcode ${esc(item.code)}</p><button class="primary full" data-action="add-ipad-${scope}">Add to ${scope === 'trip' ? 'order' : 'basket'}</button><button class="secondary full" data-action="${scope === 'trip' ? 'scan-trip-item' : 'scan-basket'}">${icon('scan')}Scan &amp; add</button></div>`); }
    function addIpad(scope, scanned = false) { const o = state.active; if (scope === 'trip' && o?.stage !== 'shopping')
        return; const requested = scanned ? 1 : Number($('#ipad-qty')?.value || 1); if (!Number.isInteger(requested) || requested < 1 || requested > 99)
        return toast('Choose a quantity from 1 to 99.'); const item = window.IpadOrders?.createLine(requested); if (!item)
        return; let lines; if (scope === 'trip') {
        ensureTripShopping(o);
        if (!Array.isArray(o.extraItems))
            o.extraItems = [];
        lines = o.extraItems;
    }
    else
        lines = state.basket.items; let target = lines.find(line => window.IpadOrders.isReferenceLine(line)); if (target) {
        if (target.qty + requested > 99)
            return toast('An iPad line can have up to 99 units.');
        target.qty += requested;
    }
    else {
        target = { ...item, id: 'line-ipad-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7) };
        lines.push(target);
    } if (scope === 'trip') {
        if (scanned)
            o.verifiedItemQty[target.id] = Math.min(target.qty, tripBarcodeQty(o, target) + 1);
        tripFocus = { tripId: o.id, itemId: target.id, view: 'focus' };
    } save(); close(); if (scope === 'trip') {
        tripTab = 'active';
        go('trips');
        if (scanned)
            return scanTripSerial(ensureTripShopping(o).findIndex(line => line.id === target.id));
    }
    else {
        shoppingTab = 'basket';
        go('shop');
    } toast(requested + (requested === 1 ? ' iPad added.' : ' iPads added.')); }
    function capturedScanTarget(scope) { return scope === 'trip' ? state.active : state.basket; }
    function validCapturedCode(value) { const code = String(value ?? ''); return code.trim().length > 0 && code.length <= 100 && !/[\x00-\x1f\x7f]/.test(code); }
    function captureBarcode(scope, value) { const target = capturedScanTarget(scope), code = String(value ?? ''); if (!target || !validCapturedCode(code) || (scope === 'trip' && target.stage !== 'shopping'))
        return null; if (!Array.isArray(target.capturedScans))
        target.capturedScans = []; if (target.capturedScans.length >= 100)
        return null; const entry = { id: 'scan-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10), code, status: 'unmatched', capturedAt: new Date().toISOString() }; target.capturedScans.push(entry); save(); return entry; }
    function matchCapturedBarcode(scope, code, item) { const target = capturedScanTarget(scope); if (!target || !item || !['verified', 'reviewed_mapping'].includes(item.barcodeMatch) || !tripBarcodeMatches(item.requestedBarcode || item.code, code) || !tripBarcodeMatches(tripExpectedBarcode(item), code))
        return false; const entry = [...(target.capturedScans || [])].reverse().find(scan => scan.code === String(code) && scan.status === 'unmatched'); if (!entry)
        return false; Object.assign(entry, { status: 'matched', itemId: item.id, productName: item.name }); return true; }
    function capturedScansMarkup(scope) { const target = typeof scope === 'object' ? scope : capturedScanTarget(scope), scans = Array.isArray(target?.capturedScans) ? target.capturedScans : []; if (!scans.length)
        return ''; return `<details class="captured-scans" ${scans.some(scan => scan.status !== 'matched') ? 'open' : ''}><summary>Captured barcodes (${scans.length})</summary><ul>${scans.map(scan => `<li><div><code>${esc(scan.code)}</code><small>${scan.status === 'matched' ? 'Matched · ' + esc(scan.productName || 'Product found') : 'Unmatched · product not identified'}</small></div>${typeof scope === 'string' && scan.status !== 'matched' ? `<button class="secondary" data-retry-captured="${esc(scan.id)}" data-capture-scope="${esc(scope)}">Look up</button>` : ''}</li>`).join('')}</ul></details>`; }
    function cartScanSlots(items, scans) {
        const slots = [];
        for (const item of items || []) {
            const qty = Number.isInteger(item.qty) ? Math.min(99, Math.max(0, item.qty)) : 0;
            const matched = (scans || []).filter(scan => scan.status === 'matched' && scan.itemId === item.id).length;
            for (let n = matched; n < qty; n++) slots.push(item);
        }
        return slots;
    }
    function scanCart() {
        const basket = state.basket;
        if (!basket.items.length) return toast('Add the cart items first. Each one gets a single scan.');
        if (!window.DemoScanner) return toast('The scanner is loading. Please try again.');
        const slots = cartScanSlots(basket.items, basket.capturedScans);
        if (!slots.length) return toast('Every cart item already has its scan.');
        close();
        const basketId = basket.id;
        let finished = false;
        const validateScan = code => {
            if (finished || state.basket.id !== basketId) return 'This cart changed. Return to the basket.';
            return validCapturedCode(code) ? true : 'Enter a barcode containing 1 to 100 characters.';
        };
        window.DemoScanner.open({
            autoStartCamera: true,
            continuous: true,
            hud: true,
            passWithoutBarcode: true,
            validateScan,
            title: 'Scan item barcode',
            itemName: slots[0].name,
            scanPrompt: `Tap the screen to scan · 1 of ${slots.length}`,
            description: 'The camera stays up. Tap the screen to mark this item scanned.',
            onPassTap: () => markCartPass(),
            sampleCodes: [],
            showBarcodeSheet: false,
            onScan: code => {
                if (finished || state.basket.id !== basketId) return false;
                const pending = cartScanSlots(state.basket.items, state.basket.capturedScans);
                const item = pending[0];
                if (!item) return false;
                const captured = captureBarcode('basket', code);
                if (!captured) return false;
                Object.assign(captured, { status: 'matched', itemId: item.id, productName: item.name });
                save();
                const left = pending.length - 1;
                if (!left) {
                    finished = true;
                    basketCheckout();
                    return false;
                }
                const next = pending[1];
                const place = slots.length - left + 1;
                return { title: next.name, prompt: `Scan item barcode · ${place} of ${slots.length}` };
            }
        });
        const total = slots.length;
        function markCartPass() {
            if (finished || state.basket.id !== basketId) return;
            const pending = cartScanSlots(state.basket.items, state.basket.capturedScans);
            const item = pending[0];
            if (!item) {
                finished = true;
                window.DemoScanner?.close();
                basketCheckout();
                return;
            }
            const captured = captureBarcode('basket', String(item.code || item.requestedBarcode || '1'));
            if (!captured) return;
            Object.assign(captured, { status: 'matched', itemId: item.id, productName: item.name });
            save();
            const left = pending.length - 1;
            if (!left) {
                finished = true;
                showPassStep(item.name, 'Scanning complete');
                window.DemoScanner?.close();
                basketCheckout();
                return;
            }
            showPassStep(pending[1].name, `Tap the screen to scan · ${total - left + 1} of ${total}`);
        }
    }
    function scanShopping(scope) { if (!window.DemoScanner)
        return toast('The scanner is loading. Please try again.'); const targetId = capturedScanTarget(scope)?.id; if (scope === 'trip' && state.active?.stage !== 'shopping')
        return; let consumed = false; const validateScan = code => { if (consumed)
        return 'This scan is already recorded.'; if (scope === 'trip' && (state.active?.id !== targetId || state.active?.stage !== 'shopping') || scope === 'basket' && state.basket.id !== targetId)
        return 'This order changed. Return to the order.'; if ((capturedScanTarget(scope)?.capturedScans || []).length >= 100)
        return 'This order has reached its 100 captured barcode limit.'; return validCapturedCode(code) ? true : 'Enter a barcode containing 1 to 100 characters.'; }; window.DemoScanner.open({ autoStartCamera: true, validateScan, title: 'Scan & add a Walmart item', sampleCodes: [], showBarcodeSheet: false, onUnread: () => { if (!consumed) openCatalog(scope); }, onScan: code => { if (consumed)
            return; const check = validateScan(code); if (check !== true)
            return toast(check); consumed = true; const captured = captureBarcode(scope, code); if (!captured)
            return; scope === 'trip' ? trips() : shopping(); openCatalog(scope, captured.code, undefined, true); } }); }
    function clearTripItemScan(active, id) { if (active.verifiedItemQty && typeof active.verifiedItemQty === 'object')
        delete active.verifiedItemQty[id]; if (active.itemSerials && typeof active.itemSerials === 'object')
        delete active.itemSerials[id]; if (tripFocus.itemId === id)
        focusNextTripItem(active); }
    function changeShoppingItem(scope, id, change) { const allowed = scope === 'basket' || (scope === 'trip' && state.active?.stage === 'shopping'); if (!allowed)
        return; if (scope === 'trip' && change === 'remove') {
        const active = state.active, extras = Array.isArray(active.extraItems) ? active.extraItems : [], orderLines = Array.isArray(active.orderLines) ? active.orderLines : [];
        const extra = extras.find(x => x.id === id), ordered = extra ? null : orderLines.find(x => x.id === id);
        if (!extra && !ordered)
            return;
        close();
        if (extra)
            active.extraItems = extras.filter(x => x.id !== id);
        else {
            active.orderLines = orderLines.filter(x => x.id !== id);
            active.items = Math.max(0, (Number(active.items) || 0) - (Number(ordered.qty) || 0));
        }
        clearTripItemScan(active, id);
        save();
        trips();
        return;
    } let lines = scope === 'trip' ? (state.active.extraItems || []) : state.basket.items; const i = lines.find(x => x.id === id); if (!i)
        return; if (change === 'remove') {
        state.basket.items = lines.filter(x => x.id !== id);
        if (state.basket.verifiedItemQty && typeof state.basket.verifiedItemQty === 'object')
            delete state.basket.verifiedItemQty[id];
        if (state.basket.itemSerials && typeof state.basket.itemSerials === 'object')
            delete state.basket.itemSerials[id];
        if (state.basket.stage === 'shopping' && !state.basket.items.length)
            state.basket.stage = 'basket';
    }
    else {
        const next = i.qty + change;
        if (next < 1 || next > 99)
            return;
        i.qty = next;
        if (scope === 'trip') {
            state.active.verifiedItemQty[i.id] = Math.min(next, tripBarcodeQty(state.active, i));
            state.active.itemSerials[i.id] = tripSerials(state.active, i).slice(0, next);
        }
        else if (state.basket.stage === 'shopping') {
            ensureBasketShopping(state.basket);
            state.basket.verifiedItemQty[i.id] = Math.min(next, basketBarcodeQty(state.basket, i));
            state.basket.itemSerials[i.id] = basketSerials(state.basket, i).slice(0, next);
        }
    } save(); scope === 'trip' ? trips() : shopping(); }
    function shopping() {
        if (taxEditorCleanup) {
            taxEditorCleanup();
            taxEditorCleanup = null;
        }
        const b = state.basket, subtotal = linesSubtotal(b.items), pending = pendingItemCount(b.items), qty = b.items.reduce((n, i) => n + i.qty, 0), tax = calculateBasketTax();
        if (shoppingTab !== 'history' && basketShoppingActive()) {
            $('#screen').innerHTML = basketShoppingPage(b);
            return;
        }
        if (b.stage === 'shopping' && !b.items.length)
            b.stage = 'basket';
        let content;
        if (shoppingTab === 'history') {
            content = sharedOrdersBanner() + (state.shoppingHistory.length ? `<div class="card">${state.shoppingHistory.map(r => `<div class="completed-row shopping-history-row"><span class="store-symbol">${icon('bag')}</span><div class="copy"><strong>${esc(r.store)}</strong><small>${esc(r.driverName || 'Driver')} · ${esc(r.orderId)} · ${savedItemCount(r) === null ? 'Item count unavailable' : savedItemCount(r) + (savedItemCount(r) === 1 ? ' item' : ' items')}</small></div><div class="amount num">${money(r.total)}<small>${esc(receiptPaymentPresentation(r).label)}</small></div><button class="secondary receipt-history-button" aria-label="View order summary ${esc(r.orderId)}" data-shopping-receipt="${esc(r.orderId)}">View order summary</button></div>`).join('')}</div>` : `<div class="empty">${icon('receipt')}<h3>No shopping orders yet.</h3><p>Finished orders from this phone and the other phone show up here.</p><button class="primary" data-action="shopping-basket">Build a basket</button></div>`);
        }
        else
            content = `<div class="layout"><div><section class="shop-path"><p>ZIP, then a store, then a barcode. Checkout opens the exit pass.</p><label>ZIP code<input id="shop-zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="53713" value="${esc(selectedPickupStore()?.postalCode || '')}"></label><button class="secondary" type="button" data-action="shop-zip-stores">Find stores</button></section><div class="shop-actions"><button class="primary" data-action="scan-basket">${icon('scan')}Scan cart</button>${b.ipadOnly ? '<button class="secondary" data-action="find-basket">Add iPad</button>' : ''}<button class="secondary" data-action="browse-basket">Find products</button></div>${capturedScansMarkup('basket')}${b.items.length ? `<div class="card">${shoppingLines(b.items, 'basket')}</div>` : `<div class="empty">${icon('bag')}<h3>Your basket starts here.</h3><p>Scan a product, search by name or add the iPad Pro from the offer list.</p></div>`}<p class="catalog-caption">Scan any supported barcode to find its product. Unmatched codes stay captured. Item prices and sellers are shown with each listing.</p>${b.items.length && !tax.ready ? '<p class="pickup-status needs-check">Tax stays pending for this location. Checkout still continues with the item and store details already shown.</p>' : ''}</div><aside class="rail"><div class="card basket-summary"><h3>Shopping summary</h3><div class="receipt-store"><strong>Selected shopping location · Store #${esc(selectedPickupStore()?.storeId || '—')}</strong><p>${esc(selectedPickupStore()?.address || 'Choose a shopping location')}</p></div><div class="item-line"><span>Items</span><strong>${qty}</strong></div><div class="tax-editor-wrap" id="basket-tax-editor">${window.OrderTax?.editorHTML ? window.OrderTax.editorHTML(basketTaxSettings(b), selectedPickupStore()) : '<p class="tax-status-note">Tax estimates are loading. Try again shortly.</p>'}</div><div id="basket-tax-summary">${basketTaxSummary(tax, b)}</div>${b.items.length && !pickupItemsReady(b.items) ? '<div class="pickup-status needs-check">Some prices are still pending. Checkout keeps the details that are available.</div>' : ''}<button id="basket-review-order" class="primary full" data-action="basket-checkout" ${b.items.length ? '' : 'disabled'}>${b.ipadOnly ? 'Checkout' : 'Review order'}</button></div><div class="card"><h3>Save items as you shop.</h3><p class="muted label" style="margin-top:8px">Saving creates an app order record. It does not process payment or place a retailer order.</p></div></aside></div>`;
        if (shoppingTab === 'history')
            content = '<div class="list-head"><h2>Shopping orders</h2></div>' + content;
        $('#screen').innerHTML = title('Scan. Add. Review.', 'Shopping', 'Scan a barcode or add items from Walmart’s website.') + pickupStoreToolbar() + `<div class="tabs" role="tablist" aria-label="Shopping view"><button class="tab" role="tab" aria-selected="${shoppingTab === 'basket'}" data-action="shopping-basket">Basket${qty ? ' (' + qty + ')' : ''}</button><button class="tab" role="tab" aria-selected="${shoppingTab === 'history'}" data-action="shopping-history">Orders (${state.shoppingHistory.length})</button></div>` + content;
        if (shoppingTab === 'basket')
            bindBasketTaxEditor();
        if (shoppingTab === 'history')
            bindSharedOrderSignIn();
    }
    function basketCheckout() { const b = state.basket, tax = calculateBasketTax(); if (!b.items.length)
        return toast('Add an item before continuing.'); const store = selectedPickupStore(); save(); const place = store ? receiptStoreMarkup(store, 'selected-shopping-location') : '<div class="receipt-store missing-store">No store selected. The order keeps the item details that are available.</div>'; modal('Review order', `${place}<label class="field">Customer name<input id="checkout-customer" maxlength="80" autocomplete="name" placeholder="First and last name"></label><div class="item-line"><span>Items</span><strong>${b.items.reduce((n, i) => n + i.qty, 0)}</strong></div>${basketTaxSummary(tax, b)}<div class="summary-payment"><strong>Continue with the details on hand</strong><p>Missing tax or price checks stay pending. This does not mark the order paid.</p></div><div class="actions"><button class="secondary" data-action="close">Review basket</button><button class="primary" data-checkout-basket="${esc(b.id)}" data-checkout-store="${esc(store?.storeId || '')}">Start shopping</button></div>`); }
    function basketLinesForReceipt(items) { const kept = [], index = new Map(); for (const item of items) {
        const key = String(item.requestedBarcode || item.code || item.walmartItemId || item.id);
        const at = index.get(key);
        if (at == null) {
            index.set(key, kept.length);
            kept.push({ ...item });
            continue;
        }
        const current = kept[at];
        if (linePrice(item) != null && linePrice(current) == null)
            kept[at] = { ...item, id: current.id, qty: Math.max(current.qty || 1, item.qty || 1), taxTreatment: current.taxTreatment || item.taxTreatment || 'auto' };
        else
            current.qty = Math.max(current.qty || 1, item.qty || 1);
    } return kept; }
    function matchReceiptScans(lines, scans) { return (Array.isArray(scans) ? scans : []).map(scan => { if (scan.status === 'matched')
        return scan; const hit = lines.find(item => tripBarcodeMatches(item.code, scan.code) || tripBarcodeMatches(item.requestedBarcode, scan.code) || tripBarcodeMatches(item.walmartItemId, scan.code)); return hit ? { ...scan, status: 'matched', itemId: hit.id, productName: hit.name } : scan; }); }
    function finalizeBasket(id) { const b = state.basket, store = selectedPickupStore(); if (b.id !== id || !b.items.length)
        return; const tax = calculateBasketTax(); const linesNow = basketLinesForReceipt(b.items), prior = state.shoppingHistory.find(r => r.orderId === id); if (prior && receiptMatchesShopping(prior, linesNow, Number.isSafeInteger(tax.totalCents) ? tax.totalCents : linesSubtotal(linesNow))) {
        state.retailReceipt = prior;
        receiptPane = 'checkout';
        receiptReturn = 'checkout';
        close();
        return go('receipt');
    } const lines = linesNow.map(snapshotShoppingLine), scans = matchReceiptScans(lines, b.capturedScans), taxSnapshot = JSON.parse(JSON.stringify(tax)), knownSubtotal = linesSubtotal(lines), receipt = { orderId: b.id, kind: 'independent', driverName: window.DriverAccount?.getProfile?.().name || '', customerName: cleanCustomerName($('#checkout-customer')?.value) || cleanCustomerName(b.customerName), store: store?.name || 'Location not selected', storeSnapshot: store ? { ...store } : null, storeRole: 'selected-shopping-location', mode: 'Website items', status: 'saved', paymentStatus: 'not-processed', timeZone: savedOrderTimeZone({ storeSnapshot: store }), lines, capturedScans: scans, subtotal: Number.isSafeInteger(taxSnapshot.subtotalCents) ? taxSnapshot.subtotalCents : knownSubtotal, tax: Number.isSafeInteger(taxSnapshot.taxCents) ? taxSnapshot.taxCents : null, total: Number.isSafeInteger(taxSnapshot.totalCents) ? taxSnapshot.totalCents : knownSubtotal, taxSnapshot, fulfillmentFees: null, totalBasis: 'items-and-estimated-tax-excludes-unquoted-fulfillment', createdAt: new Date().toISOString() }; if (prior)
        state.shoppingHistory = state.shoppingHistory.filter(r => r.orderId !== id); state.shoppingHistory.unshift(receipt); state.retailReceipt = receipt; state.basket = newBasket(); receiptPane = 'checkout'; receiptReturn = 'checkout'; save(); shareOrders(receipt); close(); go('receipt'); toast('Scan this barcode at self-checkout.'); }
    function receiptLineMarkup(lines) { return lines.map(i => `<div class="item-line"><span><strong style="font-weight:600">${esc(i.name)}</strong><br><small>${i.qty} × ${money(i.price)}${i.code ? ' · ' + esc(productCodeLabel(i.code)) : ''}</small>${productSource(i)}</span><strong>${money(lineAmount(i))}</strong></div>`).join(''); }
    function privateSetup() {
        const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
        $('#screen').innerHTML = `<section class="private-setup"><header><button type="button" data-nav="account" aria-label="Back to account">${icon('chevron', 'back-icon')}</button><div><p>Private server setup</p><h1>BlueCart catalog key</h1></div></header><form id="catalog-key-form"><p id="catalog-key-status">Checking this server…</p><label>BlueCart API key<input name="key" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" maxlength="128" placeholder="Enter the key on this iPhone"></label><button type="button" data-reveal-key>Show key</button><button class="primary full" type="submit">Save on this server</button><p id="catalog-key-message" role="status"></p></form><section><h2>Google Sign-In</h2><p id="google-setup-status">Google Sign-In is not connected. Your local profile remains available.</p></section><section><h2>Payments and retailer verification</h2><p>Pending. Nothing on this screen can mark an order paid or issue an exit pass.</p></section><section><h2>iPhone camera and Home Screen</h2><p id="phone-secure-status">${secure ? 'This address can use the camera. In Safari, use Share and Add to Home Screen, then open Driver Kit from its icon.' : 'The iPhone camera needs HTTPS. Add the server certificate, open the https address, then return here.'}</p><button class="secondary full" type="button" data-action="install-app">Add to Home Screen</button></section></section>`;
        const form = $('#catalog-key-form');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const input = form.querySelector('input');
            const message = $('#catalog-key-message');
            message.textContent = 'Saving the key on this server…';
            try {
                const response = await fetch('/api/setup/catalog-key', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: input.value }) });
                const body = await response.json();
                if (!response.ok)
                    throw new Error(body.error?.message || 'The key was not saved.');
                input.value = '';
                input.type = 'password';
                message.textContent = 'Saved on this server. It is not stored in this phone profile.';
                $('#catalog-key-status').textContent = 'A BlueCart key is saved on this server.';
            }
            catch (error) {
                message.textContent = error.message || 'The key was not saved.';
            }
        });
        form.querySelector('[data-reveal-key]').addEventListener('click', () => {
            const input = form.querySelector('input');
            const showing = input.type === 'text';
            input.type = showing ? 'password' : 'text';
            form.querySelector('[data-reveal-key]').textContent = showing ? 'Show key' : 'Hide key';
        });
        fetch('/api/setup/status').then(response => response.json()).then(body => {
            $('#catalog-key-status').textContent = body.catalogConfigured ? 'A BlueCart key is already saved on this server. Enter a new key only to replace it.' : 'No BlueCart key is saved on this server yet.';
            $('#google-setup-status').textContent = body.google === 'ready' ? 'Google Sign-In is configured. Your vehicle, zone, and photo stay in the local profile.' : 'Google Sign-In is not connected. Your name, photo, vehicle, and zone stay on this phone.';
        }).catch(() => { $('#catalog-key-status').textContent = 'The server setup status could not be loaded.'; });
    }
    function fitExitCardShape() {
        const card = document.querySelector('.spark-exit-card');
        if (!card)
            return;
        const img = fitExitCardShape.img || (fitExitCardShape.img = new Image());
        const paint = () => {
            const width = card.clientWidth, height = card.clientHeight;
            if (!width || !height || !img.naturalWidth)
                return;
            const notchStart = 228, notchEnd = 266, bottomSlice = 56, straightY = 160;
            const scale = width / img.naturalWidth;
            const topHeight = notchStart * scale, notchHeight = (notchEnd - notchStart) * scale, bottomHeight = bottomSlice * scale;
            if (height <= topHeight + notchHeight + bottomHeight)
                return;
            const cardBox = card.getBoundingClientRect();
            const when = card.querySelector('.spark-exit-when');
            const driver = card.querySelector('.spark-exit-driver');
            let notchTop = topHeight;
            if (when && driver) {
                const gapTop = when.getBoundingClientRect().bottom - cardBox.top;
                const gapBottom = driver.getBoundingClientRect().top - cardBox.top;
                notchTop = (gapTop + gapBottom) / 2 - notchHeight / 2;
            }
            notchTop = Math.max(topHeight, Math.min(notchTop, height - bottomHeight - notchHeight - 12));
            const ratio = Math.min(window.devicePixelRatio || 1, 3);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            const ctx = canvas.getContext('2d');
            ctx.scale(ratio, ratio);
            ctx.drawImage(img, 0, 0, img.naturalWidth, notchStart, 0, 0, width, topHeight);
            if (notchTop > topHeight)
                ctx.drawImage(img, 0, straightY, img.naturalWidth, 8, 0, topHeight, width, notchTop - topHeight);
            ctx.drawImage(img, 0, notchStart, img.naturalWidth, notchEnd - notchStart, 0, notchTop, width, notchHeight);
            const middleTop = notchTop + notchHeight, middleBottom = height - bottomHeight;
            ctx.drawImage(img, 0, notchEnd, img.naturalWidth, img.naturalHeight - notchEnd - bottomSlice, 0, middleTop, width, middleBottom - middleTop);
            ctx.drawImage(img, 0, img.naturalHeight - bottomSlice, img.naturalWidth, bottomSlice, 0, middleBottom, width, bottomHeight);
            const mask = `url("${canvas.toDataURL('image/png')}")`;
            card.style.webkitMaskImage = mask;
            card.style.maskImage = mask;
            card.style.webkitMaskSize = '100% 100%';
            card.style.maskSize = '100% 100%';
            card.style.webkitMaskRepeat = 'no-repeat';
            card.style.maskRepeat = 'no-repeat';
        };
        if (img.complete && img.naturalWidth)
            paint();
        else {
            img.onload = paint;
            img.src = '/assets/exit-card-shape.png?v=panels';
        }
    }
    function render() { window.DriverAccount?.unmount?.(); document.body.classList.toggle('shopping-view', screen === 'shop'); document.body.classList.toggle('welcome-view', screen === 'welcome'); document.body.classList.toggle('account-view', screen === 'account'); document.body.classList.toggle('setup-view', screen === 'setup'); document.body.classList.toggle('trip-flow-view', (screen === 'trips' && tripTab === 'active' && !!state.active && ['driving', 'shopping', 'checkout'].includes(state.active.stage)) || (screen === 'shop' && shoppingTab !== 'history' && basketShoppingActive())); document.body.classList.toggle('receipt-view', screen === 'receipt' && !!state.retailReceipt); nav(); ({ home, trips, earnings, notifications, account, welcome, setup: privateSetup, shop: shopping, receipt: retailReceiptPage })[screen](); syncOfferTimers(); syncExitPassClock(); enhanceInteractions(); fitExitCardShape(); }
    function enhanceInteractions() {
        if (!window.DriverGestures)
            return;
        const labels = { 'start-trip': 'Start trip', 'arrive-store': 'Confirm arrival', 'start-delivery': 'Start delivery', 'arrive-customer': 'Confirm arrival' };
        for (const button of $('#screen').querySelectorAll('button[data-action]')) {
            const a = button.dataset.action;
            if (!labels[a] || button.disabled || button.classList.contains('self-checkout-leave'))
                continue;
            const slider = document.createElement('div');
            slider.dataset.swipeAction = a;
            slider.dataset.swipeLabel = button.classList.contains('spark-exit-leave') ? "I've left the store" : labels[a];
            button.replaceWith(slider);
        }
        const sheet = $('.modal');
        if (sheet) {
            sheet.setAttribute('data-driver-dismiss-sheet', '');
            if (!sheet.querySelector('[data-sheet-dismiss-handle]')) {
                const handle = document.createElement('button');
                handle.type = 'button';
                handle.setAttribute('data-sheet-dismiss-handle', '');
                handle.setAttribute('aria-label', 'Drag down to close dialog');
                sheet.prepend(handle);
            }
        }
        window.DriverGestures.init(document);
    }
    function openCodeScanner() {
        if (!window.DemoScanner)
            return toast('The scanner is still loading. Reload and try again.');
        window.DemoScanner.open({ autoStartCamera: true, title: 'Scanner', scanPrompt: 'Position the barcode inside the frame', description: 'Read an exit pass or item barcode.', sampleCodes: [], showBarcodeSheet: false, onScan: value => showScannedCode(value) });
    }
    function showScannedCode(value) {
        const text = String(value || '').trim();
        const tokens = text.split(/\s+/).filter(Boolean);
        const qty = /^\d+$/.test(tokens[0] || '') ? tokens[0] : '';
        const total = tokens.find(token => /^\$\d/.test(token)) || '';
        const order = tokens.filter(token => token !== qty && token !== total).join(' ');
        const rows = [['Code', text]];
        if (qty)
            rows.push(['Items', qty]);
        if (total)
            rows.push(['Total', total]);
        if (order && order !== text)
            rows.push(['Order', order]);
        modal('Scan result', `<p class="label">The scanner read this code.</p>${rows.map(([label, item]) => `<div class="item-line"><span>${esc(label)}</span><strong>${esc(item)}</strong></div>`).join('')}<button class="primary full" data-action="open-scanner">Scan another</button><button class="secondary full" data-action="close">Done</button>`);
    }
    function orderLookup() { modal('Staff order lookup', `<p class="label">Look up the connected order record. Product matching, delivery progress and payment stay separate. A saved basket cannot grant purchase or exit status.</p><label class="field">Order id<input id="order-lookup-id" type="text" autocomplete="off" maxlength="80" placeholder="Order id"></label><button class="primary full" style="margin-top:16px" data-action="lookup-order">Look up order</button><div id="order-lookup-result" class="order-lookup-result"></div>`); }
    async function submitOrderLookup() { const region = $('#order-lookup-result'), input = $('#order-lookup-id'); if (!region)
        return; const orderId = String(input?.value || '').trim(); region.innerHTML = '<p>Checking the order service…</p>'; let record = null; try {
        const response = await fetch('/api/orders/status?orderId=' + encodeURIComponent(orderId), { headers: { accept: 'application/json' } });
        record = await response.json();
    }
    catch {
        record = null;
    } const view = window.OrderStatus?.present?.(record) || { paymentLabel: 'Not confirmed', exitLabel: null, detail: 'Payment and exit status are not confirmed.' }; region.innerHTML = window.OrderStatus?.markup?.(view) || `<p>${esc(view.paymentLabel)}</p>`; }
    function receipt(id) { const o = state.completed.find(x => x.id === id); if (!o)
        return; modal('Trip earnings', `<div class="status green" style="display:inline-block;margin-bottom:16px">Completed · ${o.paid ? 'Paid earnings' : 'Pending earnings'}</div><div class="modal-pay num">${money(total(o) + (o.incentive || 0))}</div><p class="muted label" style="margin:8px 0 20px">${o.id} · ${o.store}</p><div class="item-line"><span>Trip pay</span><strong>${money(o.base)}</strong></div><div class="item-line"><span>Confirmed tips</span><strong>${money(o.tip)}</strong></div>${o.incentive ? `<div class="item-line"><span>Incentive</span><strong>${money(o.incentive)}</strong></div>` : ''}<div class="item-line"><span>Total earned</span><strong>${money(total(o) + (o.incentive || 0))}</strong></div><div class="info">Driver trip earnings. Pending amounts have not been paid out.</div><button class="primary full" data-action="close">Done</button>`); }
    function action(a) {
        const o = state.active;
        if (a === 'browse-trip') {
            close();
            return openCatalog('trip');
        }
        if (a === 'browse-basket') {
            close();
            return openCatalog('basket');
        }
        if (a === 'add-ipad-trip')
            return addIpad('trip');
        if (a === 'add-ipad-basket')
            return addIpad('basket');
        if (a === 'trip-item-list' && o?.stage === 'shopping') {
            close();
            tripFocus.view = tripFocus.view === 'list' ? 'focus' : 'list';
            return trips();
        }
        if (a === 'trip-item-focus' && o?.stage === 'shopping') {
            tripFocus.view = 'focus';
            trips();
            return focusShoppingHeading();
        }
        if (a === 'trip-focus-next' && o?.stage === 'shopping') {
            focusNextTripItem(o);
            trips();
            return focusShoppingHeading();
        }
        if (a === 'scan-focused-trip-item')
            return scanFocusedTripItem();
        if (a === 'trip-shopping-options')
            return tripShoppingOptions();
        if (a === 'edit-customer-name') {
            const receipt = state.retailReceipt;
            if (!receipt)
                return;
            const current = savedReceiptPerson(receipt, 'customer');
            modal('Customer name', `<label class="field">Name on the exit pass<input id="customer-name-input" maxlength="80" autocomplete="name" placeholder="First and last name" value="${esc(current)}"></label><p class="muted label">The pass shows the first name and last initial.</p><div class="actions"><button class="secondary" data-action="close">Cancel</button><button class="primary" data-action="save-customer-name">Save name</button></div>`);
            return $('#customer-name-input')?.focus();
        }
        if (a === 'save-customer-name') {
            const receipt = state.retailReceipt;
            if (!receipt)
                return close();
            const name = cleanCustomerName($('#customer-name-input')?.value);
            receipt.customerName = name;
            const saved = state.shoppingHistory.find(r => r.orderId === receipt.orderId);
            if (saved)
                saved.customerName = name;
            save();
            close();
            receiptPane = 'pass';
            render();
            return toast(name ? 'Customer name saved.' : 'Customer name cleared.');
        }
        if (a === 'view-order-summary') {
            receiptReturn = receiptPane === 'checkout' ? 'checkout' : 'pass';
            receiptPane = 'summary';
            const receipt = state.retailReceipt?.tripId === o?.id ? state.retailReceipt : state.shoppingHistory.find(r => r.tripId === o?.id);
            if (receipt)
                state.retailReceipt = receipt;
            if (screen !== 'receipt')
                return go('receipt');
            return render();
        }
        if (a === 'show-self-checkout') {
            receiptPane = clubReceipt(state.retailReceipt) ? 'pass' : 'checkout';
            receiptReturn = receiptPane;
            if (screen !== 'receipt')
                return go('receipt');
            return render();
        }
        if (a === 'show-exit-pass') {
            receiptPane = 'pass';
            receiptReturn = 'pass';
            if (screen !== 'receipt')
                return go('receipt');
            return render();
        }
        if (a === 'exit-pass-uber')
            return toast('Uber handoff is not connected on this trip.');
        if (a === 'continue-trip') {
            const receipt = state.retailReceipt;
            if (!o || !(receipt?.tripId === o.id || receipt?.orderId === o.id))
                return toast('This order has no active trip to continue.');
            tripTab = 'active';
            return go('trips');
        }
        if (a === 'scan-next-trip-item')
            return scanNextTripItem();
        if (a === 'trip-location')
            return tripLocationPicker();
        if (a === 'use-trip-location' && o?.type === 'shopping' && ['accepted', 'driving'].includes(o.stage)) {
            const store = clubOffer(o) ? selectedPickupStore() : selectedWalmartStore();
            if (!store || clubOffer(o) !== clubStore(store))
                return;
            state.active.originalStore = state.active.originalStore || state.active.store;
            state.active.storeSnapshot = JSON.parse(JSON.stringify(store));
            state.active.store = store.name + ' · ' + (clubStore(store) ? 'Club #' : 'Store #') + store.storeId;
            state.active.zone = store.city;
            save();
            close();
            return trips();
        }
        if (a === 'save-trip-summary')
            return saveTripSummary();
        if (a === 'open-scanner') {
            close();
            return openCodeScanner();
        }
        if (a === 'order-lookup')
            return orderLookup();
        if (a === 'lookup-order')
            return submitOrderLookup();
        if (a === 'catalog-key')
            return go('setup');
        if (a === 'identity-status')
            return modal('Google Sign-In', `<p class="label">Google Sign-In is not connected. Add the public Google client id on the server when those credentials exist. Your local profile remains available.</p><button class="primary full" data-action="catalog-key">Open private setup</button><button class="secondary full" data-action="close">Close</button>`);
        if (a === 'install-app') {
            if (window.AppInstall?.open)
                return window.AppInstall.open();
            return toast('Open this app in Safari, then choose Share and Add to Home Screen.');
        }
        if (a === 'shop-zip-stores') {
            const zip = String($('#shop-zip')?.value || '').replace(/\D/g, '').slice(0, 5);
            if (!/^\d{5}$/.test(zip))
                return toast('Enter a 5-digit ZIP code.');
            if (window.StoreSelection?.open)
                return window.StoreSelection.open(zip);
            return choosePickupStore();
        }
        if (a === 'select-pickup-store')
            return choosePickupStore();
        if (a === 'start-shopping' || a === 'shopping-basket') {
            shoppingTab = 'basket';
            return go('shop');
        }
        if (a === 'shopping-history') {
            shoppingTab = 'history';
            go('shop');
            shareOrders();
            return;
        }
        if (a === 'find-basket') {
            shoppingTab = 'basket';
            if (screen !== 'shop')
                go('shop');
            return state.basket.ipadOnly === true ? openIpadPicker('basket') : openCatalog('basket');
        }
        if (a === 'scan-basket') {
            shoppingTab = 'basket';
            return scanCart();
        }
        if (a === 'add-trip-item') {
            close();
            return o?.ipadOnly === true ? openIpadPicker('trip') : openCatalog('trip');
        }
        if (a === 'scan-trip-item') {
            close();
            return scanShopping('trip');
        }
        if (a === 'basket-checkout')
            return basketCheckout();
        if (a === 'basket-edit')
            return editBasket();
        if (a === 'scan-next-basket-item')
            return scanNextBasketItem();
        if (a === 'basket-self-checkout' && basketUnitsReady(state.basket))
            return finalizeBasket(state.basket.id);
        if (a === 'close')
            return close();
        if (a === 'online') {
            state.online = !state.online;
            save();
            render();
            return toast(state.online ? 'You’re online.' : 'Offers paused. Your active trip stays available.');
        }
        if (a === 'restore-offers') {
            state.rejected = [];
            filter = 'all';
            save();
            home();
            return toast('Declined offers restored.');
        }
        if (a === 'start-trip' && o && o.stage === 'accepted') {
            o.stage = 'driving';
            save();
            trips();
            return toast('Trip started. Head to the pickup.');
        }
        if (a === 'arrive-store' && o && o.stage === 'driving') {
            if (o.type === 'shopping' && !tripStore(o))
                return tripLocationPicker();
            o.stage = o.type === 'shopping' ? 'shopping' : 'checkin';
            save();
            return trips();
        }
        if (a === 'checkin' && o && o.stage === 'checkin') {
            const bay = $('#bay').value;
            if (!bay)
                return toast('Select a parking spot first.');
            o.bay = bay;
            o.stage = 'code';
            save();
            trips();
            return toast('Checked in at spot ' + bay + '.');
        }
        if (a === 'code-confirm' && o && o.stage === 'code') {
            o.stage = 'scan';
            save();
            return trips();
        }
        if (a === 'checkout' && o && o.stage === 'shopping')
            return reviewTripOrder();
        if (a === 'retail-receipt') {
            const r = state.shoppingHistory.find(r => r.orderId === o?.id || r.tripId === o?.id);
            if (r) {
                state.retailReceipt = r;
                save();
            }
            else if (state.retailReceipt?.orderId !== o?.id && state.retailReceipt?.tripId !== o?.id)
                return toast('This trip does not have a saved summary yet.');
            return go('receipt');
        }
        if (a === 'start-delivery' && !o && state.retailReceipt?.kind === 'independent') {
            shoppingTab = 'basket';
            return go('shop');
        }
        if (a === 'start-delivery' && o && ((o.type === 'pickup' && o.stage === 'scan' && o.scanned.length === o.drops) || (o.type === 'shopping' && o.stage === 'checkout' && tripUnitsReady(o) && state.shoppingHistory.some(r => r.tripId === o.id || r.orderId === o.id || r.orderId === o.receiptId)))) {
            o.stage = 'delivery';
            save();
            if (screen !== 'trips')
                go('trips');
            else
                trips();
            return toast('Delivery trip started.');
        }
        if (a === 'arrive-customer' && o && o.stage === 'delivery') {
            o.stage = 'arrived';
            save();
            return trips();
        }
        if (a === 'proof' && o && o.stage === 'arrived') {
            o.proof = true;
            save();
            trips();
            return toast('Delivery photo selected.');
        }
        if (a === 'complete-stop' && o && o.stage === 'arrived' && o.proof && o.houseConfirmed && (o.verifiedDrops || []).includes(o.stop)) {
            if (o.stop + 1 < o.drops) {
                o.stop++;
                o.stage = 'delivery';
                o.proof = false;
                o.houseConfirmed = false;
                save();
                trips();
                return toast('Drop-off recorded. Continue to the next stop.');
            }
            modal('Complete this trip?', `<div class="modal-pay num">${money(o.base + (o.incentive || 0))}</div><p class="muted label">${o.incentive ? 'Trip pay and incentive' : 'Base pay'} will be added to pending earnings.</p><div class="info">${o.drops === 1 ? 'Your drop-off is complete.' : 'All ' + o.drops + ' drop-offs are complete.'} Estimated tips are not automatically credited.</div><div class="actions"><button class="secondary" data-action="close">Review trip</button><button class="primary" data-action="finish">Complete trip</button></div>`);
            return;
        }
        if (a === 'complete-trip' && o) {
            modal('Complete this trip?', `<div class="modal-pay num">${money(o.base + (o.incentive || 0))}</div><p class="muted label">${o.incentive ? 'Trip pay and incentive' : 'Base pay'} will be added to pending earnings.</p><div class="info">This closes the trip from whatever step you are on. Estimated tips are not automatically credited.</div><div class="actions"><button class="secondary" data-action="close">Review trip</button><button class="primary" data-action="finish">Complete trip</button></div>`);
            return;
        }
        if (a === 'finish' && o) {
            if (!state.completed.some(x => x.id === o.id))
                state.completed.push({ id: o.id, base: o.base, tip: 0, incentive: o.incentive || 0, day: 0, store: o.store, paid: false });
            state.notices.unshift({ title: 'Trip complete', text: `${o.id}: ${money(o.base + (o.incentive || 0))} added to pending earnings.`, when: 'Just now' });
            state.active = null;
            save();
            close();
            tripTab = 'completed';
            render();
            return toast('Trip complete. Earnings updated once.');
        }
        if (a === 'cancel' && o) {
            modal('Cancel this trip?', `<p class="label muted">This will move the trip to Cancelled. No earnings will be added.</p><div class="actions"><button class="secondary" data-action="close">Keep trip</button><button class="primary" data-action="confirm-cancel">Cancel trip</button></div>`);
            return;
        }
        if (a === 'confirm-cancel' && o) {
            state.cancelled.push({ ...o });
            state.active = null;
            save();
            close();
            render();
            return toast('Trip cancelled.');
        }
        if (a === 'shopping-flash')
            return toast('The flashlight control is on the camera after you tap Scan item.');
        if (a === 'trip-help') {
            modal('Driver support', `<p class="muted label">${o ? 'Trip ' + o.id : 'Choose an issue to get started.'}</p><label class="field">What do you need help with?<select id="support-issue"><option>Pickup delay</option><option>Missing or damaged item</option><option>Can’t find the delivery location</option><option>App or scanning issue</option></select></label><div class="info">Review the issue and trip details before contacting your support team.</div><button class="primary full" data-action="support-submit">Review support request</button>`);
            return;
        }
        if (a === 'support-submit') {
            const issue = $('#support-issue').value;
            modal('Support request', `<span class="status">Draft request</span><h3 style="margin-top:20px">${esc(issue)}</h3><p class="muted label" style="margin-top:9px">${o ? 'Trip ' + o.id : 'General driver question'}</p><div class="info">This draft includes your issue and trip details. Contact your support team to submit it.</div><button class="primary full" data-action="close">Done</button>`);
            return;
        }
        if (a === 'payout') {
            modal('Earnings & payouts', `<div class="milestone"><span>1</span><div><strong>Offer estimate</strong><small>Trip pay plus the displayed estimated tip.</small></div></div><div class="milestone"><span>2</span><div><strong>Pending earnings</strong><small>Completed trips add base pay once. Tips require separate confirmation.</small></div></div><div class="milestone"><span>3</span><div><strong>Paid</strong><small>Paid amounts are shown separately from pending earnings.</small></div></div><button class="primary full" data-action="close">Understood</button>`);
            return;
        }
        if (a === 'zone') {
            modal('Your delivery zone', `<h3>Madison, Wisconsin</h3><p class="muted label" style="margin-top:8px">Stores in East Madison, West Madison and Sun Prairie.</p><button class="primary full" data-action="close">Done</button>`);
            return;
        }
        if (a === 'profile') {
            close();
            return window.DriverAccount?.edit?.();
        }
        if (a === 'about') {
            modal('About this app', `<h3>A delivery app experience, rebuilt.</h3><p class="muted label" style="margin-top:12px">Offer discovery, curbside pickup, shopping, scanning, delivery proof, trip history and earnings in one place.</p><button class="primary full" data-action="close">Continue</button>`);
            return;
        }
        if (a.startsWith('pref-')) {
            const k = a === 'pref-notifications' ? 'notifications' : 'sounds';
            state.prefs[k] = !state.prefs[k];
            save();
            account();
            return toast('Preference updated.');
        }
        if (a === 'reset') {
            modal('Start over?', `<p class="muted label">Restore the initial offers, trips, earnings and preferences. Your current progress will be cleared.</p><div class="actions"><button class="secondary" data-action="close">Keep progress</button><button class="primary" data-action="confirm-reset">Start over</button></div>`);
            return;
        }
        if (a === 'confirm-reset') {
            state = fresh();
            save();
            filter = 'all';
            tripTab = 'active';
            period = 'week';
            close();
            go('home');
            return toast('Initial data restored.');
        }
    }
    document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled)
        return; if (b.dataset.retryCaptured) {
        const scope = b.dataset.captureScope, target = capturedScanTarget(scope), entry = target?.capturedScans?.find(scan => scan.id === b.dataset.retryCaptured);
        if (entry)
            openCatalog(scope, entry.code, undefined, true);
    }
    else if (b.dataset.focusTripItem) {
        chooseTripItem(b.dataset.focusTripItem);
    }
    else if (b.dataset.recheckTripItem) {
        close();
        const item = state.active ? ensureTripShopping(state.active).find(i => i.id === b.dataset.recheckTripItem) : null;
        if (item && state.active.stage === 'shopping')
            openCatalog('trip', catalogRecheckCode(item), item.id);
    }
    else if (b.dataset.checkoutBasket) {
        startBasketShopping(b.dataset.checkoutBasket);
    }
    else if (b.dataset.basketShop !== undefined) {
        scanBasketItem(Number(b.dataset.basketShop));
    }
    else if (b.dataset.retryBasket !== undefined) {
        close();
        scanBasketItem(Number(b.dataset.retryBasket));
    }
    else if (b.dataset.recheckItem) {
        const item = state.basket.items.find(i => i.id === b.dataset.recheckItem);
        if (item)
            openCatalog('basket', catalogRecheckCode(item), item.id);
    }
    else if (b.dataset.shoppingReceipt) {
        const receipt = state.shoppingHistory.find(r => r.orderId === b.dataset.shoppingReceipt);
        if (receipt) {
            state.retailReceipt = receipt;
            save();
            go('receipt');
        }
    }
    else if (b.dataset.itemMinus) {
        changeShoppingItem(b.dataset.itemScope, b.dataset.itemMinus, -1);
    }
    else if (b.dataset.itemPlus) {
        changeShoppingItem(b.dataset.itemScope, b.dataset.itemPlus, 1);
    }
    else if (b.dataset.itemRemove) {
        changeShoppingItem(b.dataset.itemScope, b.dataset.itemRemove, 'remove');
    }
    else if (b.dataset.retryKind) {
        const k = b.dataset.retryKind, i = Number(b.dataset.retryIndex);
        close();
        scanCode(k, i);
    }
    else if (b.dataset.nav) {
        close();
        go(b.dataset.nav);
    }
    else if (b.dataset.filter) {
        filter = b.dataset.filter;
        home();
    }
    else if (b.dataset.tab) {
        tripTab = b.dataset.tab;
        trips();
    }
    else if (b.dataset.period) {
        period = b.dataset.period;
        earnings();
    }
    else if (b.dataset.detail)
        details(b.dataset.detail);
    else if (b.dataset.accept)
        accept(b.dataset.accept);
    else if (b.dataset.confirm)
        claim(b.dataset.confirm, b.dataset.confirmStore);
    else if (b.dataset.reject) {
        close();
        state.rejected.push(b.dataset.reject);
        save();
        home();
        toast('Offer declined.');
    }
    else if (b.dataset.dropScan !== undefined && state.active) {
        scanCode('drop', Number(b.dataset.dropScan));
    }
    else if (b.dataset.scan !== undefined && state.active) {
        scanCode('package', Number(b.dataset.scan));
    }
    else if (b.dataset.shop !== undefined && state.active) {
        scanCode('item', Number(b.dataset.shop));
    }
    else if (b.dataset.receipt)
        receipt(b.dataset.receipt);
    else if (b.dataset.action)
        action(b.dataset.action); });
    $('#online-toggle').addEventListener('click', () => { state.online = !state.online; save(); render(); toast(state.online ? 'You’re online.' : 'Offers paused. Your active trip stays available.'); });
    document.addEventListener('input', e => { if (e.target.id === 'basket-tax') {
        const tax = parseMoney(e.target.value);
        if (tax !== null) {
            state.basket.tax = tax;
            save();
            const el = $('#basket-total');
            if (el)
                el.textContent = money(pendingItemCount(state.basket.items) ? null : linesSubtotal(state.basket.items) + tax);
        }
    }
    else if (e.target.id === 'basket-store') {
        state.basket.store = e.target.value.slice(0, 100);
        save();
    }
    else if (e.target.id === 'trip-tax' && state.active?.stage === 'shopping') {
        const tax = parseMoney(e.target.value);
        if (tax !== null) {
            state.active.retailTax = tax;
            save();
        }
    } });
    document.addEventListener('change', e => { if (e.target.dataset?.taxTreatment) {
        const item = state.basket.items.find(i => i.id === e.target.dataset.taxTreatment);
        if (item && ['auto', 'taxable', 'exempt'].includes(e.target.value)) {
            item.taxTreatment = e.target.value;
            save();
            refreshBasketTaxTotals();
        }
        return;
    } if (e.target.id === 'house-confirm' && state.active) {
        state.active.houseConfirmed = e.target.checked;
        save();
        trips();
        return;
    } if (e.target.name === 'handoff' && state.active) {
        state.active.method = e.target.value;
        save();
    } });
    $('#modal-wrap').addEventListener('click', e => { if (e.target === $('#modal-wrap'))
        close(); });
    document.addEventListener('keydown', e => { if ($('#modal-wrap').hidden)
        return; if (e.key === 'Escape') {
        close();
        return;
    } if (e.key === 'Tab') {
        let els = [...$('#modal-wrap').querySelectorAll('button:not(:disabled),input,select,a[href]')].filter(x => x.offsetParent !== null);
        let f = els[0], l = els[els.length - 1];
        if (e.shiftKey && document.activeElement === f) {
            e.preventDefault();
            l.focus();
        }
        else if (!e.shiftKey && document.activeElement === l) {
            e.preventDefault();
            f.focus();
        }
    } });
    window.addEventListener('walmart-store-change', () => { close(); render(); if (state.basket.items.length)
        toast('Shopping location changed. Website items remain in your basket.'); });
    window.StoreSelection?.ready?.().then(() => render()).catch(() => { });
    window.addEventListener('driver-profile-updated', () => { if (screen === 'home')
        render();
    else
        nav(); });
    window.addEventListener('driver-account-action', event => { const a = event.detail?.action; if (a === 'profile-saved')
        return toast('Profile saved.'); if (a === 'account-back')
        return go('home'); if (a === 'signed-in') {
        loadShoppingState();
        return go('home');
    } if (['shopping-history', 'install-app', 'payout', 'trip-help', 'order-lookup', 'identity-status', 'catalog-key', 'open-scanner'].includes(a))
        action(a); });
    document.addEventListener('driver-swipe-complete', event => { const a = event.detail?.action; if (!['start-trip', 'arrive-store', 'start-delivery', 'arrive-customer'].includes(a)) {
        event.preventDefault();
        return;
    } const before = state.active?.stage; action(a); if (before === state.active?.stage)
        event.preventDefault(); });
    document.addEventListener('driver-sheet-dismiss', event => { if (!$('#modal-wrap').hidden)
        close();
    else
        event.preventDefault(); });
    function syncKeyboardInset() { const viewport = window.visualViewport; const inset = viewport ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)) : 0; document.documentElement?.style?.setProperty?.('--keyboard-inset', inset + 'px'); }
    syncKeyboardInset();
    window.visualViewport?.addEventListener?.('resize', syncKeyboardInset);
    window.visualViewport?.addEventListener?.('scroll', syncKeyboardInset);
    window.DriverAccount?.init?.();
    window.addEventListener('resize', fitExitCardShape);
    window.addEventListener('popstate', () => { screen = openingScreen(); render(); });
    render();
    if (window.OrderSync?.ready?.())
        shareOrders();
})();
