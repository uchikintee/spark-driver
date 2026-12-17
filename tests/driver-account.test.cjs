const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {join} = require('node:path');
const source = fs.readFileSync(join(__dirname,'../public/assets/driver-account.js'),'utf8');
const key = 'driver-kit:profile:v1';
function editorDocument(){
 const nodes=new Map();
 function node(key){if(!nodes.has(key))nodes.set(key,{listeners:{},disabled:false,hidden:false,value:'',innerHTML:'',textContent:'',focus(){},addEventListener(type,fn){this.listeners[type]=fn}});return nodes.get(key);}
 const submit=[node('save'),node('save-bottom')],form=node('form');form.reportValidity=()=>true;form.querySelectorAll=()=>[...submit,node('[data-driver-photo]')];
 const dialog={open:false,innerHTML:'',setAttribute(){},classList:{add(){}},querySelector:key=>node(key),querySelectorAll:key=>key==='[type=submit]'?submit:[],addEventListener(){},showModal(){this.open=true},close(){this.open=false},remove(){}};
 const canvas={getContext:()=>({fillRect(){},drawImage(){}}),toDataURL:()=>`data:image/jpeg;base64,/9j/${'a'.repeat(20)}`};
 const document={body:{style:{overflow:''},append(){}},activeElement:null,createElement:type=>type==='dialog'?dialog:type==='canvas'?canvas:node(type)};
 return {document,dialog,photo:node('[data-driver-photo]'),remove:node('[data-driver-remove]'),form,submit,status:node('[data-driver-status]')};
}

function boot(data=new Map()) {
  const ui = editorDocument(), events=[], listeners={}, fields={};
  const sessionData = new Map();
  const localStorage = {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const sessionStorage = {getItem:k=>sessionData.get(k)??null,setItem:(k,v)=>sessionData.set(k,v),removeItem:k=>sessionData.delete(k)};
  const window = {localStorage,sessionStorage,dispatchEvent:e=>events.push(e),addEventListener:(name,fn)=>listeners[name]=fn};
  const container = {innerHTML:'',isConnected:true,querySelectorAll:()=>[],
    querySelector(selector){return this.innerHTML.includes('class="'+selector.slice(1)+'"')?{}:null;}};
  vm.runInNewContext(source,{window,document:ui.document,
    FormData:class {get(field){return fields[field] || '';}},
    CustomEvent:class {constructor(type,{detail}){this.type=type;this.detail=detail;}}});
  return {api:window.DriverAccount,window,events,ui,container,fields,listeners,data,sessionData,
    submit(){ui.form.listeners.submit({preventDefault(){}});}};
}
test('the welcome screen keeps the account signed out until the email and password match',async()=>{
  const app=boot();
  app.window.fetch=async(url,options)=>{const body=JSON.parse(options.body);const ok=url==='/api/auth/login'&&body.email==='Driver 1'&&body.password==='12345678';return{ok,json:async()=>ok?{ok:true,name:'Driver 1'}:{error:{message:'That name or password does not match. Use Driver 1 or Driver 2.'}}};};
  app.api.renderWelcome(app.container);
  assert.match(app.container.innerHTML,/Spark Driver/);
  assert.match(app.container.innerHTML,/type="text"/);
  assert.match(app.container.innerHTML,/type="password"/);
  assert.match(app.container.innerHTML,/>Continue</);
  assert.match(app.container.innerHTML,/spark\.svg/);
  assert.doesNotMatch(app.container.innerHTML,/verify/i);
  assert.equal(app.api.isSignedIn(), false);
  assert.equal(await app.api.signIn('Driver 3','nope'), false);
  assert.equal(app.api.isSignedIn(), false);
  assert.match(app.container.innerHTML,/does not match/);
  assert.equal(await app.api.signIn('Driver 1','12345678'), true);
  assert.equal(app.api.getProfile().name, 'Driver 1');
  assert.equal(app.api.isSignedIn(), true);
  assert.equal(app.sessionData.get('driver-kit:session:v1'), '1');
  assert.equal(app.data.has('driver-kit:session:v1'), false);
  assert.equal(app.events.at(-1).detail.action, 'signed-in');
});
test('a saved sign-in from a closed app or another device does not stay signed in',()=>{
  const data=new Map([['driver-kit:session:v1','1'],['driver-kit:sync-token:v1','saved-token']]);
  const app=boot(data);
  assert.equal(app.api.isSignedIn(), false);
  assert.equal(data.has('driver-kit:session:v1'), false);
  assert.equal(data.has('driver-kit:sync-token:v1'), false);
});
test('saving the editor persists only its fields, updates the header, and survives a reload',async()=>{
  const data=new Map(), app=boot(data);
  app.api.render(app.container);
  app.api.edit();
  Object.assign(app.fields,{name:'  Jo Smith  ',phone:'555 0100',vehicle:'Bicycle',zone:'A & B',other:'ignored'});
  app.submit();
  assert.equal(data.size,1);
  assert.deepEqual(JSON.parse(data.get(key)),{name:'Jo Smith',phone:'555 0100',vehicle:'Bicycle',zone:'A & B',avatar:null});
  assert.match(app.container.innerHTML,/Jo Smith/);
  assert.deepEqual(app.events.map(e=>e.type),['driver-profile-updated','driver-account-action']);
  const reloaded=boot(data), result=await reloaded.api.init();
  result.name='Changed';
  assert.equal(reloaded.api.getProfile().name,'Jo Smith');
});
test('photo selection can be cancelled without restoring a stale selection and a new selection persists', async()=>{
  const app=boot(), {ui}=app;
  let resolveImage;
  app.window.createImageBitmap=()=>new Promise(resolve=>resolveImage=resolve);
  app.api.edit();
  app.fields.name='Taylor';
  ui.photo.files=[{size:1000}];
  ui.photo.listeners.change({target:ui.photo});
  app.submit();
  assert.equal(app.data.size,0);
  ui.remove.listeners.click();
  resolveImage({width:600,height:800,close(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(ui.remove.hidden,true);
  ui.photo.listeners.change({target:ui.photo});
  resolveImage({width:600,height:800,close(){}});
  await new Promise(resolve=>setImmediate(resolve));
  app.submit();
  const restored=boot(app.data);
  await restored.api.init();
  assert.match(restored.api.getProfile().avatar,/^data:image\/jpeg;base64,/);
});
test('unsafe stored content is escaped and malformed profiles can be replaced',async()=>{
  const data=new Map([[key, JSON.stringify({name:'<script>oops</script>',avatar:'javascript:bad'})]]);
  const app=boot(data);
  app.api.render(app.container);
  assert.match(app.container.innerHTML,/&lt;script&gt;/);
  assert.doesNotMatch(app.container.innerHTML,/<script>|javascript:/);
  data.set(key,'not json');
  await app.api.refresh();
  assert.equal(app.api.getStatus(),'error');
  assert.equal(app.api.getProfile().name,'Driver');
  app.api.edit();
  app.fields.name='New driver';
  app.submit();
  assert.equal(JSON.parse(data.get(key)).name,'New driver');
});
test('a failed local write keeps changes available to retry and leaves the stored profile alone',()=>{
  const app=boot();
  app.api.edit();
  const set=app.window.localStorage.setItem;
  app.window.localStorage.setItem=()=>{throw new Error('Quota exceeded');};
  app.fields.name='Casey';
  app.submit();
  assert.match(app.ui.status.textContent,/Could not save/);
  assert.equal(app.api.getProfile().name,'Driver');
  assert.equal(app.data.size,0);
  assert.equal(app.ui.dialog.open,true);
  app.window.localStorage.setItem=set;
  app.submit();
  assert.equal(app.api.getProfile().name,'Casey');
});
test('cross-tab changes update visible profile without replacing a different screen', async()=>{
  const app=boot();
  app.api.renderWelcome(app.container);
  app.data.set(key,JSON.stringify({name:'Taylor'}));
  app.listeners.storage({key});
  assert.match(app.container.innerHTML,/Taylor/);
  app.api.unmount();
  app.container.innerHTML='<main>Trips</main>';
  app.data.clear();
  app.listeners.storage({key:null});
  assert.equal(app.api.getProfile().name,'Driver');
  assert.equal(app.container.innerHTML,'<main>Trips</main>');
});
