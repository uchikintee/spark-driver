/* Browser barcode scanner. Camera and photo images never leave this device. */
(() => {
  'use strict';
  const assets = new URL('.', document.currentScript.src);
  let active = null, libraryPromise;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    torch: '<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>',
    photo: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h1m4 0h1m4 0h1M6 13h1m4 0h1m4 0h1M7 16h10"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  let scanAudio;
  function unlockScanAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      scanAudio = scanAudio || new Ctx();
      if (scanAudio.state === 'suspended') scanAudio.resume?.();
    } catch {}
  }
  function scanBeep() {
    try {
      unlockScanAudio();
      const ctx = scanAudio;
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1650, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
  }
  function makeReader(zxing) {
    const hints = new Map([[3, true]]);
    return new zxing.BrowserMultiFormatReader(hints, 80);
  }
  function loadReader() {
    if (window.ZXingBrowser) return Promise.resolve(window.ZXingBrowser);
    if (!libraryPromise) libraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('zxing-browser.min.js', assets).href;
      script.onload = () => {
        if (window.ZXingBrowser) resolve(window.ZXingBrowser);
        else { libraryPromise = null; reject(new Error('Scanner could not load. Use manual entry.')); }
      };
      script.onerror = () => { libraryPromise = null; reject(new Error('Scanner could not load. Use manual entry.')); };
      document.head.append(script);
    });
    return libraryPromise;
  }
  const style = document.createElement('style');
  style.textContent = `
.cg-scanner{position:fixed;inset:0;margin:0;border:0;border-radius:0;padding:0;width:100vw;max-width:none;height:100vh;height:100dvh;max-height:none;overflow:hidden;color:#fff;background:#07172b;font:16px/1.4 system-ui,-apple-system,sans-serif;box-sizing:border-box}.cg-scanner::backdrop{background:#07172b}.cg-scanner *{box-sizing:border-box}.cg-viewport{position:absolute;inset:0;overflow:hidden;background:radial-gradient(ellipse at center,#263c50,#07172b 80%)}.cg-viewport video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cg-scan-frame{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);width:min(88vw,440px);height:168px;min-height:140px;box-shadow:0 0 0 100vmax #020a145e;pointer-events:none}.cg-scan-line{position:absolute;left:6%;right:6%;height:2px;background:#ff3b30;box-shadow:0 0 10px #ff3b30;opacity:1;animation:cg-scan-line 1.6s ease-in-out infinite}@keyframes cg-scan-line{0%,100%{top:14%}50%{top:82%}}@media(prefers-reduced-motion:reduce){.cg-scan-line{animation:none;top:48%}}.cg-scan-frame span{position:absolute;width:30px;height:30px;border-color:#fff;border-style:solid;border-width:0;filter:drop-shadow(0 1px 2px #0003)}.cg-scan-frame span:nth-child(1){top:0;left:0;border-top-width:3px;border-left-width:3px}.cg-scan-frame span:nth-child(2){top:0;right:0;border-top-width:3px;border-right-width:3px}.cg-scan-frame span:nth-child(3){bottom:0;left:0;border-bottom-width:3px;border-left-width:3px}.cg-scan-frame span:nth-child(4){bottom:0;right:0;border-bottom-width:3px;border-right-width:3px}.cg-scan-top{position:absolute;top:0;left:0;right:0;padding:calc(16px + env(safe-area-inset-top,0px)) 18px 24px;display:flex;justify-content:space-between;align-items:center;z-index:2;background:linear-gradient(#020a146b,transparent)}.cg-scanner button,.cg-scanner input,.cg-upload{font:inherit;min-height:44px}.cg-scan-icon{display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:#09213b80;color:#fff;cursor:pointer;backdrop-filter:blur(10px)}.cg-scan-icon[data-torch]{margin-left:auto}.cg-scan-icon svg{width:28px;height:28px}.cg-scan-icon[aria-pressed=true]{background:#fff;color:#102b47}.cg-scan-top-label{position:absolute;left:50%;transform:translateX(-50%);font-size:13px;font-weight:650;letter-spacing:.02em;color:#ffffffbf;max-width:65%;text-align:center}.cg-scan-content{position:absolute;z-index:2;left:50%;bottom:0;transform:translateX(-50%);width:min(100%,520px);padding:12px 18px calc(16px + env(safe-area-inset-bottom,0px));max-height:60dvh;overflow:auto;overscroll-behavior:contain;background:linear-gradient(transparent,#06162ce8 35%)}.cg-scan-prompt{text-align:center;background:#09213cdd;border:1px solid #ffffff0a;border-radius:15px;padding:14px 18px;backdrop-filter:blur(16px)}.cg-scan-prompt h2{font-size:17px;line-height:1.3;margin:0 0 4px;font-weight:700}.cg-scan-prompt p{font-size:13px;line-height:1.4;margin:0;color:#e3edf8}.cg-status{min-height:19px;text-align:center;font-size:12px;line-height:1.4;color:#d6e4f1;margin:10px 3px}.cg-scan-buttons{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap}.cg-scanner .cg-primary{flex:1 0 100%;border:0;border-radius:12px;background:#fff;color:#0c2d4e;padding:11px 16px;font-weight:750;cursor:pointer}.cg-scanner[data-camera-state=running] .cg-primary{flex:1 0 auto;background:#ffffff16;border:1px solid #ffffff30;color:#fff;font-size:13px}.cg-upload,.cg-manual-toggle{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid #ffffff30;border-radius:12px;padding:10px 12px;color:#fff;background:#ffffff12;cursor:pointer;font-size:13px;white-space:nowrap}.cg-upload svg,.cg-manual-toggle svg{width:19px;height:19px;flex:none}.cg-upload:focus-within{outline:3px solid #8bc7ff;outline-offset:3px}.cg-upload{position:relative}.cg-upload input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;cursor:pointer}.cg-native-shot{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;opacity:0}.cg-manual-panel{padding-top:12px}.cg-manual{display:flex;gap:8px;margin:0}.cg-manual input{width:100%;min-width:0;border:1px solid #cbd3dc;border-radius:11px;padding:11px;color:#17212e;background:#fff}.cg-manual button{border:0;border-radius:11px;background:#fff;color:#102b47;padding:10px 17px;font-weight:700;cursor:pointer}.cg-samples{border-top:1px solid #ffffff26;margin-top:12px}.cg-samples summary{min-height:44px;cursor:pointer;font-size:13px;font-weight:700;display:flex;align-items:center}.cg-samples-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.cg-samples-grid button{padding:10px;text-align:left;background:#ffffff14;color:#fff;border:1px solid #ffffff30;border-radius:10px;font-size:13px;cursor:pointer}.cg-samples-grid small{display:block;color:#d6e4f1;font-size:11px;margin-top:3px}.cg-demo-code-page{display:block;margin-top:12px;color:#d8ebff;font-size:12px;text-align:center}.cg-scanner :focus-visible{outline:3px solid #8bc7ff;outline-offset:3px}.cg-scanner button:disabled{opacity:.5;cursor:wait}.cg-scanner .cg-note{font-size:11px;color:#becfe0;text-align:center;margin:10px 0 0}.cg-live-help{font-size:13px;line-height:1.45;color:#e7f1fb;text-align:center;margin:8px 0 0}.cg-live-help a{color:#9fd0ff;font-weight:700}.cg-scanner [hidden]{display:none!important}.cg-scan-description{font-size:12px;color:#d6e4f1;text-align:center;margin:8px 0 0}.cg-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(max-width:360px){.cg-scan-content{padding-left:12px;padding-right:12px}.cg-upload,.cg-manual-toggle{padding:9px 8px;font-size:12px}.cg-scan-frame{top:36%;height:150px}}@media(max-height:600px) and (min-width:640px){.cg-scan-content{left:auto;right:8px;transform:none;width:min(45%,430px);max-height:calc(100dvh - 80px)}.cg-scan-frame{left:27%;top:52%;width:35vw;height:62dvh;min-height:100px}}@media(prefers-reduced-motion:reduce){.cg-scanner *{scroll-behavior:auto}.cg-accepted-mark{animation:none}}
.cg-accepted{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:calc(24px + env(safe-area-inset-top,0px)) 24px calc(24px + env(safe-area-inset-bottom,0px));background:#061b37;text-align:center}
.cg-accepted-mark{width:96px;height:96px;border-radius:50%;background:#157453;display:grid;place-items:center;animation:cg-accepted-pop .42s ease}
.cg-accepted-mark svg{width:48px;height:48px;stroke:#fff;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.cg-accepted h2{margin:0;font-size:30px;line-height:1.2;letter-spacing:-.4px}
.cg-accepted p{margin:0;max-width:280px;font-size:18px;line-height:1.4;color:#d7e6f6}
.cg-accepted-continue{min-height:52px;min-width:180px;padding:12px 22px;border:0;border-radius:999px;background:#fff;color:#061b37;font-weight:750;cursor:pointer}
.cg-accepted-still .cg-accepted-mark{animation:none}
@keyframes cg-accepted-pop{from{transform:scale(.72);opacity:.35}to{transform:scale(1);opacity:1}}
.cg-scanner-hud[data-camera-state=running] .cg-scan-buttons,.cg-scanner-hud[data-camera-state=running] .cg-note,.cg-scanner-hud[data-camera-state=running] .cg-scan-description,.cg-scanner-hud[data-camera-state=running] .cg-status,.cg-scanner-hud[data-camera-state=running] .cg-demo-code-page,.cg-scanner-hud[data-camera-state=running] .cg-scan-top-label{display:none}
.cg-scanner-hud .cg-scan-frame{width:72%;height:auto;aspect-ratio:4/4.65;top:46%}
.cg-scanner-hud .cg-scan-frame::after{content:"";position:absolute;left:50%;bottom:13%;width:11px;height:11px;border-radius:50%;background:#fff;transform:translateX(-50%);box-shadow:0 0 0 1px #0003}
.cg-scanner-hud[data-camera-state=running] .cg-scan-content{background:transparent;max-height:none;overflow:visible;pointer-events:none;padding:0}
.cg-scanner-hud[data-camera-state=running] .cg-scan-prompt{position:absolute;left:16px;right:16px;bottom:max(20px,env(safe-area-inset-bottom,0px));background:#041e42c7;border:0;border-radius:12px;text-align:center}
.cg-scanner-hud.cg-scan-flash .cg-viewport::after{content:"";position:absolute;inset:0;background:#1a7f37ad;z-index:4;pointer-events:none}
`;
  document.head.append(style);

  function releaseVideo(video) {
    const stream = video?.srcObject;
    try { stream?.getTracks?.().forEach(track => track.stop()); } catch {}
    if (!video) return;
    try { video.pause?.(); } catch {}
    video.srcObject = null;
    video.removeAttribute?.('src');
    try { video.load?.(); } catch {}
  }
  function stop(ctx) {
    if (!ctx) return;
    if (ctx.lookTimer) { clearInterval(ctx.lookTimer); ctx.lookTimer = null; }
    if (ctx.gapTimer) { clearInterval(ctx.gapTimer); ctx.gapTimer = null; }
    ctx.cameraJob++;
    const controls = ctx.controls;
    ctx.controls = null;
    try { controls?.stop(); } catch {}
    releaseVideo(ctx.video);
    ctx.running = false;
    ctx.torchOn = false;
    ctx.torchTrack = null;
    ctx.torchControl = null;
    if (ctx.torch) { ctx.torch.hidden = true; ctx.torch.disabled = false; ctx.torch.setAttribute('aria-pressed', 'false'); ctx.torch.setAttribute('aria-label', 'Turn on flashlight'); }
    ctx.dialog.setAttribute('data-camera-state', 'idle');
  }
  function close() {
    if (!active) return;
    const ctx = active;
    active = null;
    clearTimeout(ctx.acceptedTimer);
    ctx.photoJob++;
    stop(ctx);
    ctx.dialog.close();
    ctx.dialog.remove();
    if (document.body.style) document.body.style.overflow = ctx.oldOverflow;
    ctx.opener?.focus?.();
    document.removeEventListener('visibilitychange', ctx.onVisibility);
    window.removeEventListener('pagehide', ctx.onHide);
  }
// Photo-only fallback: the full image first, then overlapping half-size regions.
// Crops stay in memory; the selected file is never changed or uploaded.
async function decodePhoto(reader,image,isCurrent,report){
 const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
 if(!width||!height)throw new Error('This image could not be read.');
 const canvas=document.createElement('canvas');
 const yieldToUI=()=>new Promise(resolve=>setTimeout(resolve,0));
 const tryRegion=(left,top,w,h)=>{
  const longest=Math.max(w,h);
  const scale=longest<900?900/longest:Math.min(1,2560/longest);
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw new Error('Image scanning is unavailable in this browser.');
  ctx.drawImage(image,left,top,w,h,0,0,canvas.width,canvas.height);
  try{return reader.decodeFromCanvas(canvas)}catch{return null}
 };
 try{
  if(!isCurrent())return null;
  let result=tryRegion(0,0,width,height);if(result)return result;
  const tileWidth=Math.max(1,Math.floor(width/2)),tileHeight=Math.max(1,Math.floor(height/2));
  const xs=[0,Math.floor((width-tileWidth)/2),width-tileWidth];
  const ys=[0,Math.floor((height-tileHeight)/2),height-tileHeight];
  let attempt=0;
  for(const top of ys)for(const left of xs){
   await yieldToUI();if(!isCurrent())return null;
   if(report)report('Looking more closely… '+(++attempt)+' of 9');
   result=tryRegion(left,top,tileWidth,tileHeight);if(result)return result;
  }
  const bandHeight=Math.max(1,Math.floor(height*0.22));
  for(const center of [0.32,0.46,0.58,0.72]){
   await yieldToUI();if(!isCurrent())return null;
   if(report)report('Reading the barcode strip…');
   const top=Math.max(0,Math.min(height-bandHeight,Math.floor(height*center-bandHeight/2)));
   result=tryRegion(0,top,width,bandHeight);if(result)return result;
  }
  const cropWidth=Math.max(1,Math.floor(width*0.9)),cropHeight=Math.max(1,Math.floor(height*0.42));
  const cropLeft=Math.floor((width-cropWidth)/2);
  for(const center of [0.38,0.5,0.62]){
   await yieldToUI();if(!isCurrent())return null;
   if(report)report('Reading the barcode in the frame…');
   const top=Math.max(0,Math.min(height-cropHeight,Math.floor(height*center-cropHeight/2)));
   result=tryRegion(cropLeft,top,cropWidth,cropHeight);if(result)return result;
  }
  await yieldToUI();if(!isCurrent())return null;
  if(report)report('Turning the photo to read the barcode…');
  const fit=Math.min(1,1600/Math.max(width,height));
  const drawnWidth=Math.max(1,Math.round(width*fit)),drawnHeight=Math.max(1,Math.round(height*fit));
  canvas.width=drawnHeight;canvas.height=drawnWidth;
  const turned=canvas.getContext('2d',{willReadFrequently:true});
  if(turned){
   turned.translate(canvas.width,0);turned.rotate(Math.PI/2);turned.drawImage(image,0,0,drawnWidth,drawnHeight);
   try{result=reader.decodeFromCanvas(canvas)}catch{result=null}
   if(result)return result;
  }
  const paint=(scale,mode)=>{
   const longest=Math.max(width,height);
   const factor=Math.min(scale,2400/longest);
   const w=Math.max(1,Math.round(width*factor)),h=Math.max(1,Math.round(height*factor));
   canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   if(!ctx)return null;
   ctx.imageSmoothingEnabled=false;
   ctx.drawImage(image,0,0,w,h);
   if(mode){
    const frame=ctx.getImageData(0,0,w,h),data=frame.data;
    for(let i=0;i<data.length;i+=4){
     let tone=(data[i]*3+data[i+1]*6+data[i+2])/10;
     if(mode==='invert')tone=255-tone;
     const bit=tone<150?0:255;
     data[i]=data[i+1]=data[i+2]=bit;
    }
    ctx.putImageData(frame,0,0);
   }
   try{return reader.decodeFromCanvas(canvas)}catch{return null}
  };
  for(const scale of [2,3])for(const mode of ['threshold','invert','']){
   await yieldToUI();if(!isCurrent())return null;
   if(report)report('Reading the numbers in the photo…');
   result=paint(scale,mode);if(result)return result;
  }
  return null;
 }finally{canvas.width=0;canvas.height=0}
}
async function readImage(file){
 const zxing=await loadReader();
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise((resolve,reject)=>{
   const picture=new Image();
   picture.onload=()=>resolve(picture);
   picture.onerror=()=>reject(new Error('This image could not be read.'));
   picture.src=url;
  });
  const result=await decodePhoto(makeReader(zxing),image,()=>true);
  return result?String(result.getText()??'').trim():'';
 }finally{URL.revokeObjectURL(url)}
}
  function open(options = {}) {
    close();
    const dialog = document.createElement('dialog');
    dialog.className = options.hud === true ? 'cg-scanner cg-scanner-hud' : 'cg-scanner';
    dialog.setAttribute('aria-labelledby', 'cg-scanner-title');
    dialog.setAttribute('aria-describedby', 'cg-scanner-prompt');
    dialog.setAttribute('data-camera-state', 'idle');
    const samples = options.sampleCodes || [];
    const title = options.title || 'Scan a barcode';
    const itemName = options.itemName || title;
    const prompt = options.scanPrompt || 'Position the barcode inside the frame';
    dialog.innerHTML = `
<div class="cg-viewport"><video muted playsinline aria-label="Barcode camera preview"></video><div class="cg-scan-frame" aria-hidden="true"><span></span><span></span><span></span><span></span><i class="cg-scan-line"></i></div></div>
<header class="cg-scan-top"><button type="button" class="cg-scan-icon" data-close aria-label="Close barcode scanner">${icon('close')}</button><span class="cg-scan-top-label">${esc(title)}</span><button type="button" class="cg-scan-icon" data-torch aria-label="Turn on flashlight" aria-pressed="false" hidden>${icon('torch')}</button></header>
<div class="cg-scan-content"><div class="cg-scan-prompt"><h2 id="cg-scanner-title">${esc(itemName)}</h2><p id="cg-scanner-prompt">${esc(prompt)}</p></div>
${options.description ? `<p class="cg-scan-description">${esc(options.description)}</p>` : ''}
<div class="cg-status" role="status" aria-live="polite">Camera starts only when you choose.</div>
<div class="cg-scan-buttons"><button type="button" class="cg-primary" data-camera>Start camera</button><label class="cg-upload">${icon('photo')}<span>Photos</span><input type="file" accept="image/*" aria-label="Choose a saved barcode photo"></label><button type="button" class="cg-manual-toggle" data-manual aria-expanded="false" aria-controls="cg-scanner-manual">${icon('keyboard')}Enter code</button><input class="cg-native-shot" data-native-camera type="file" accept="image/*" capture="environment" tabindex="-1" aria-label="Open iPhone camera"></div>
<div id="cg-scanner-manual" class="cg-manual-panel" hidden><form class="cg-manual"><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${esc(options.inputLabel || 'Enter barcode')}" placeholder="${esc(options.inputLabel || 'Enter barcode')}"><button type="submit">Use code</button></form></div>
${samples.length ? `<details class="cg-samples"><summary>Select a barcode</summary><div class="cg-samples-grid">${samples.map((sample, i) => `<button type="button" data-sample="${i}">${esc(sample.label)}<small>${esc(sample.value)}</small></button>`).join('')}</div></details>` : ''}
${options.showBarcodeSheet === false ? '' : `<a class="cg-demo-code-page" href="${new URL('barcodes.html', assets).href}" target="_blank" rel="noopener">Open barcode sheet</a>`}<p class="cg-note">Camera images stay on your device.</p></div>
${options.acceptedNotice ? `<div class="cg-accepted" role="status"><div class="cg-accepted-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg></div><h2>${esc(String(options.acceptedNotice).trim().slice(0, 80))}</h2><p>${esc(prompt)}</p><button type="button" class="cg-accepted-continue" data-accepted-continue>Continue</button></div>` : ''}`;
    const ctx = {
      dialog, opener: document.activeElement, video: dialog.querySelector('video'),
      torch: dialog.querySelector('[data-torch]'), controls: null, running: false,
      photoJob: 0, cameraJob: 0, delivered: false, validating: false, validationMessage: '', unread: false, oldOverflow: document.body.style?.overflow || ''
    };
    active = ctx;
    unlockScanAudio();
    if (options.passWithoutBarcode === true && typeof options.onPassTap === 'function') {
      dialog.addEventListener('click', event => {
        if (active !== ctx || event.target.closest('[data-close],[data-torch],button,a,input,label')) return;
        scanBeep();
        options.onPassTap();
      });
    }
    const status = dialog.querySelector('.cg-status');
    const camera = dialog.querySelector('[data-camera]');
    const manual = dialog.querySelector('[data-manual]');
    const manualPanel = dialog.querySelector('.cg-manual-panel');
    const codeInput = dialog.querySelector('input[type=text]');
    const show = message => { if (active === ctx && status.textContent !== message) status.textContent = message; };
    const hideManual = () => { manualPanel.hidden = true; manual.setAttribute('aria-expanded', 'false'); };
    const succeed = (value, isCurrent = () => true, acceptedControls) => {
      if (active !== ctx || ctx.delivered || ctx.validating || !isCurrent()) return false;
      const normalized = String(value ?? '').trim();
      if (!normalized) { show('Enter or scan a barcode first.'); return false; }
      const cameraJob = ctx.cameraJob, photoJob = ctx.photoJob;
      if (options.validateScan !== undefined) {
        let verdict;
        ctx.validating = true;
        try {
          verdict = typeof options.validateScan === 'function' ? options.validateScan(normalized) : false;
          // Validation is deliberately synchronous. An accidental async return
          // cannot accept a code later, or leave a rejected Promise unhandled.
          if (verdict && typeof verdict.then === 'function') Promise.resolve(verdict).catch(() => {});
        } catch { verdict = false; }
        finally { ctx.validating = false; }
        if (active !== ctx || ctx.delivered || ctx.cameraJob !== cameraJob || ctx.photoJob !== photoJob || !isCurrent()) return false;
        if (verdict !== true) {
          ctx.validationMessage = typeof verdict === 'string' && verdict.trim()
            ? verdict.trim() : 'This code could not be accepted. Check the item and scan again.';
          show(ctx.validationMessage);
          return false;
        }
      }
      if (options.continuous === true) {
        const now = Date.now();
        if (ctx.waitForGap) { ctx.lastSeen = now; return false; }
        if (ctx.accepting) return false;
        ctx.accepting = true;
        let keep = false;
        try { keep = options.onScan?.(normalized); }
        catch { keep = false; }
        finally { ctx.accepting = false; }
        if (active !== ctx || !isCurrent()) return false;
        scanBeep();
        if (keep === false) { close(); return true; }
        ctx.waitForGap = true;
        ctx.lastSeen = Date.now();
        if (!ctx.gapTimer && typeof setInterval === 'function') {
          ctx.gapTimer = setInterval(() => {
            if (active !== ctx || !ctx.waitForGap) return;
            if (Date.now() - (ctx.lastSeen || 0) > 900) ctx.waitForGap = false;
          }, 200);
        }
        const prompt = dialog.querySelector('#cg-scanner-prompt');
        const title = dialog.querySelector('#cg-scanner-title');
        const nextTitle = keep && typeof keep === 'object' ? String(keep.title || '').trim() : '';
        const nextPrompt = keep && typeof keep === 'object' ? String(keep.prompt || '').trim() : (typeof keep === 'string' && keep.trim() ? keep.trim() : 'That item is scanned. Move to the next item.');
        if (title) title.textContent = nextTitle || nextPrompt;
        if (prompt) prompt.textContent = nextPrompt;
        dialog.classList.add('cg-scan-flash');
        if (typeof setTimeout === 'function') setTimeout(() => { if (active === ctx) dialog.classList.remove('cg-scan-flash'); }, 280);
        if (!liveCameraAvailable()) camera.textContent = 'Scan this item';
        show(nextPrompt);
        return true;
      }
      ctx.delivered = true;
      scanBeep();
      const callback = options.onScan;
      // Camera callbacks may arrive before decodeFromConstraints resolves.
      // Stop those controls only after the caller has accepted this value.
      if (acceptedControls && acceptedControls !== ctx.controls) {
        try { acceptedControls.stop(); } catch {}
      }
      close();
      if (typeof callback === 'function') callback(normalized);
      return true;
    };
    const pauseCamera = () => {
      if (active !== ctx) return;
      ctx.photoJob++;
      stop(ctx);
      ctx.validationMessage = '';
      camera.disabled = false;
      camera.textContent = 'Restart camera';
      show('Camera paused. Tap Restart camera to continue.');
    };
    ctx.onHide = pauseCamera;
    ctx.onVisibility = () => { if (document.hidden) pauseCamera(); };
    document.addEventListener('visibilitychange', ctx.onVisibility);
    window.addEventListener('pagehide', ctx.onHide);
    const closeThis = () => { if (active === ctx) close(); };
    const giveUp = () => {
      if (active !== ctx || ctx.delivered || ctx.unread || typeof options.onUnread !== 'function') return false;
      ctx.unread = true;
      const callback = options.onUnread;
      close();
      callback();
      return true;
    };
    dialog.querySelector('[data-close]').onclick = closeThis;
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeThis(); });
    dialog.querySelector('form').onsubmit = event => { event.preventDefault(); succeed(codeInput.value); };
    dialog.querySelectorAll('[data-sample]').forEach(button => button.onclick = () => succeed(samples[Number(button.dataset.sample)].value));
    manual.onclick = () => {
      if (active !== ctx) return;
      ctx.photoJob++;
      stop(ctx);
      ctx.validationMessage = '';
      camera.disabled = false;
      camera.textContent = 'Start camera';
      manualPanel.hidden = false;
      manual.setAttribute('aria-expanded', 'true');
      show('Enter the code exactly as printed.');
      codeInput.focus();
    };
    ctx.torch.onclick = async () => {
      if (active !== ctx || !ctx.running || ctx.torch.disabled) return;
      const job = ctx.cameraJob, next = !ctx.torchOn;
      ctx.torch.disabled = true;
      try {
        if (ctx.torchTrack) await ctx.torchTrack.applyConstraints({ advanced: [{ torch: next }] });
        else if (ctx.torchControl) await ctx.torchControl();
        else return;
        if (active !== ctx || ctx.cameraJob !== job) return;
        ctx.torchOn = next;
        ctx.torch.setAttribute('aria-pressed', String(next));
        ctx.torch.setAttribute('aria-label', next ? 'Turn off flashlight' : 'Turn on flashlight');
      } catch {
        if (active === ctx && ctx.cameraJob === job) show('Flashlight is unavailable. Keep the barcode well lit.');
      } finally { if (active === ctx && ctx.cameraJob === job) ctx.torch.disabled = false; }
    };
    const liveCameraAvailable = () => window.isSecureContext !== false && Boolean(navigator.mediaDevices?.getUserMedia);
    const nativeCamera = dialog.querySelector('[data-native-camera]');
    const openPhoneCamera = () => {
      ctx.photoJob++;
      stop(ctx);
      ctx.validationMessage = '';
      hideManual();
      camera.disabled = false;
      camera.textContent = 'Take photo';
      show('Opening the iPhone camera. Photograph the whole barcode.');
      nativeCamera?.click();
    };
    if (!liveCameraAvailable()) {
      camera.textContent = options.continuous ? 'Scan this item' : 'Take photo';
      if (!options.continuous) show('Tap Photos to use a picture you already took. Take photo opens the camera.');
    }
    const liveConstraints = { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false };
    const watchFrame = (reader, isCurrent) => {
      if (typeof setInterval !== 'function') return;
      const canvas = document.createElement('canvas');
      let detector = null, busy = false;
      try {
        if (typeof window.BarcodeDetector === 'function') detector = new window.BarcodeDetector({ formats: ['upc_a', 'upc_e', 'ean_13', 'ean_8', 'code_128', 'code_39', 'code_93', 'qr_code', 'itf', 'codabar', 'data_matrix', 'pdf417', 'aztec'] });
      } catch { detector = null; }
      ctx.lookTimer = setInterval(() => {
        if (options.passWithoutBarcode === true || busy || !isCurrent() || !ctx.running || ctx.delivered) return;
        const video = ctx.video;
        if (!video || video.readyState < 2 || !video.videoWidth) return;
        busy = true;
        const finish = () => { busy = false; };
        try {
          const vw = video.videoWidth, vh = video.videoHeight;
          const cw = Math.max(1, Math.floor(vw * 0.88)), ch = Math.max(1, Math.floor(vh * 0.36));
          const sx = Math.floor((vw - cw) / 2), sy = Math.max(0, Math.floor(vh * 0.38 - ch / 2));
          const scale = Math.min(3, 1600 / cw);
          canvas.width = Math.max(1, Math.round(cw * scale));
          canvas.height = Math.max(1, Math.round(ch * scale));
          const g = canvas.getContext('2d', { willReadFrequently: true });
          if (!g) return finish();
          g.imageSmoothingEnabled = false;
          g.drawImage(video, sx, sy, cw, ch, 0, 0, canvas.width, canvas.height);
          const accept = value => { if (isCurrent() && !ctx.delivered && String(value ?? '').trim()) succeed(value, isCurrent); };
          try { const hit = reader.decodeFromCanvas(canvas); if (hit) accept(hit.getText()); } catch {}
          if (!detector || !isCurrent() || ctx.delivered) return finish();
          detector.detect(canvas).then(found => {
            const text = found?.find(code => code.rawValue)?.rawValue;
            if (text) accept(text);
          }).catch(() => {}).finally(finish);
        } catch { finish(); }
      }, 140);
    };
    camera.onclick = async () => {
      if (active !== ctx || camera.disabled) return;
      ctx.photoJob++;
      ctx.validationMessage = '';
      hideManual();
      if (!liveCameraAvailable()) return openPhoneCamera();
      if (ctx.running) { stop(ctx); camera.textContent = 'Start camera'; show('Camera stopped.'); return; }
      const job = ++ctx.cameraJob;
      // Ask for the camera in this tap, before any wait, so iPhone Safari
      // still treats it as the button press and can show the live preview.
      let streamPromise = null;
      try { streamPromise = navigator.mediaDevices.getUserMedia(liveConstraints); }
      catch (error) { streamPromise = Promise.reject(error); }
      // Give each acquisition its own preview. A late permission response must
      // never attach an old camera stream to the newer session's video.
      const cameraVideo = document.createElement('video');
      cameraVideo.muted = true;
      cameraVideo.playsInline = true;
      cameraVideo.autoplay = true;
      cameraVideo.setAttribute('playsinline', '');
      cameraVideo.setAttribute('autoplay', '');
      cameraVideo.setAttribute('aria-label', 'Barcode camera preview');
      ctx.video.replaceWith(cameraVideo);
      ctx.video = cameraVideo;
      const isCurrent = () => active === ctx && ctx.cameraJob === job && !document.hidden;
      const releaseStream = stream => { try { stream?.getTracks?.().forEach(track => track.stop()); } catch {} };
      camera.disabled = true;
      show('Preparing scanner…');
      let stream = null;
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera is unavailable here. Open this app in Safari or Chrome over HTTPS, or choose a barcode photo.');
        const zxing = await loadReader();
        if (streamPromise && typeof streamPromise.then === 'function') stream = await streamPromise;
        if (!isCurrent()) { releaseStream(stream); return; }
        const reader = makeReader(zxing);
        const cropReader = makeReader(zxing);
        show('Allow camera access, then hold the barcode inside the frame.');
        const onFrame = (result, error, callbackControls) => {
          if (!isCurrent()) { callbackControls?.stop(); releaseVideo(cameraVideo); return; }
          if (options.passWithoutBarcode === true) return;
          if (result && String(result.getText() ?? '').trim()) {
            const accepted = succeed(result.getText(), isCurrent, callbackControls);
            if (!accepted && !isCurrent()) { callbackControls?.stop(); releaseVideo(cameraVideo); }
          }
        };
        const controls = stream && typeof reader.decodeFromStream === 'function'
          ? await reader.decodeFromStream(stream, cameraVideo, onFrame)
          : await reader.decodeFromConstraints(liveConstraints, cameraVideo, onFrame);
        if (!isCurrent()) { controls.stop(); releaseVideo(cameraVideo); releaseStream(stream); return; }
        ctx.controls = controls;
        ctx.running = true;
        dialog.setAttribute('data-camera-state', 'running');
        watchFrame(cropReader, isCurrent);
        const track = ctx.video.srcObject?.getVideoTracks?.()[0];
        try {
            const modes = track?.getCapabilities?.().focusMode;
            if (Array.isArray(modes) && modes.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
        } catch {}
        if (!isCurrent()) return;
        let supportsTorch = false;
        try { supportsTorch = track?.getCapabilities?.().torch === true && typeof track.applyConstraints === 'function'; } catch {}
        if (supportsTorch) ctx.torchTrack = track;
        else if (typeof controls.switchTorch === 'function') ctx.torchControl = () => controls.switchTorch();
        ctx.torch.hidden = !ctx.torchTrack && !ctx.torchControl;
        camera.textContent = 'Stop camera';
        show(ctx.validationMessage || 'Scanning… Hold the barcode in the frame. It reads automatically.');
      } catch (error) {
        releaseStream(stream);
        if (!isCurrent()) { releaseVideo(cameraVideo); return; }
        stop(ctx);
        camera.disabled = false;
        manualPanel.hidden = false;
        manual.setAttribute('aria-expanded', 'true');
        if (error.name === 'NotAllowedError') show('Camera permission was not granted. Type the barcode or choose a photo.');
        else if (error.name === 'NotFoundError') show('No camera found. Type the barcode or choose a photo.');
        else if (!navigator.mediaDevices?.getUserMedia || window.isSecureContext === false) openPhoneCamera();
        else show(error.message || 'Camera could not start. Type the barcode or choose a code.');
      } finally { if (active === ctx && ctx.cameraJob === job) camera.disabled = false; }
    };
    const readPhoto = async event => {
      const file = event.target.files?.[0];
      if (!file || active !== ctx) return;
      const job = ++ctx.photoJob;
      const isCurrent = () => active === ctx && ctx.photoJob === job;
      stop(ctx);
      ctx.validationMessage = '';
      hideManual();
      camera.disabled = false;
      camera.textContent = liveCameraAvailable() ? 'Start camera' : 'Take photo';
      show('Reading barcode photo…');
      let url;
      try {
        const zxing = await loadReader();
        if (!isCurrent()) return;
        url = URL.createObjectURL(file);
        const image = await new Promise((resolve, reject) => {
          const image = new Image(); image.decoding = 'async';
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('This image could not be read.'));
          image.src = url;
        });
        if (!isCurrent()) return;
        const reader = makeReader(zxing);
        const result = await decodePhoto(reader, image, isCurrent, message => { if (isCurrent()) show(message); });
        if (!isCurrent()) return;
        if (result) succeed(result.getText(), isCurrent);
        else if (isCurrent()) show('That photo did not yield a barcode. Type the numbers under the bars with Enter code, or take a closer photo.');
      } catch {
        if (isCurrent()) show('That photo did not yield a barcode. Type the numbers under the bars with Enter code, or take a closer photo.');
      } finally {
        if (url) URL.revokeObjectURL(url);
        if (ctx.photoJob === job) event.target.value = '';
      }
    };
    const fileInputs = dialog.querySelectorAll('input[type=file]');
    if (fileInputs.length) fileInputs.forEach(input => { input.onchange = readPhoto; });
    else {
      const input = dialog.querySelector('input[type=file]');
      if (input) input.onchange = readPhoto;
    }
    document.body.append(dialog);
    if (document.body.style) document.body.style.overflow = 'hidden';
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
    if (options.acceptedNotice) {
      const panel = dialog.querySelector('.cg-accepted');
      const dismiss = () => { clearTimeout(ctx.acceptedTimer); if (active === ctx) panel?.remove?.(); };
      const continueButton = dialog.querySelector('[data-accepted-continue]');
      if (continueButton) continueButton.onclick = dismiss;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
      if (reduce) panel?.classList?.add('cg-accepted-still');
      ctx.acceptedTimer = setTimeout(dismiss, reduce ? 800 : 1300);
    }
    if (options.autoStartCamera === true && liveCameraAvailable()) camera.onclick();
    return { close: closeThis };
  }
  window.DemoScanner = { open, close, readImage, scanBeep, version: '1.6.1' };
})();
