const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const tick=()=>new Promise(setImmediate);
function harness(repo,options={}){
 const documentListeners={},windowListeners={},acquisitions=[],images=[],foundValues=[],revoked=[],photoResults=[];let found;
 function element(tag){const children=new Map();return {tag,value:'',style:{},attrs:{},listeners:{},innerHTML:'',isConnected:true,srcObject:null,disabled:false,paused:0,loaded:0,querySelector(sel){if(!children.has(sel))children.set(sel,element(sel));return children.get(sel)},querySelectorAll(){return[]},setAttribute(name,value){this.attrs[name]=value},removeAttribute(name){delete this.attrs[name]},addEventListener(name,fn){this.listeners[name]=fn},focus(){this.focused=true},showModal(){this.open=true},close(){this.open=false},remove(){this.isConnected=false},replaceWith(next){this.replacement=next;this.isConnected=false},pause(){this.paused++},load(){this.loaded++},getContext(){return {drawImage(){}}}};}
 const document={hidden:false,currentScript:{src:'https://fixture.invalid/assets/scanner.js'},activeElement:null,head:{append(){}},body:{style:{overflow:'auto'},append(node){document.dialog=node}},createElement:element,addEventListener:(name,fn)=>documentListeners[name]=fn,removeEventListener:name=>delete documentListeners[name]};
 const FakeURL=class extends URL{static createObjectURL(){return 'blob:fixture'}static revokeObjectURL(url){revoked.push(url)}};
 const context={document,URL:FakeURL,console,setTimeout,clearTimeout,Image:class{constructor(){images.push(this);this.naturalWidth=20;this.naturalHeight=20}set src(value){}},navigator:{mediaDevices:{getUserMedia(){}}},window:{ZXingBrowser:{BrowserMultiFormatReader:class{decodeFromConstraints(constraints,video,callback){return new Promise((resolve,reject)=>acquisitions.push({resolve,reject,callback,video,constraints}))}decodeFromCanvas(){if(photoResults.length)return photoResults.shift();throw new Error('No fixture barcode')} }},addEventListener:(name,fn)=>windowListeners[name]=fn,removeEventListener:name=>delete windowListeners[name]}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../public/assets/scanner.js'),'utf8'),context);
 const handle=context.window.DemoScanner.open({description:'Find an app order',inputLabel:'CG order number',showBarcodeSheet:false,...options,onScan:value=>{found=value;foundValues.push(value)}});
 const dialog=document.dialog,camera=dialog.querySelector('[data-camera]'),status=dialog.querySelector('.cg-status');
 return {context,document,dialog,camera,status,acquisitions,images,documentListeners,windowListeners,foundValues,revoked,photoResults,handle,get found(){return found},close:()=>context.window.DemoScanner.close()};
}
for(const repo of ['scanner']){
 test(repo+': pending camera stopped after tab hides; late result and UI ignored',async()=>{
  const h=harness(repo),start=h.camera.onclick();await tick();assert.equal(h.acquisitions.length,1);
  h.document.hidden=true;h.documentListeners.visibilitychange();const paused=h.status.textContent;let stopped=0;const controls={stop(){stopped++}};
  h.acquisitions[0].callback({getText:()=> 'STALE'},null,controls);h.acquisitions[0].resolve(controls);await start;
  assert.ok(stopped>=1);assert.equal(h.found,undefined);assert.equal(h.status.textContent,paused);assert.equal(h.camera.textContent,'Restart camera');assert.equal(h.camera.disabled,false);h.close();
 });
 test(repo+': stale camera completion cannot overwrite a newer start',async()=>{
  const h=harness(repo),old=h.camera.onclick();await tick();h.document.hidden=true;h.documentListeners.visibilitychange();h.document.hidden=false;
  const fresh=h.camera.onclick();await tick();assert.equal(h.acquisitions.length,2);let oldStops=0,newStops=0;
  h.acquisitions[0].resolve({stop(){oldStops++}});await old;assert.equal(oldStops,1);assert.equal(h.camera.disabled,true);assert.match(h.status.textContent,/Allow camera/);
  h.acquisitions[1].resolve({stop(){newStops++}});await fresh;assert.equal(h.camera.textContent,'Stop camera');assert.equal(h.camera.disabled,false);h.close();assert.equal(newStops,1);
 });
 test(repo+': photo selection invalidates pending camera without stale UI',async()=>{
  const h=harness(repo),cameraStart=h.camera.onclick();await tick();const upload=h.dialog.querySelector('input[type=file]');const photo=upload.onchange({target:{files:[{}],value:'photo'}});await tick();assert.match(h.status.textContent,/Reading barcode photo/);let stopped=0;
  h.acquisitions[0].resolve({stop(){stopped++}});await cameraStart;assert.equal(stopped,1);assert.match(h.status.textContent,/Reading barcode photo/);assert.equal(h.camera.textContent,'Start camera');assert.equal(h.camera.disabled,false);
  h.close();h.images[0].onload();await photo;assert.equal(h.found,undefined);
 });
 test(repo+': camera failure preserves order manual entry and custom options',async()=>{
  const h=harness(repo),start=h.camera.onclick();await tick();h.acquisitions[0].reject(Object.assign(new Error('Denied'),{name:'NotAllowedError'}));await start;
  assert.equal(h.camera.disabled,false);assert.match(h.status.textContent,/permission/);assert.match(h.dialog.innerHTML,/Find an app order/);assert.match(h.dialog.innerHTML,/CG order number/);assert.doesNotMatch(h.dialog.innerHTML,/Open barcode sheet/);
  h.dialog.querySelector('input[type=text]').value='CG-S-FIXTURE';h.dialog.querySelector('form').onsubmit({preventDefault(){}});assert.equal(h.found,'CG-S-FIXTURE');
 });
 test(repo+': pagehide and close stop camera acquired after interruption',async()=>{
  for(const interrupt of ['pagehide','close']){
   const h=harness(repo),start=h.camera.onclick();await tick();if(interrupt==='pagehide')h.windowListeners.pagehide();else h.close();let stops=0;h.acquisitions[0].resolve({stop(){stops++}});await start;assert.equal(stops,1);assert.notEqual(h.camera.textContent,'Stop camera');h.close();
  }
 });
}

test('scanner: item prompt is caller supplied and escaped, with no fabricated scan state',()=>{
 const h=harness('scanner',{title:'Scan item',itemName:'Tablet <11>',scanPrompt:'Scan item barcode · 1 of 2',sampleCodes:[]});
 assert.match(h.dialog.innerHTML,/Tablet &lt;11&gt;/);assert.match(h.dialog.innerHTML,/Scan item barcode · 1 of 2/);assert.match(h.dialog.innerHTML,/cg-scan-frame/);assert.match(h.dialog.innerHTML,/data-torch/);assert.doesNotMatch(h.dialog.innerHTML,/Item scanned|scan complete|Select a barcode|Barcode accepted/i);assert.equal(h.acquisitions.length,0);h.close();
});

test('scanner: accepted notice is a navy confirmation and does not invent a completed scan', () => {
 const h = harness('scanner', { acceptedNotice: 'Barcode accepted', scanPrompt: 'Scan serial number · 1 of 2', autoStartCamera: false });
 assert.match(h.dialog.innerHTML, /cg-accepted/);
 assert.match(h.dialog.innerHTML, /Barcode accepted/);
 assert.match(h.dialog.innerHTML, /Scan serial number · 1 of 2/);
 assert.equal(h.found, undefined);
 assert.equal(h.acquisitions.length, 0);
 h.close();
});

test('scanner: manual entry cancels pending camera and delivers raw code once',async()=>{
 const h=harness('scanner'),start=h.camera.onclick();await tick();
 h.dialog.querySelector('[data-manual]').onclick();assert.equal(h.dialog.querySelector('.cg-manual-panel').hidden,false);assert.equal(h.dialog.querySelector('input[type=text]').focused,true);
 let stops=0;const controls={stop(){stops++}};h.acquisitions[0].callback({getText:()=> 'STALE'},null,controls);h.acquisitions[0].resolve(controls);await start;assert.equal(h.found,undefined);
 h.dialog.querySelector('input[type=text]').value='  unknown-raw-value  ';const submit=h.dialog.querySelector('form').onsubmit;submit({preventDefault(){}});submit({preventDefault(){}});
 assert.deepEqual(h.foundValues,['unknown-raw-value']);assert.ok(stops>=1);assert.equal(h.document.body.style.overflow,'auto');
});

test('scanner: nonempty decode delivers once, empty results do not stop active scanning',async()=>{
 const h=harness('scanner'),start=h.camera.onclick();await tick();let stops=0;const controls={stop(){stops++}};
 h.acquisitions[0].resolve(controls);await start;h.acquisitions[0].callback({getText:()=> '   '},null,controls);assert.equal(stops,0);assert.equal(h.found,undefined);
 h.acquisitions[0].callback({getText:()=> '195950823806'},null,controls);h.acquisitions[0].callback({getText:()=> '195950823806'},null,controls);assert.deepEqual(h.foundValues,['195950823806']);assert.equal(h.dialog.isConnected,false);
});

test('scanner: supported torch toggles track and close releases iOS preview and listeners',async()=>{
 const h=harness('scanner'),start=h.camera.onclick();await tick();const changes=[];let trackStops=0,controlStops=0;
 const track={getCapabilities:()=>({torch:true}),applyConstraints:async value=>changes.push(value),stop(){trackStops++}};
 const preview=h.acquisitions[0].video;preview.srcObject={getTracks:()=>[track],getVideoTracks:()=>[track]};h.acquisitions[0].resolve({stop(){controlStops++}});await start;
 const torch=h.dialog.querySelector('[data-torch]');assert.equal(torch.hidden,false);await torch.onclick();assert.equal(changes[0].advanced[0].torch,true);assert.equal(torch.attrs['aria-pressed'],'true');await torch.onclick();assert.equal(changes[1].advanced[0].torch,false);
 h.close();assert.equal(trackStops,1);assert.equal(controlStops,1);assert.equal(preview.srcObject,null);assert.ok(preview.paused>0);assert.ok(preview.loaded>0);assert.equal(torch.hidden,true);assert.equal(torch.attrs['aria-pressed'],'false');assert.deepEqual(Object.keys(h.documentListeners),[]);assert.deepEqual(Object.keys(h.windowListeners),[]);
});

test('scanner: unsupported torch stays hidden and torch failure leaves decoding available',async()=>{
 for(const supported of [false,true]){
  const h=harness('scanner'),start=h.camera.onclick();await tick();const track={getCapabilities:()=>({torch:supported}),applyConstraints:async()=>{throw new Error('Unsupported')},stop(){}};
  h.acquisitions[0].video.srcObject={getTracks:()=>[track],getVideoTracks:()=>[track]};const controls={stop(){}};h.acquisitions[0].resolve(controls);await start;
  const torch=h.dialog.querySelector('[data-torch]');assert.equal(torch.hidden,!supported);if(supported){await torch.onclick();assert.match(h.status.textContent,/Flashlight is unavailable/);assert.equal(torch.disabled,false)}
  h.acquisitions[0].callback({getText:()=> 'REAL-DECODE'},null,controls);assert.equal(h.found,'REAL-DECODE');
 }
});

test('scanner: photo result cannot win after switching to camera; object URL is revoked',async()=>{
 const h=harness('scanner'),upload=h.dialog.querySelector('input[type=file]');const photo=upload.onchange({target:{files:[{}],value:'image'}});await tick();assert.equal(h.images.length,1);
 h.photoResults.push({getText:()=> 'STALE-PHOTO'});const start=h.camera.onclick();await tick();h.images[0].onload();await photo;assert.equal(h.found,undefined);assert.deepEqual(h.revoked,['blob:fixture']);
 h.acquisitions[0].resolve({stop(){}});await start;assert.equal(h.camera.textContent,'Stop camera');h.close();
});

test('scanner: photo accepts only a decoded barcode and manual switch cancels it',async()=>{
 const success=harness('scanner'),photo=success.dialog.querySelector('input[type=file]').onchange({target:{files:[{}],value:'image'}});await tick();success.photoResults.push({getText:()=> 'PHOTO-CODE'});success.images[0].onload();await photo;assert.deepEqual(success.foundValues,['PHOTO-CODE']);assert.deepEqual(success.revoked,['blob:fixture']);
 const cancelled=harness('scanner'),old=cancelled.dialog.querySelector('input[type=file]').onchange({target:{files:[{}],value:'image'}});await tick();cancelled.dialog.querySelector('[data-manual]').onclick();cancelled.photoResults.push({getText:()=> 'STALE'});cancelled.images[0].onload();await old;assert.equal(cancelled.found,undefined);assert.match(cancelled.status.textContent,/exactly as printed/);cancelled.close();
});

test('scanner: stale acquisition owns a separate preview and cannot replace current stream',async()=>{
 const h=harness('scanner'),old=h.camera.onclick();await tick();h.document.hidden=true;h.documentListeners.visibilitychange();h.document.hidden=false;const fresh=h.camera.onclick();await tick();
 const [a,b]=h.acquisitions;assert.notEqual(a.video,b.video);let oldStops=0,newStops=0;const newStream={getTracks:()=>[{stop(){newStops++}}],getVideoTracks:()=>[]};b.video.srcObject=newStream;b.resolve({stop(){}});await fresh;
 a.video.srcObject={getTracks:()=>[{stop(){oldStops++}}]};a.resolve({stop(){}});await old;assert.equal(oldStops,1);assert.equal(a.video.srcObject,null);assert.equal(b.video.srcObject,newStream);assert.equal(newStops,0);h.close();assert.equal(newStops,1);
});

test('scanner: explicit auto-start is opt-in and stale close handles do not close a new scanner',async()=>{
 const h=harness('scanner',{autoStartCamera:true});await tick();assert.equal(h.acquisitions.length,1);
 const next=h.context.window.DemoScanner.open({title:'Next scan',showBarcodeSheet:false});const current=h.document.dialog;h.handle.close();assert.equal(current.isConnected,true);let stops=0;h.acquisitions[0].resolve({stop(){stops++}});await tick();assert.equal(stops,1);assert.equal(current.isConnected,true);next.close();assert.equal(current.isConnected,false);
});

test('scanner: wrong barcode keeps the same camera active; later correct code delivers once',async()=>{
 const seen=[];const h=harness('scanner',{validateScan:value=>{seen.push(value);return value==='EXPECTED' ? true : 'That barcode belongs to another item.'}});
 const start=h.camera.onclick();await tick();let stops=0,trackStops=0;const controls={stop(){stops++}};const stream={getTracks:()=>[{stop(){trackStops++}}],getVideoTracks:()=>[]};h.acquisitions[0].video.srcObject=stream;h.acquisitions[0].resolve(controls);await start;
 let text=h.status.textContent,writes=0;Object.defineProperty(h.status,'textContent',{get:()=>text,set:value=>{text=value;writes++}});
 h.acquisitions[0].callback({getText:()=> ' WRONG '},null,controls);h.acquisitions[0].callback({getText:()=> 'WRONG'},null,controls);
 assert.equal(stops,0);assert.equal(trackStops,0);assert.equal(h.acquisitions[0].video.srcObject,stream);assert.equal(h.camera.textContent,'Stop camera');assert.equal(h.dialog.isConnected,true);assert.equal(h.found,undefined);assert.equal(text,'That barcode belongs to another item.');assert.equal(writes,1);
 h.acquisitions[0].callback({getText:()=> ' EXPECTED '},null,controls);assert.deepEqual(h.foundValues,['EXPECTED']);assert.equal(stops,1);assert.equal(trackStops,1);assert.equal(h.dialog.isConnected,false);
 h.acquisitions[0].callback({getText:()=> 'EXPECTED'},null,controls);assert.deepEqual(h.foundValues,['EXPECTED']);assert.deepEqual(seen,['WRONG','WRONG','EXPECTED']);
});

test('scanner: first-frame mismatch survives camera acquisition completion',async()=>{
 const h=harness('scanner',{validateScan:()=> 'Scan the requested item.'}),start=h.camera.onclick();await tick();let stops=0;const controls={stop(){stops++}};
 h.acquisitions[0].callback({getText:()=> 'WRONG'},null,controls);assert.equal(stops,0);h.acquisitions[0].resolve(controls);await start;assert.equal(h.status.textContent,'Scan the requested item.');assert.equal(h.camera.textContent,'Stop camera');assert.equal(h.found,undefined);h.close();assert.equal(stops,1);
});

test('scanner: invalid or throwing synchronous validator safely rejects without delivery',async()=>{
 const cases=[()=>false,()=>undefined,()=>null,()=>'',()=> '   ',()=>({accepted:true}),()=>{throw new Error('Do not expose validator internals')},()=>Promise.resolve(true),()=>Promise.reject(new Error('Ignored async failure'))];
 for(const validateScan of cases){
  const h=harness('scanner',{validateScan});h.dialog.querySelector('input[type=text]').value='CODE';h.dialog.querySelector('form').onsubmit({preventDefault(){}});await tick();
  assert.equal(h.found,undefined);assert.equal(h.dialog.isConnected,true);assert.equal(h.status.textContent,'This code could not be accepted. Check the item and scan again.');h.close();
 }
});

test('scanner: photo and manual entry use the same validator without closing on mismatch',async()=>{
 const h=harness('scanner',{validateScan:value=>value==='RIGHT' ? true : 'Wrong item barcode.'});
 const photo=h.dialog.querySelector('input[type=file]').onchange({target:{files:[{}],value:'image'}});await tick();h.photoResults.push({getText:()=> 'WRONG'});h.images[0].onload();await photo;
 assert.equal(h.status.textContent,'Wrong item barcode.');assert.equal(h.dialog.isConnected,true);assert.equal(h.found,undefined);assert.deepEqual(h.revoked,['blob:fixture']);
 h.dialog.querySelector('[data-manual]').onclick();const submit=h.dialog.querySelector('form').onsubmit;h.dialog.querySelector('input[type=text]').value='WRONG';submit({preventDefault(){}});assert.equal(h.status.textContent,'Wrong item barcode.');assert.equal(h.found,undefined);
 h.dialog.querySelector('input[type=text]').value=' RIGHT ';submit({preventDefault(){}});assert.deepEqual(h.foundValues,['RIGHT']);assert.equal(h.dialog.isConnected,false);
});

test('scanner: validator closing and opening another scan cannot commit stale value',async()=>{
 let h;h=harness('scanner',{validateScan:()=>{h.close();h.context.window.DemoScanner.open({title:'Next item',showBarcodeSheet:false});return true}});
 const start=h.camera.onclick();await tick();let stops=0;const controls={stop(){stops++}};h.acquisitions[0].resolve(controls);await start;h.acquisitions[0].callback({getText:()=> 'OLD'},null,controls);
 assert.equal(h.found,undefined);assert.notEqual(h.document.dialog,h.dialog);assert.equal(h.document.dialog.isConnected,true);assert.ok(stops>=1);h.close();
});

test('scanner: validator source changes invalidate the in-flight result',async()=>{
 let h,change=true;h=harness('scanner',{validateScan:()=>{if(change){change=false;h.dialog.querySelector('[data-manual]').onclick()}return true}});
 const start=h.camera.onclick();await tick();const controls={stop(){}};h.acquisitions[0].resolve(controls);await start;h.acquisitions[0].callback({getText:()=> 'OLD-CAMERA'},null,controls);
 assert.equal(h.found,undefined);assert.equal(h.status.textContent,'Enter the code exactly as printed.');assert.equal(h.dialog.isConnected,true);
 h.dialog.querySelector('input[type=text]').value='NEW-MANUAL';h.dialog.querySelector('form').onsubmit({preventDefault(){}});assert.deepEqual(h.foundValues,['NEW-MANUAL']);
});

test('scanner: reentrant validation cannot recursively submit or deliver twice',()=>{
 let h,validations=0;h=harness('scanner',{validateScan:()=>{validations++;h.dialog.querySelector('form').onsubmit({preventDefault(){}});return true}});h.dialog.querySelector('input[type=text]').value='CODE';h.dialog.querySelector('form').onsubmit({preventDefault(){}});assert.equal(validations,1);assert.deepEqual(h.foundValues,['CODE']);
});

test('scanner: stale camera and photo results do not invoke validator after cancellation',async()=>{
 let validations=0;const h=harness('scanner',{validateScan:()=>{validations++;return true}});const start=h.camera.onclick();await tick();h.document.hidden=true;h.documentListeners.visibilitychange();const controls={stop(){}};h.acquisitions[0].callback({getText:()=> 'STALE'},null,controls);h.acquisitions[0].resolve(controls);await start;assert.equal(validations,0);assert.equal(h.found,undefined);h.document.hidden=false;
 const photo=h.dialog.querySelector('input[type=file]').onchange({target:{files:[{}],value:'image'}});await tick();h.close();h.photoResults.push({getText:()=> 'STALE-PHOTO'});h.images[0].onload();await photo;assert.equal(validations,0);assert.equal(h.found,undefined);
});
