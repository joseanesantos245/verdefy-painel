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
