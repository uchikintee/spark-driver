/* The local driver profile lives in the current browser only. */
(function (global) {
  'use strict';
  const storageKey = 'driver-kit:profile:v1';
  const sessionKey = 'driver-kit:session:v1';
  const tokenKey = 'driver-kit:sync-token:v1';
  const defaultProfile = Object.freeze({name:'Driver', phone:'', zone:'', vehicle:'', avatar:null});
  const glyphs = {
    chevron:'<path d="m9 5 7 7-7 7"/>',
    camera:'<path d="M3 7h5l2-3h4l2 3h5v14H3z"/><circle cx="12" cy="14" r="4"/>',
    user:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    car:'<path d="m5 8 2-5h10l2 5m-16 4 2-4h14l2 4v7H3zM5 19v3m14-3v3M6 13h2m8 0h2"/>',
    bag:'<path d="M5 7h14l2 14H3L5 7ZM8 8V6a4 4 0 0 1 8 0v2"/>',
    home:'<path d="m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9"/>',
    wallet:'<path d="M21 7H3V3h16v4M3 7v14h18V7M16 11h5v6h-5z"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 5m0 3v.1"/>',
    scan:'<path d="M4 5v4M4 15v4M8 5v14M12 5v14M16 5v14M20 5v4M20 15v4"/>',
    doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M8 12h8M8 16h8"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${glyphs[name]||glyphs.user}</svg>`;
  const mark = '<img class="spark-logo" src="/icons/spark.svg" alt="">';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  let profile = {...defaultProfile}, mounted = null, editor = null, status = 'idle', notice = '';
  try {
    if (global.sessionStorage.getItem(sessionKey) !== '1') {
      global.localStorage.removeItem(sessionKey);
      global.localStorage.removeItem(tokenKey);
    }
  } catch { /* A closed app or a new device has no session to restore. */ }
  function dispatch(name, detail) { global.dispatchEvent(new CustomEvent(name, {detail})); }
  function initials(name) { const words=String(name||'Driver').trim().split(/\s+/); return (words.length>1?words[0][0]+words.at(-1)[0]:words[0].slice(0,1)).toUpperCase(); }
  function avatarMarkup(value=profile, label='Driver profile photo') {
    return value.avatar ? `<img src="${esc(value.avatar)}" alt="${esc(label)}" width="96" height="96">` : `<span aria-hidden="true">${esc(initials(value.name))}</span>`;
  }
  function notify() { if(mounted?.container?.isConnected&&mounted.container.querySelector(mounted.kind==='welcome'?'.driver-welcome':'.driver-account-screen')) mounted.kind==='welcome'?paintWelcome(mounted.container):paintAccount(mounted.container); }
  function unmount(){mounted=null;closeEditor();}
  function actionRow(glyph, title, description, action) {
    return `<button class="driver-account-row" data-driver-action="${esc(action)}" type="button">${icon(glyph)}<span><strong>${esc(title)}</strong>${description?`<small>${esc(description)}</small>`:''}</span>${icon('chevron')}</button>`;
  }
  function safeProfile(value) {
    const clean = (input, max) => typeof input === 'string' ? input.trim().slice(0,max) : '';
    const p = value || {};
    const avatar = typeof p.avatar === 'string' && p.avatar.length < 250000 &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.avatar) ? p.avatar : null;
    return {name:clean(p.name,80)||'Driver', phone:clean(p.phone,30), zone:clean(p.zone,100),
      vehicle:clean(p.vehicle,120), avatar};
  }
  function readLocalProfile() {
    let raw;
    try { raw = global.localStorage.getItem(storageKey); }
    catch {
      notice = 'Browser storage is unavailable. You can still continue with the default profile.';
      status = 'error';
      return;
    }
    try {
      profile = safeProfile(JSON.parse(raw || '{}'));
      notice = '';
      status = 'ready';
    } catch {
      profile = {...defaultProfile};
      status = 'error';
      notice = 'The saved profile could not be read. Save your details again to replace it.';
    }
  }
  function updated() {
    notify();
    dispatch('driver-profile-updated',{profile:{...profile}});
  }
  async function refresh() {
    if (!editor) { readLocalProfile(); updated(); }
    return {...profile};
  }
  function render(container) {
    if (!container) return;
    if (status === 'idle') readLocalProfile();
    mounted={container,kind:'account'};
    paintAccount(container);
  }
  function paintAccount(container) {
    const zone = profile.zone || 'Add your delivery zone';
    container.innerHTML = `<section class="driver-account-screen">
      <header class="spark-account-bar"><span class="spark-account-brand">${mark}<strong>Spark Driver</strong></span>
        <button type="button" class="driver-help-button" data-driver-action="trip-help" aria-label="Account help">${icon('help')}</button>
      </header>
      <div class="spark-account-body">
        <button type="button" class="spark-account-back" data-driver-action="account-back">‹ Back</button>
        <h1>Welcome, <span class="spark-account-name">${esc(profile.name)}</span></h1>
        <button type="button" class="spark-account-zone" data-driver-edit>Zone: ${esc(zone)}</button>
        ${notice?`<div class="driver-account-error" role="alert"><p>${esc(notice)}</p><button type="button" data-driver-retry>Try again</button></div>`:''}
        <h2>Menu</h2>
        <section class="spark-account-menu" aria-label="Menu">
          ${actionRow('user','Personal details','Update your personal information','edit-profile')}
          ${actionRow('wallet','Earnings overview','View earnings saved on this phone','payout')}
          ${actionRow('car','Vehicle','Update the vehicle on this profile','edit-profile')}
          ${actionRow('scan','Scanner','Read an exit pass or item barcode','open-scanner')}
          ${actionRow('bag','Shopping orders','Review baskets and exit passes','shopping-history')}
          ${actionRow('doc','Catalog key','Save the BlueCart key on this server','catalog-key')}
          ${actionRow('home','Home Screen','Add this app to your iPhone','install-app')}
          ${actionRow('doc','Order lookup','Check a saved order','order-lookup')}
          ${actionRow('user','Google Sign-In','Local profile stays on this phone','identity-status')}
          ${actionRow('help','Help','Help and support','trip-help')}
        </section>
        <p class="spark-account-privacy">This profile stays on this phone.</p>
      </div>
    </section>`;
    bindAccount(container);
  }
  function bindAccount(container) {
    container.querySelectorAll('[data-driver-edit]').forEach(button=>button.addEventListener('click',edit));
    container.querySelector('[data-driver-retry]')?.addEventListener('click',refresh);
    container.querySelectorAll('[data-driver-action]').forEach(button=>button.addEventListener('click',()=>{
      const action=button.dataset.driverAction;
      if(action==='edit-profile')edit();else dispatch('driver-account-action',{action});
    }));
  }
  function renderWelcome(container) {
    if (!container) return;
    if (status === 'idle') readLocalProfile();
    mounted={container,kind:'welcome'};
    paintWelcome(container);
  }
  function isSignedIn() {
    try { return global.sessionStorage.getItem(sessionKey) === '1'; }
    catch { return false; }
  }
  async function attemptSignIn(email, password) {
    let ok = false;
    try {
      const response = await global.fetch('/api/auth/login', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({email:String(email || ''), password:String(password || '')})});
      ok = response.ok;
      const body = await response.json().catch(() => ({}));
      if (!ok) notice = 'That name or password does not match.';
      else if (body?.name) {
        if (status === 'idle') readLocalProfile();
        profile = safeProfile({...profile, name: body.name});
        try { global.localStorage.setItem(storageKey, JSON.stringify(profile)); }
        catch { /* The session can still continue if the profile cannot be stored. */ }
        if (typeof body.token === 'string' && body.token) {
          try { global.sessionStorage.setItem(tokenKey, body.token); }
          catch { /* Order sharing asks for the password again if this token cannot be stored. */ }
        }
      }
    } catch {
      notice = 'Could not reach the server. Check your connection and try again.';
    }
    if (!ok) {
      if (mounted?.kind === 'welcome' && mounted.container) paintWelcome(mounted.container);
      return false;
    }
    notice = '';
    try { global.sessionStorage.setItem(sessionKey, '1'); }
    catch { notice = 'This browser could not keep you signed in.'; }
    if (notice) {
      if (mounted?.kind === 'welcome' && mounted.container) paintWelcome(mounted.container);
      return false;
    }
    dispatch('driver-account-action', {action:'signed-in'});
    return true;
  }
  function paintWelcome(container) {
    container.innerHTML = `<section class="driver-welcome">
      <div class="spark-signin-mark">${mark}</div>
      <h1>Sign up or log in to your Spark Driver account</h1>
      <p>Enter your name or email and password.</p>
      <form>
      <label>Name<input data-login-email type="text" autocomplete="username" placeholder="Name or email" autocapitalize="off" spellcheck="false"></label>
      <label>Password<input data-login-password type="password" autocomplete="current-password" placeholder="Password"></label>
      <button class="driver-welcome-continue" type="submit">Continue</button>
      </form>
      <p class="spark-continuing" aria-hidden="true">${esc(profile.name)}</p>
      ${notice?`<p class="driver-welcome-auth-note">${esc(notice)}</p>`:''}
    </section>`;
    container.querySelector('form')?.addEventListener('submit', event => {
      event.preventDefault();
      void attemptSignIn(container.querySelector('[data-login-email]')?.value, container.querySelector('[data-login-password]')?.value);
    });
  }
  function closeEditor(){if(!editor)return;const current=editor;editor=null;current.photoJob++;if(current.dialog.open&&typeof current.dialog.close==='function')current.dialog.close();current.dialog.remove();current.shield?.remove();document.body.style.overflow=current.previousOverflow;if(current.opener?.isConnected)current.opener.focus();}
  function edit(){
    if(status==='idle')readLocalProfile();
    if(editor){editor.dialog.querySelector('[data-driver-close]').focus();return;}
    const dialog=document.createElement('dialog');dialog.className='driver-profile-dialog';dialog.setAttribute('aria-labelledby','driver-edit-title');
    dialog.innerHTML=`<form class="driver-profile-form"><header><button type="button" class="driver-editor-cancel" data-driver-close>Cancel</button><h2 id="driver-edit-title">Edit profile</h2><button type="submit" class="driver-editor-save">Save</button></header><div class="driver-profile-fields"><div class="driver-photo-edit"><div class="driver-avatar driver-avatar-preview" data-driver-preview>${avatarMarkup()}</div><label class="driver-photo-choose">Change photo<input data-driver-photo type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" aria-label="Choose your profile photo"></label><button data-driver-remove type="button" ${profile.avatar?'':'hidden'}>Remove photo</button><small>Photos are cropped to a square.</small></div><label class="driver-profile-field">Full name<input name="name" type="text" value="${esc(profile.name==='Driver'?'':profile.name)}" autocomplete="name" maxlength="80" required placeholder="Your name"></label><label class="driver-profile-field">Phone number<input name="phone" type="tel" value="${esc(profile.phone)}" autocomplete="tel" maxlength="30" placeholder="Phone number"></label><label class="driver-profile-field">Delivery zone<input name="zone" type="text" value="${esc(profile.zone)}" autocomplete="address-level2" maxlength="100" placeholder="City or delivery zone"></label><label class="driver-profile-field">Vehicle<input name="vehicle" type="text" value="${esc(profile.vehicle)}" maxlength="120" placeholder="Make, model and color"></label><p class="driver-profile-status" data-driver-status role="status" aria-live="polite"></p><button type="submit" class="driver-profile-save-bottom">Save changes</button></div></form>`;
    const current={dialog,profile:{...profile},opener:document.activeElement,previousOverflow:document.body.style.overflow,photoJob:0,photoPending:false,busy:false,native:false};editor=current;
    dialog.querySelector('[data-driver-close]').addEventListener('click',closeEditor);
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(!current.busy)closeEditor();});
    dialog.addEventListener('click',event=>{if(event.target===dialog&&!current.busy)closeEditor();});
    dialog.addEventListener('keydown',event=>{if(current.native||event.key!=='Tab')return;const items=[...dialog.querySelectorAll('button:not([disabled]):not([hidden]),input:not([disabled])')];const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}});
    dialog.querySelector('[data-driver-photo]').addEventListener('change',event=>{const file=event.target.files?.[0];event.target.value='';void selectPhoto(file,current);});
    dialog.querySelector('[data-driver-remove]').addEventListener('click',()=>{current.photoJob++;current.photoPending=false;dialog.querySelector('[data-driver-photo]').value='';dialog.querySelectorAll('[type=submit]').forEach(button=>button.disabled=false);current.profile.avatar=null;updatePhoto(current);dialog.querySelector('[data-driver-status]').textContent='Photo removed. Save changes to keep this update.';});
    dialog.querySelector('form').addEventListener('submit',event=>{event.preventDefault();void saveEditor(current)});
    document.body.append(dialog);document.body.style.overflow='hidden';
    if(typeof dialog.showModal==='function'){try{dialog.showModal();current.native=true}catch(_){}}
    if(!current.native){dialog.setAttribute('open','');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.classList.add('driver-dialog-fallback');current.shield=document.createElement('div');current.shield.className='driver-dialog-shield';current.shield.onclick=()=>{if(!current.busy)closeEditor()};document.body.append(current.shield);}
    dialog.querySelectorAll('input').forEach(input=>input.addEventListener('focus',()=>input.scrollIntoView?.({block:'center'})));
    dialog.querySelector('[data-driver-close]').focus();
  }
  function updatePhoto(current){if(editor!==current)return;current.dialog.querySelector('[data-driver-preview]').innerHTML=avatarMarkup(current.profile);current.dialog.querySelector('[data-driver-remove]').hidden=!current.profile.avatar;}
  async function imageFromFile(file){
    if(typeof global.createImageBitmap==='function'){try{return await global.createImageBitmap(file,{imageOrientation:'from-image'})}catch(_){}}
    const url=URL.createObjectURL(file);
    try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('This photo could not be opened. Choose a JPEG, PNG or WebP photo.'));img.src=url;});}
    finally{URL.revokeObjectURL(url);}
  }
  async function selectPhoto(file,current){
    if(!file||editor!==current||current.busy)return;
    const job=++current.photoJob,statusElement=current.dialog.querySelector('[data-driver-status]');
    if(file.size>16*1024*1024){current.photoPending=false;current.dialog.querySelectorAll('[type=submit]').forEach(button=>button.disabled=false);statusElement.textContent='Choose a photo smaller than 16 MB.';return;}
    current.photoPending=true;current.dialog.querySelectorAll('[type=submit]').forEach(button=>button.disabled=true);statusElement.textContent='Preparing your photo…';
    try {
      const img=await imageFromFile(file);
      try {
        if(!img.width||!img.height||img.width>20000||img.height>20000)throw new Error('Choose a smaller photo.');
        const canvas=document.createElement('canvas');canvas.width=384;canvas.height=384;const context=canvas.getContext('2d');
        if(!context)throw new Error('Your browser could not prepare this photo.');
        const side=Math.min(img.width,img.height);context.fillStyle='#fff';context.fillRect(0,0,384,384);context.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,384,384);
        let avatar=canvas.toDataURL('image/jpeg',.84);
        for(const quality of [.7,.55,.4]){if(avatar.length<250000)break;avatar=canvas.toDataURL('image/jpeg',quality);}
        if(avatar.length>=250000)throw new Error('Choose a smaller photo.');
        if(editor!==current||job!==current.photoJob)return;
        current.profile.avatar=avatar;updatePhoto(current);statusElement.textContent='Photo ready. Save changes to update your profile.';
      }finally{img.close?.();}
    }catch(failure){if(editor===current&&job===current.photoJob)statusElement.textContent=failure.message||'This photo could not be opened.';}
    finally{if(editor===current&&job===current.photoJob){current.photoPending=false;current.dialog.querySelectorAll('[type=submit]').forEach(button=>button.disabled=false);}}
  }
  function saveEditor(current) {
    if (editor !== current || current.busy || current.photoPending) return;
    const form = current.dialog.querySelector('form');
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const message = current.dialog.querySelector('[data-driver-status]');
    if (!String(values.get('name') || '').trim()) {
      message.textContent = 'Enter your name before saving.';
      return;
    }
    const draft = safeProfile({name:values.get('name'), phone:values.get('phone'),
      zone:values.get('zone'), vehicle:values.get('vehicle'), avatar:current.profile.avatar});
    current.busy = true;
    try { global.localStorage.setItem(storageKey,JSON.stringify(draft)); }
    catch {
      current.busy = false;
      message.textContent = 'Could not save your profile. Allow browser storage or free up space, then try again.';
      return;
    }
    profile = draft;
    status = 'ready';
    notice = '';
    closeEditor();
    updated();
    dispatch('driver-account-action',{action:'profile-saved'});
  }
  global.addEventListener?.('storage', event => {
    if (event.key === storageKey || event.key === null) void refresh();
  });
  global.DriverAccount = Object.freeze({
    init:()=>status === 'idle' ? refresh() : Promise.resolve({...profile}),
    refresh,render,renderWelcome,unmount,isSignedIn,signIn:attemptSignIn,getProfile:()=>{ if (status === 'idle') readLocalProfile(); return {...profile}; },getStatus:()=>status,
    edit,close:closeEditor
  });
})(window);
