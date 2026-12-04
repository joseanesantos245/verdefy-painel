import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {installTracker} from '../services/sales/tracker.js';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
test('tracker captures exact UTMs, expires storage and never sends purchase',()=>{
 const config={id:'12345678-1234-1234-1234-123456789012',origin:'https://store.invalid',receiver:'https://receiver.invalid'};let body=null;const storage=new Map();
 const context={location:{origin:config.origin,pathname:'/product',search:'?utm_id=123456&utm_content=ad-1'},URLSearchParams,Date,crypto:{randomUUID:()=>config.id},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},window:{},document:{dispatchEvent(){}},CustomEvent:class{},fetch:(url,options)=>{body=JSON.parse(options.body);return Promise.resolve();}};
 vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',context);
 assert.equal(context.window.Verdefy.getTracking().utm_id,'123456');assert.equal(context.window.Verdefy.getTracking().verdefy_pixel,config.id);assert.equal(body.type,'PageView');assert.equal(body.confirmedByProvider,undefined);context.window.Verdefy.track('InitiateCheckout');assert.equal(body.type,'InitiateCheckout');context.window.Verdefy.track('Purchase');assert.equal(body.type,'InitiateCheckout');
 context.location.origin='https://other.invalid';body=null;context.window={};vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',context);assert.equal(body,null);assert.equal(context.window.Verdefy,undefined);
});

test('tracker aceita alias exato e registra navegação SPA sem Purchase',()=>{
 const config={id:'12345678-1234-1234-1234-123456789012',origin:'https://old.invalid',origins:['https://old.invalid','https://new.invalid'],receiver:'https://receiver.invalid'};const sent=[];const location={origin:'https://new.invalid',pathname:'/video/',search:'?utm_id=123456'};
 const c={location,URLSearchParams,Date,crypto:{randomUUID:()=>config.id},history:{pushState(_s,_t,url){location.pathname=url;},replaceState(_s,_t,url){location.pathname=url;}},localStorage:{getItem(){return null;},setItem(){}},window:{addEventListener(){}},document:{dispatchEvent(){}},CustomEvent:class{},fetch(_u,o){sent.push(JSON.parse(o.body));return Promise.resolve();}};
 vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',c);c.history.pushState({},'', '/video/checkout');assert.deepEqual(sent.map(e=>e.type),['PageView','PageView','InitiateCheckout']);assert.equal(sent[2].tracking.utm_id,'123456');c.history.replaceState({},'','/video/checkout');assert.equal(sent.length,3);
});

test('o script emitido pelo bundle do Worker roda sem helpers do servidor',async()=>{
 const {transform}=createRequire(import.meta.resolve('wrangler'))('esbuild');
 const source=readFileSync(new URL('../services/sales/tracker.js',import.meta.url),'utf8')
   .replace('export function installTracker','function installTracker');
 const bundled=await transform(source+'\ninstallTracker.toString();',{keepNames:true});
 const emitted=vm.runInNewContext(bundled.code);
 const origin='https://store.invalid',sent=[];
 const context={location:{origin,pathname:'/whitepage-checkout',search:'?utm_id=12345'},window:{},URLSearchParams,
   crypto,document:{cookie:'',dispatchEvent(){}},CustomEvent,
   fetch:(_url,options)=>{sent.push(JSON.parse(options.body));return Promise.resolve();}};
 const config={id:crypto.randomUUID(),origin,receiver:'https://receiver.invalid'};
 vm.runInNewContext('('+emitted+')('+JSON.stringify(config)+')',context);
 assert.deepEqual(sent.map(event=>event.type),['PageView','InitiateCheckout']);
 assert.equal(sent[1].tracking.utm_id,'12345');
});

test('tracker cria _fbp/_fbc primários com consentimento e marca quando a página já tem o Pixel da Meta',()=>{
 const config={id:'12345678-1234-1234-1234-123456789012',origin:'https://store.invalid',receiver:'https://receiver.invalid'};
 const run=({fbq=false,consent=null,search='?fbclid=ABC'}={})=>{
  const jar={},bodies=[],storage=new Map(consent?[['verdefy:consent',consent]]:[]);
  const document={dispatchEvent(){},get cookie(){return Object.entries(jar).map(([k,v])=>k+'='+v).join('; ');},set cookie(v){if(/domain=/.test(v))return;const [kv]=v.split(';');const i=kv.indexOf('=');jar[kv.slice(0,i)]=kv.slice(i+1);}};
  const window=fbq?{fbq(){}}:{};
  const context={location:{origin:config.origin,hostname:'store.invalid',pathname:'/product',search},URLSearchParams,Date,Math,crypto:{randomUUID:()=>config.id},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},window,document,CustomEvent:class{},fetch:(u,o)=>{bodies.push(JSON.parse(o.body));return Promise.resolve();}};
  vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',context);
  return {jar,bodies,window};
 };
 const plain=run();
 assert.match(plain.jar._fbp,/^fb\.1\.\d+\.\d{10}$/);assert.match(plain.jar._fbc,/^fb\.1\.\d+\.ABC$/);
 assert.equal(plain.bodies[0].browserPixel,false);assert.equal(plain.bodies[0].fbp,plain.jar._fbp);
 const withPixel=run({fbq:true});assert.equal(withPixel.bodies[0].browserPixel,true);
 withPixel.window.Verdefy.track('InitiateCheckout',{eventId:'12345678-1234-1234-1234-123456789099'});
 assert.equal(withPixel.bodies.at(-1).browserPixel,false,'eventId compartilhado: o servidor também envia e a Meta deduplica');
 const denied=run({consent:'denied'});assert.equal(denied.jar._fbp,undefined);assert.equal(denied.jar._fbc,undefined);
});

test('checkoutData conta um início de checkout quando o endereço do checkout não é reconhecido',()=>{
 const config={id:'12345678-1234-1234-1234-123456789012',origin:'https://store.invalid',receiver:'https://receiver.invalid'};
 const run=pathname=>{const sent=[];const c={location:{origin:config.origin,pathname,search:'',href:config.origin+pathname},URLSearchParams,Date,crypto:{randomUUID:()=>config.id},localStorage:{getItem(){return null;},setItem(){}},window:{},document:{dispatchEvent(){}},CustomEvent:class{},fetch(_u,o){sent.push(JSON.parse(o.body).type);return Promise.resolve();}};vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',c);return {sent,c};};
 const page=run('/oferta');assert.deepEqual(page.sent,['PageView']);
 assert.equal(page.c.window.Verdefy.checkoutData().verdefy_pixel,config.id);page.c.window.Verdefy.checkoutData();
 assert.deepEqual(page.sent,['PageView','InitiateCheckout'],'um só início por página');
 const checkout=run('/finalizar-compra');checkout.c.window.Verdefy.checkoutData();
 assert.deepEqual(checkout.sent,['PageView','InitiateCheckout'],'sem repetir quando o endereço já contou');
});
