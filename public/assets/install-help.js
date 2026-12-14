/* Home Screen installation help only. No service worker, authentication or storage changes. */
(function (global) {
  'use strict';
  let current = null;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  function cleanLink() {
    try {
      const origin = new URL(global.location.origin);
      return /^https?:$/.test(origin.protocol) ? new URL('/?screen=home', origin.origin).href : '';
    } catch (_) { return ''; }
  }
  function standalone() {
    return global.navigator?.standalone === true || global.matchMedia?.('(display-mode: standalone)')?.matches === true;
  }
  function close() {
    if (!current) return;
    const instance = current; current = null;
    if (instance.native && instance.dialog.open) instance.dialog.close();
    instance.dialog.remove(); instance.shield?.remove();
    document.body.style.overflow = instance.previousOverflow;
    if (instance.opener && document.contains(instance.opener)) instance.opener.focus?.();
  }
  async function copyLink(instance) {
    if (current !== instance || !instance.link) return;
    const button = instance.dialog.querySelector('[data-si-copy]');
    const status = instance.dialog.querySelector('[data-si-status]');
    button.disabled = true;
    try {
      if (typeof global.navigator?.clipboard?.writeText !== 'function') throw new Error('Clipboard unavailable');
      await global.navigator.clipboard.writeText(instance.link);
      if (current === instance) status.textContent = 'App link copied.';
    } catch (_) {
      if (current !== instance) return;
      const field = instance.dialog.querySelector('[data-si-link]');
      field.focus(); field.select(); field.setSelectionRange?.(0, instance.link.length);
      status.textContent = 'Select and copy the app link below.';
    } finally {
      if (current === instance) button.disabled = false;
    }
  }
  function open() {
    if (current) { current.dialog.querySelector('[data-si-close]').focus(); return {close}; }
    const dialog = document.createElement('dialog');
    dialog.className = 'dk-install-dialog';
    dialog.setAttribute('aria-labelledby', 'dk-install-title');
    dialog.setAttribute('aria-describedby', 'dk-install-intro');
    const link = cleanLink(), installed = standalone();
    const phone = /iPhone|iPad|iPod/i.test(global.navigator?.userAgent || '');
    const introduction = installed ? 'Spark Driver is already open as a Home Screen web app.' : phone ? 'Add Spark Driver to your Home Screen, then open it from its app icon.' : 'On your iPhone, open this app link in Safari, then follow these steps.';
    dialog.innerHTML = `<header class="dk-install-head"><img src="/icons/driver-180.png" width="72" height="72" alt=""><div><h2 id="dk-install-title">Add Spark Driver to iPhone</h2><p>Spark Driver</p></div><button class="dk-install-close" type="button" data-si-close aria-label="Close installation help">×</button></header><div class="dk-install-body"><p class="dk-install-intro" id="dk-install-intro">${esc(introduction)}</p>${installed ? '<p class="dk-install-installed" role="status">Already open as a web app</p>' : ''}<ol class="dk-install-steps"><li><strong>Open this app in Safari.</strong><span>Use Safari on the iPhone where you want the icon.</span></li><li><strong>Tap Share.</strong><span>If needed, tap More, then Share.</span></li><li><strong>Choose Add to Home Screen.</strong></li><li><strong>Turn on Open as Web App.</strong></li><li><strong>Tap Add.</strong><span>Open Spark Driver from its new Home Screen icon.</span></li></ol><div class="dk-install-link"><label for="dk-install-link">App link</label><input id="dk-install-link" data-si-link type="text" value="${esc(link)}" readonly autocapitalize="none" autocomplete="off" spellcheck="false"><button class="dk-install-primary" data-si-copy type="button" ${link ? '' : 'disabled'}>Copy app link</button><p class="dk-install-status" data-si-status role="status" aria-live="polite">${link ? '' : 'Open the app from its website address to copy its link.'}</p></div><p class="dk-install-note">Saved orders and profile details stay in the browser where you created them.</p><a class="dk-install-apple" href="https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26" target="_blank" rel="noopener noreferrer">Apple’s Home Screen instructions</a></div>`;
    const instance = {dialog, link, native:false, shield:null, opener:document.activeElement, previousOverflow:document.body.style.overflow};
    current = instance;
    dialog.querySelector('[data-si-close]').onclick = close;
    dialog.querySelector('[data-si-copy]').onclick = () => copyLink(instance);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (instance.native || event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button:not([disabled]), input, a[href]')];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
    document.body.append(dialog); document.body.style.overflow = 'hidden';
    if (typeof dialog.showModal === 'function') {
      try { dialog.showModal(); instance.native = true; }
      catch (_) { /* The accessible fixed overlay below also works without native dialogs. */ }
    }
    if (!instance.native) {
      dialog.setAttribute('open', ''); dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
      dialog.classList.add('dk-install-fallback');
      instance.shield=document.createElement('div');instance.shield.className='dk-install-shield';instance.shield.setAttribute('aria-hidden','true');instance.shield.onclick=close;document.body.append(instance.shield);
    }
    dialog.querySelector('[data-si-close]').focus();
    return {close};
  }
  if (!document.getElementById('dk-install-style')) {
    const style = document.createElement('style'); style.id = 'dk-install-style';
    style.textContent = `.dk-install-dialog{box-sizing:border-box;padding:0;border:0;border-radius:24px;width:min(94vw,540px);max-height:92dvh;overflow:auto;background:#fff;color:#16233b;box-shadow:0 28px 90px #071a3f66;font:16px/1.5 system-ui,-apple-system,BlinkMacSystemFont,sans-serif}.dk-install-dialog::backdrop{background:#071a3f99;backdrop-filter:blur(4px)}.dk-install-head{display:flex;align-items:center;gap:15px;padding:23px 24px;border-bottom:1px solid #e2e9f2}.dk-install-head img{border-radius:17px;flex:none}.dk-install-head div{flex:1;min-width:0}.dk-install-head h2{margin:0;font-size:23px;line-height:1.15;letter-spacing:-.4px}.dk-install-head p{margin:7px 0 0;color:#607088;font-size:14px}.dk-install-close{border:0;border-radius:50%;width:40px;height:40px;flex:none;background:#eff3f9;color:#254164;font:26px system-ui;cursor:pointer}.dk-install-body{padding:22px 24px}.dk-install-intro{margin:0;color:#485c78;font-size:16px}.dk-install-installed{background:#eaf7ee;color:#24643c;border-radius:9px;padding:10px 12px;font-size:14px;font-weight:650}.dk-install-steps{padding:0;list-style:none;counter-reset:install;display:grid;gap:16px;margin:24px 0}.dk-install-steps li{counter-increment:install;position:relative;padding-left:44px;min-height:31px}.dk-install-steps li:before{content:counter(install);position:absolute;left:0;top:0;width:30px;height:30px;border-radius:50%;background:#e8f0ff;color:#0053e2;display:grid;place-items:center;font-weight:750;font-size:14px}.dk-install-steps strong{display:block;font-size:15px;font-weight:700}.dk-install-steps span{display:block;font-size:14px;color:#607088;margin-top:4px}.dk-install-link{border-top:1px solid #e2e9f2;padding-top:18px}.dk-install-link label{display:block;font-size:13px;font-weight:700;margin-bottom:8px}.dk-install-link input{box-sizing:border-box;width:100%;border:1px solid #ccd7e5;border-radius:10px;padding:11px;font:14px/1.4 ui-monospace,SFMono-Regular,monospace;color:#284264;background:#f8faff;min-height:44px}.dk-install-primary{width:100%;border:0;border-radius:11px;padding:12px 16px;min-height:48px;margin-top:12px;background:#0053e2;color:#fff;font:700 16px system-ui;cursor:pointer}.dk-install-primary:disabled{opacity:.5;cursor:default}.dk-install-status{min-height:20px;margin:9px 0 0;font-size:13px;color:#285d93}.dk-install-note{border-radius:10px;background:#f3f6fa;padding:12px;font-size:13px;line-height:1.6;color:#52647b;margin:18px 0 10px}.dk-install-apple{display:inline-block;min-height:32px;padding-top:6px;font-size:13px;color:#0053e2;text-underline-offset:3px}.dk-install-dialog :focus-visible{outline:3px solid #75a4ff;outline-offset:3px}.dk-install-shield{position:fixed;inset:0;z-index:2147482999;background:#071a3f99}.dk-install-fallback{position:fixed;z-index:2147483000;inset:4vh 0 auto;margin:0 auto;display:block;box-shadow:0 28px 90px #071a3f66}@media(max-width:380px){.dk-install-head{padding:18px;gap:11px}.dk-install-head img{width:58px;height:58px;border-radius:14px}.dk-install-head h2{font-size:20px}.dk-install-body{padding:19px}.dk-install-close{width:36px;height:36px}}`;
    document.head.append(style);
  }
  global.AppInstall = Object.freeze({open, close, version:'1.0.0'});
})(window);
