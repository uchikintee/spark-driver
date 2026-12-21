// Integration checks for iPad-only offers, matching scans, serials and honest saved checkout.
// Runs with Node's built-in modules; no browser, network or generated scratch files are needed.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const test=require('node:test');
const projectRoot=path.resolve(__dirname,'..');
const NOW=Date.parse('2026-12-11T20:00:00Z');let CURRENT_NOW=NOW;class ClockDate extends Date{constructor(...args){super(...(args.length?args:[CURRENT_NOW]))}static now(){return CURRENT_NOW}}
function boot(storage=new Map()){
 const els=new Map(),listeners={},winListeners={},bodyClasses=new Set();let installCalls=0;function element(){return{innerHTML:'',textContent:'',hidden:true,value:'',disabled:false,style:{},handlers:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(n,f){this.handlers[n]=f},removeEventListener(n,f){if(this.handlers[n]===f)delete this.handlers[n]},focus(){},querySelectorAll(){return[]}}}
 let store={id:'768',storeId:'768',retailer:'Walmart',name:'Katy Supercenter',address:'1313 N Fry Rd, Katy, TX 77449',city:'Katy',state:'TX',postalCode:'77449'},options,scan;
 const ctx={console,URL,URLSearchParams,Date:ClockDate,Intl,Math,JSON,Number,String,parseInt,AbortController,Image:class{constructor(){this.naturalWidth=0}set src(value){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},location:{search:'',pathname:'/'},history:{pushState(){},replaceState(){}},document:{currentScript:{src:'https://app.test/assets/workspace.js'},createElement:()=>element(),head:{append(){}},querySelector(q){if(!els.has(q))els.set(q,element());return els.get(q)},querySelectorAll(){return[]},body:{style:{},classList:{toggle(name,on){on?bodyClasses.add(name):bodyClasses.delete(name)}}},activeElement:null,addEventListener:(n,f)=>listeners[n]=f},window:{AppInstall:{open(){installCalls++}},sessionStorage:{getItem:()=>null,setItem(){}},StoreSelection:{get:()=>({...store}),ready:()=>Promise.resolve(),open(){}},ProductCatalog:{open:o=>options=o},DemoScanner:{open:o=>scan=o},scrollTo(){},addEventListener:(n,f)=>winListeners[n]=f,print(){}}};vm.createContext(ctx);
 for(const file of ['catalog-data.js','order-tax.js','ipad-orders.js'])vm.runInContext(fs.readFileSync(path.join(projectRoot,'public','assets',file),'utf8'),ctx);
 let source=fs.readFileSync(path.join(projectRoot,'public','assets','workspace.js'),'utf8');
 source=source.replace(/\}\)\(\);\s*$/,`globalThis.test={get state(){return state},get offers(){return offers},addIpad,openIpadPicker,get focus(){return tripFocus},focusedTripItem,chooseTripItem,scanFocusedTripItem,setTripTab(value){tripTab=value},changeShoppingItem,tripExpectedBarcode,tripLinePriceIssue,claim,accept,details,home,trips,tripShoppingReady,tripShoppingProgress,ensureTripShopping,tripItemQty,tripBarcodeQty,scanTripSerial,reviewTripOrder,saveTripSummary,openCatalog,scanShopping,scanCode,receiptRows,receipt,shopping,go,action,calculateBasketTax,basketTaxSettings,basketCheckout,finalizeBasket,savedOrderDateTime,savedOrderTimeZone,receiptTaxRows,save,refreshBasketTaxTotals};})();`);vm.runInContext(source,ctx);
 return{api:ctx.test,ipads:ctx.window.IpadOrders,data:ctx.window.CatalogData,tax:ctx.window.OrderTax,els,storage,listeners,bodyClasses,get installCalls(){return installCalls},printEvent:name=>winListeners[name]?.(),select:p=>options.onSelect(p),get options(){return options},get scan(){return scan},setStore(value){store=value;winListeners['walmart-store-change']?.()},change(field,value){const target={value,getAttribute:name=>name==='data-ot-field'?field:null};els.get('#basket-tax-editor').handlers.change({target})}};
}

const UPC='195950395419', ITEM='18157503332';
function startShopping(app=boot(),id='SP-IPAD-1'){
 app.api.claim(id,'768');
 assert.equal(app.api.state.active.stage,'driving');
 app.api.action('arrive-store');
 assert.equal(app.api.state.active.stage,'shopping');
 return app;
}
function captureUnit(app,index,serial){
 app.api.scanCode('item',index);
 assert.equal(app.scan.validateScan(UPC),true);
 app.scan.onScan(UPC);
 assert.equal(app.scan.title,'Record item serial');
 assert.equal(app.scan.validateScan(serial),true);
 app.scan.onScan(serial);
}
function liveProduct(app,overrides={}){
 return{...app.ipads.createLine(),external:true,sourceType:'retailer',scope:'online',price:116900,pricePending:false,
  code:UPC,requestedBarcode:UPC,barcodeMatch:'verified',walmartItemId:ITEM,walmartUrl:'https://www.walmart.com/ip/'+ITEM,
  retailerOffer:{retailer:'Walmart',itemId:ITEM,url:'https://www.walmart.com/ip/'+ITEM,priceCents:116900,currency:'USD',priceKind:'live-online',live:true,eligible:true,fetchedAt:new ClockDate().toISOString(),seller:'Walmart'},...overrides};
}

test('fresh offers contain only the requested Pro variant and independent quantities',()=>{
 const app=boot(),offers=app.api.offers;
 assert.equal(offers.length,2);
 assert.deepEqual(Array.from(offers,x=>x.id),['SP-IPAD-1','SP-IPAD-2']);
 for(const [index,offer] of offers.entries()){
  assert.equal(offer.type,'shopping');assert.equal(offer.ipadOnly,true);
  assert.equal(offer.orderLines.length,1);const line=offer.orderLines[0];
  assert.equal(line.code,UPC);assert.match(line.name,/iPad Pro/i);assert.match(line.name+' '+line.size,/M5/i);
  assert.equal(line.qty,index+1);assert.equal(offer.items,line.qty);assert.equal(line.requiresSerial,true);
  assert.equal(line.price,116900);assert.equal(line.priceBasis,'reference-order');assert.equal(line.external,false);
 }
 assert.notEqual(offers[0].orderLines[0],offers[1].orderLines[0]);
 assert.equal(app.api.state.basket.ipadOnly,true);
 app.api.home();const html=app.els.get('#screen').innerHTML;
 assert(html.includes('iPad'));assert(!html.includes('Curbside pickup'));assert(!html.includes('AirPods'));
 const template=JSON.stringify(offers[0].orderLines);
 app.api.claim('SP-IPAD-1','768');app.api.state.active.orderLines[0].qty=4;
 assert.equal(JSON.stringify(offers[0].orderLines),template);
});

test('identity matching accepts equivalent GTIN and rejects unrelated scans and references',()=>{
 const app=boot(),api=app.ipads;
 for(const code of [UPC,'0'+UPC,'00'+UPC])assert.equal(api.matchesBarcode(code),true,code);
 for(const code of ['195950823806','037000761187','',ITEM,'https://www.walmart.com/ip/'+ITEM,'CG-ITEM-1001'])assert.equal(api.matchesBarcode(code),false,code);
 const first=api.createLine(),second=api.createLine(2);first.qty=9;
 assert.equal(second.qty,2);assert.equal(api.createLine().qty,1);
 assert.equal(api.matches(api.createLine()),true);
 assert.equal(api.matches({code:'195950823806',walmartItemId:'19616916251',name:'iPad Air M4 128GB Blue'}),false);
 assert.equal(api.isReferenceLine(api.createLine()),true);
 assert.equal(api.isReferenceLine({...api.createLine(),price:1}),false);
 assert.equal(api.isReferenceLine({...api.createLine(),external:true}),false);
});

test('wrong barcode stays incomplete and matched Pro requires a unique unit serial',()=>{
 const app=startShopping(),trip=app.api.state.active,item=trip.orderLines[0];
 app.api.scanCode('item',0);const scanner=app.scan;
 assert.equal(typeof scanner.validateScan('037000761187'),'string');
 assert.equal(app.api.tripShoppingProgress(trip).found,0);
 assert.equal(scanner.validateScan('0'+UPC),true);scanner.onScan('0'+UPC);
 assert.equal(app.api.tripBarcodeQty(trip,item),1);assert.equal(app.api.tripItemQty(trip,item),0);
 assert.equal(app.scan.title,'Record item serial');assert.equal(typeof app.scan.validateScan(UPC),'string');
 app.api.saveTripSummary();assert.equal(app.api.state.shoppingHistory.length,0);
 const serialScan=app.scan;assert.equal(serialScan.validateScan('IPAD-UNIT-ONE'),true);
 serialScan.onScan('IPAD-UNIT-ONE');serialScan.onScan('IPAD-UNIT-TWO');
 assert.equal(app.api.tripItemQty(trip,item),1);assert.equal(trip.itemSerials[item.id].length,1);
 assert.equal(app.api.tripShoppingReady(trip),false);
 captureUnit(app,0,'IPAD-UNIT-TWO');
 assert.equal(app.api.tripItemQty(trip,item),2);assert.equal(trip.itemSerials[item.id].length,2);
 assert.equal(app.api.tripShoppingReady(trip),true);
});

test('Add to order changes required quantities without silently marking units scanned',()=>{
 const app=startShopping(),trip=app.api.state.active;
 app.api.action('add-ipad-trip');app.api.action('add-ipad-trip');
 assert.equal(app.api.tripShoppingProgress(trip).total,4);assert.equal(app.api.tripShoppingProgress(trip).found,0);
 const added=trip.extraItems.find(item=>item.code===UPC);assert(added);
 assert.equal(added.requiresSerial,true);assert.equal(added.qty,2);
 app.api.changeShoppingItem('trip',added.id,-1);assert.equal(app.api.tripShoppingProgress(trip).total,4);
 app.api.changeShoppingItem('trip',added.id,'remove');assert.equal(app.api.tripShoppingProgress(trip).total,2);
 assert.equal(app.api.tripShoppingReady(trip),false);
});

function otherProduct(app,requestedBarcode='03606000577138'){
 const id='206652170',price=1297;
 return liveProduct(app,{code:'3606000577138',requestedBarcode,barcodeMatch:'verified',name:'CeraVe Acne Control Cleanser — 8 fl oz',brand:'CeraVe',size:'8 fl oz',model:'',price,requiresSerial:false,walmartItemId:id,walmartUrl:'https://www.walmart.com/ip/'+id,retailerOffer:{...liveProduct(app).retailerOffer,itemId:id,url:'https://www.walmart.com/ip/'+id,priceCents:price}});
}

test('any scanned barcode is captured exactly, then the actual matching product is added once',()=>{
 const app=startShopping(),trip=app.api.state.active,raw='03606000577138';
 app.api.scanShopping('trip');const scanner=app.scan;
 assert.equal(scanner.validateScan(raw),true);scanner.onScan(raw);scanner.onScan(raw);
 assert.equal(trip.capturedScans.length,1);assert.equal(trip.capturedScans[0].code,raw);
 assert.equal(trip.capturedScans[0].status,'unmatched');assert.equal(app.options.code,raw);assert.equal(app.options.autoAddScan,true);
 assert.equal(app.api.tripShoppingProgress(trip).found,0);
 const complete=app.options.onSelect;complete(otherProduct(app,raw));complete(otherProduct(app,raw));
 assert.equal(trip.extraItems.length,1);const added=trip.extraItems[0];
 assert.equal(added.name,'CeraVe Acne Control Cleanser — 8 fl oz');assert.equal(added.code,'3606000577138');
 assert.equal(added.walmartItemId,'206652170');assert.equal(added.requiresSerial,false);assert.equal(added.qty,1);
 assert.equal(trip.capturedScans[0].code,raw);assert.equal(trip.capturedScans[0].status,'matched');
 assert.equal(app.api.tripShoppingProgress(trip).found,1);assert.equal(app.api.tripItemQty(trip,trip.orderLines[0]),0);
 assert.equal(app.api.tripShoppingReady(trip),false);
});

test('unmatched alphanumeric codes stay recorded across reload without approving an item',()=>{
 const app=startShopping(),trip=app.api.state.active,raw='ABC-0042';
 app.api.scanShopping('trip');const scanner=app.scan;
 assert.equal(scanner.validateScan(raw),true);scanner.onScan(raw);
 assert.equal(trip.capturedScans[0].code,raw);assert.equal(trip.capturedScans[0].status,'unmatched');
 assert.equal(app.options.code,raw);assert.equal((trip.extraItems||[]).length,0);assert.equal(app.api.tripShoppingProgress(trip).found,0);
 app.api.saveTripSummary();assert.equal(app.api.state.shoppingHistory.length,0);
 app.api.save();const reload=boot(app.storage),saved=reload.api.state.active;
 assert.equal(saved.capturedScans[0].code,raw);assert.equal(saved.capturedScans[0].status,'unmatched');
 assert.equal(reload.api.tripShoppingProgress(saved).found,0);
 reload.api.scanShopping('trip');const stale=reload.scan,before=JSON.stringify(saved.capturedScans);
 saved.stage='checkout';stale.onScan('ANOTHER-0042');assert.equal(JSON.stringify(saved.capturedScans),before);
});

test('basket scans preserve leading zeros and allow the resolved product without relabeling it as an iPad',()=>{
 const app=boot(),raw='03606000577138',basket=app.api.state.basket;
 app.api.scanShopping('basket');const scanner=app.scan;assert.equal(scanner.validateScan(raw),true);scanner.onScan(raw);
 assert.equal(basket.capturedScans[0].code,raw);assert.equal(basket.capturedScans[0].status,'unmatched');
 app.select(otherProduct(app,raw));assert.equal(basket.items.length,1);
 assert.equal(basket.items[0].name,'CeraVe Acne Control Cleanser — 8 fl oz');assert.equal(basket.items[0].code,'3606000577138');
 assert.equal(basket.capturedScans[0].status,'matched');assert.equal(basket.capturedScans[0].code,raw);
 app.api.save();const reload=boot(app.storage);assert.equal(reload.api.state.basket.capturedScans[0].code,raw);
 assert.equal(reload.api.state.basket.items[0].walmartItemId,'206652170');
});

test('completed Pro order saves once with serial, reference amount and actual payment state',()=>{
 const app=startShopping();captureUnit(app,0,'IPAD-CHECKOUT-ONE');
 app.api.saveTripSummary();assert.equal(app.api.state.shoppingHistory.length,0);
 captureUnit(app,0,'IPAD-CHECKOUT-TWO');
 const trip=app.api.state.active;app.api.reviewTripOrder();app.api.saveTripSummary();
 const receipt=app.api.state.retailReceipt;assert.equal(receipt.lines.length,1);
 assert.equal(receipt.lines[0].code,UPC);assert.equal(receipt.lines[0].priceBasis,'reference-order');
 assert.equal(receipt.lines[0].serials[0],'IPAD-CHECKOUT-ONE');assert.equal(receipt.lines[0].serials[1],'IPAD-CHECKOUT-TWO');assert.equal(receipt.subtotal,116900);
 assert.equal(receipt.paymentStatus,'not-processed');assert.equal(receipt.status,'saved');assert.equal(receipt.storeSnapshot.storeId,'768');
 assert(app.els.get('#screen').innerHTML.includes('Self-Checkout Process'));assert(app.els.get('#screen').innerHTML.includes('/assets/checkout-barcode.png'));
 assert(!app.els.get('#screen').innerHTML.includes('>Paid<'));
 app.api.saveTripSummary();assert.equal(app.api.state.shoppingHistory.length,1);
 const snapshot=JSON.stringify(receipt);trip.orderLines[0].qty=99;app.setStore({storeId:'4512',name:'Different store',address:'Different address',city:'Houston',state:'TX',postalCode:'77001'});
 assert.equal(JSON.stringify(receipt),snapshot);app.api.save();
 const reload=boot(app.storage);assert.equal(JSON.stringify(reload.api.state.shoppingHistory[0]),snapshot);
});

test('basket add, quantity edits and checkout keep requested Pro identity and no payment claim',()=>{
 const app=boot();app.api.action('add-ipad-basket');app.api.action('add-ipad-basket');
 const basket=app.api.state.basket;assert.equal(basket.items.length,1);assert.equal(basket.items[0].qty,2);
 app.api.changeShoppingItem('basket',basket.items[0].id,-1);assert.equal(basket.items[0].qty,1);
 const tax=app.api.calculateBasketTax();assert.equal(tax.ready,true);assert.equal(tax.subtotalCents,116900);
 app.api.basketCheckout();app.api.finalizeBasket(basket.id,'768');
 const receipt=app.api.state.retailReceipt;assert(receipt);assert.equal(receipt.lines[0].code,UPC);
 assert.equal(receipt.lines[0].qty,1);assert.equal(receipt.paymentStatus,'not-processed');
 app.api.finalizeBasket(basket.id,'768');assert.equal(app.api.state.shoppingHistory.length,1);
 assert.equal(app.api.state.basket.ipadOnly,true);
});

test('existing active order and historical receipt snapshots are not rewritten by new defaults',()=>{
 const app=boot(),historic={orderId:'CG-HISTORICAL-ONE',lines:[{name:'Existing item',qty:1,price:249}],subtotal:249,total:249,createdAt:'2026-12-10T12:00:00Z'};
 const active={id:'SP-LEGACY',type:'shopping',stage:'shopping',orderLines:[{id:'old-line',code:'CG-ITEM-1001',name:'Saved grocery order',price:249,qty:2}],verifiedItemQty:{'old-line':1},itemSerials:{},scanned:[],shopping:[],store:'Saved store',customers:['Saved delivery area'],drops:1};
 app.api.state.active=active;app.api.state.shoppingHistory=[historic];app.api.save();
 const savedActive=JSON.stringify(active),savedHistory=JSON.stringify(historic),reload=boot(app.storage);
 assert.equal(JSON.stringify(reload.api.state.active),savedActive);
 assert.equal(JSON.stringify(reload.api.state.shoppingHistory[0]),savedHistory);
 reload.api.claim('SP-IPAD-1','768');assert.equal(JSON.stringify(reload.api.state.active),savedActive);
});
