import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {DatabaseSync} from 'node:sqlite';
import {installTracker} from '../services/sales/tracker.js';
import {enqueueCapi,initCapi,customData} from '../services/sales/capi.js';
import {initIntegrations} from '../dist/modules/integration-settings.js';
import sales from '../services/sales/worker.js';

const config={id:'12345678-1234-1234-1234-123456789012',origin:'https://store.invalid',receiver:'https://receiver.invalid'};
const product={'@context':'https://schema.org','@graph':[{'@type':'WebSite',name:'Loja'},{'@type':'Product',name:'Escova Secadora',sku:'SKU-1',offers:{'@type':'Offer',price:'89,90',priceCurrency:'BRL'}}]};
// Elemento mínimo: casa seletores simples por tag ou classe (o rastreador só usa listas desses).
const element=({tag='button',cls='',text='',href='',form=null,inputs=[]}={})=>({tag,cls,innerText:text,getAttribute:k=>k==='href'?href:null,parentElement:null,closest:()=>form,querySelector:sel=>inputs.some(i=>sel.includes(i))?{}:null,matches(sel){return sel.split(',').map(s=>s.trim()).some(s=>s===this.tag||(this.cls&&s==='.'+this.cls));}});

function page({pathname='/produtos/escova',search='',jsonld=product,fbq=false,consent=null,checkoutAttr=null}={}){
 const sent=[],fbqCalls=[],handlers={},storage=new Map(consent?[['verdefy:consent',consent]]:[]);let n=0;
 const document={readyState:'complete',cookie:'',dispatchEvent(){},addEventListener(type,fn){handlers[type]=fn;},
  querySelectorAll:sel=>sel.includes('ld+json')&&jsonld?[{textContent:JSON.stringify(jsonld)}]:[],querySelector:sel=>sel.includes('pixel='+config.id)?{getAttribute:k=>k==='data-initiate-checkout'?checkoutAttr:null}:null};
 const window=fbq?{fbq:(...a)=>fbqCalls.push(a)}:{};
 const context={location:{origin:config.origin,hostname:'store.invalid',pathname,search,href:config.origin+pathname+search},URLSearchParams,Date,Math,
  crypto:{randomUUID:()=>'00000000-0000-4000-8000-'+String(++n).padStart(12,'0')},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},window,document,CustomEvent:class{},
  fetch:(_u,o)=>{sent.push(JSON.parse(o.body));return Promise.resolve();}};
 vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',context);
 return {sent,fbqCalls,handlers,window,types:()=>sent.map(e=>e.type)};
}

test('página de produto envia Ver conteúdo com produto, valor e ID anônimo; clique no carrinho envia Adicionar ao carrinho',()=>{
 const p=page();
 assert.deepEqual(p.types(),['PageView','ViewContent']);
 const view=p.sent[1];
 assert.deepEqual(view.data,{content_type:'product',content_name:'Escova Secadora',content_ids:['SKU-1'],value:89.9,currency:'BRL'});
 assert.match(view.visitorId,/^[-a-f0-9]{36}$/);assert.equal(view.tracking.visitor_id,view.visitorId);assert.equal(view.browserPixel,false);
 p.handlers.click({target:element({text:'Adicionar ao carrinho'})});
 p.handlers.click({target:element({text:'Adicionar ao carrinho'})});
 assert.deepEqual(p.types(),['PageView','ViewContent','AddToCart'],'clique duplo conta uma vez');
 assert.equal(p.sent[2].data.value,89.9);assert.equal(p.sent[2].data.content_ids[0],'SKU-1');
 p.handlers.click({target:element({tag:'a',href:'https://wa.me/5500000000000'})});
 p.handlers.click({target:element({tag:'a',href:'https://wa.me/5500000000000'})});
 p.handlers.click({target:element({text:'Ver detalhes'})});
 assert.deepEqual(p.types().slice(3),['Contact'],'WhatsApp vira Contato uma vez; botão qualquer não é carrinho');
 p.handlers.submit({target:element({tag:'form',inputs:['type=email']})});
 p.handlers.submit({target:element({tag:'form',inputs:['type=email']})});
 assert.equal(p.types().filter(t=>t==='Lead').length,1);
});

test('botão de comprar de low ticket e classe de carrinho contam; dentro do checkout não; busca vira Pesquisa',()=>{
 const p=page({pathname:'/oferta',jsonld:null,search:'?q=escova%20rosa'});
 assert.deepEqual(p.types(),['PageView','Search']);assert.equal(p.sent[1].data.search_string,'escova rosa');
 p.handlers.click({target:element({tag:'a',text:'Quero o meu agora!'})});
 assert.equal(p.types().at(-1),'AddToCart');assert.equal(p.sent.at(-1).data.value,undefined,'sem preço na página, sem valor inventado');
 const shop=page({pathname:'/loja',jsonld:null});
 shop.handlers.click({target:element({cls:'add_to_cart_button',text:'+'})});assert.equal(shop.types().at(-1),'AddToCart');
 const checkout=page({pathname:'/checkout',jsonld:product});
 assert.deepEqual(checkout.types(),['PageView','InitiateCheckout'],'checkout não é Ver conteúdo');
 checkout.handlers.click({target:element({text:'Comprar agora'})});
 checkout.handlers.submit({target:element({tag:'form',inputs:['type=email']})});
 assert.deepEqual(checkout.types(),['PageView','InitiateCheckout'],'pagar no checkout não é carrinho nem Lead');
});

test('com Pixel da Meta na página, o Verdefy dispara o fbq com o mesmo eventID; recusa de cookies corta ID e fbq',()=>{
 const p=page({fbq:true});
 const view=p.sent.find(e=>e.type==='ViewContent');
 assert.deepEqual(JSON.parse(JSON.stringify(p.fbqCalls[0])),['track','ViewContent',view.data,{eventID:view.eventId}]);
 assert.equal(view.browserPixel,false,'servidor também envia; a Meta deduplica pelo ID');
 assert.equal(p.sent[0].browserPixel,true,'PageView continua só pelo navegador quando há fbq');
 const denied=page({fbq:true,consent:'denied'});
 assert.equal(denied.fbqCalls.length,0);assert.ok(denied.sent.every(e=>!e.visitorId&&!e.tracking.visitor_id));
 assert.equal(p.window.Verdefy.track('Purchase'),undefined,'compra só sai do servidor');
});

function database(){const s=new DatabaseSync(':memory:');return {prepare(q){const st=s.prepare(q);let p=[];return {bind(...v){p=v;return this;},async run(){return {meta:{changes:Number(st.run(...p).changes)}};},async first(){return st.get(...p)||null;},async all(){return {results:st.all(...p)};}};},async batch(a){return Promise.all(a.map(s=>s.run()));}};}
async function fixture(){const db=database();await initIntegrations(db);await initCapi(db);await db.prepare('INSERT INTO tracking_pixels VALUES(?,?,?,?)').bind(config.id,'Isolated',config.origin,0).run();await db.prepare('INSERT INTO capi_destinations VALUES(?,?,?,?,?)').bind(config.id,'123','987',1,0).run();return db;}
const sha=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const visitor='00000000-0000-4000-8000-000000000001';

test('servidor envia Ver conteúdo e carrinho com custom_data limpo e external_id cifrado do visitante',async()=>{
 const db=await fixture();
 assert.equal(await enqueueCapi(db,{tracker:config.id,eventId:'vc-1',name:'ViewContent',at:Date.now(),url:config.origin+'/produtos/x',custom:{value:89.9,content_ids:['SKU-1',{}],content_name:'Escova',content_type:'hack',em:'x@y.z'},user:{visitorId:visitor,fbp:'fb.1.1.1'}}),'queued');
 const body=JSON.parse((await db.prepare('SELECT body FROM capi_outbox').first()).body);
 assert.equal(body.event_name,'ViewContent');
 assert.deepEqual(body.custom_data,{value:89.9,currency:'BRL',content_ids:['SKU-1'],content_name:'Escova'});
 assert.equal(body.user_data.external_id,await sha(visitor));assert.equal(body.user_data.em,undefined);
 assert.equal(await enqueueCapi(db,{tracker:config.id,eventId:'x',name:'Unexpected',at:Date.now(),url:config.origin}),'invalid');
 assert.equal(await enqueueCapi(db,{tracker:config.id,eventId:'atc',name:'AddToCart',at:Date.now(),url:config.origin,user:{visitorId:visitor,consent:'denied'}}),'no_consent');
 const store='b'.repeat(64);
 await enqueueCapi(db,{tracker:config.id,eventId:'p-1',name:'Purchase',at:Date.now(),value:8990,url:config.origin+'/obrigado',user:{visitorId:visitor,hashed:{external_id:store}}});
 const purchase=JSON.parse((await db.prepare("SELECT body FROM capi_outbox WHERE event_id='p-1'").first()).body);
 assert.deepEqual(purchase.user_data.external_id,[store,await sha(visitor)],'compra liga o cliente da loja ao mesmo visitante');
 assert.deepEqual(purchase.custom_data,{content_type:'product',value:89.9,currency:'BRL'});
 assert.deepEqual(customData({value:-1,num_items:2.5,search_string:'  '}),{});
});

test('recebedor público aceita os eventos novos do site e recusa os que só o servidor manda',async()=>{
 const db=await fixture();const env={DB:db};
 const post=d=>sales.fetch(new Request('https://receiver.invalid/v1/events',{method:'POST',headers:{'Content-Type':'application/json',Origin:config.origin},body:JSON.stringify({pixel:config.id,consent:'granted',path:'/produtos/x',tracking:{},browserPixel:false,...d})}),env,{});
 assert.equal((await post({eventId:'12345678-1234-1234-1234-0000000000a1',type:'AddToCart',visitorId:visitor,data:{value:49.9,content_ids:['SKU-9']}})).status,200);
 const row=await db.prepare("SELECT body FROM capi_outbox WHERE event_id='12345678-1234-1234-1234-0000000000a1'").first();
 const body=JSON.parse(row.body);assert.equal(body.event_name,'AddToCart');assert.equal(body.custom_data.value,49.9);assert.equal(body.user_data.external_id,await sha(visitor));
 assert.equal((await post({eventId:'12345678-1234-1234-1234-0000000000b2',type:'Purchase'})).status,400,'Purchase continua só do servidor');
 assert.equal((await post({eventId:'12345678-1234-1234-1234-0000000000b3',type:'AddPaymentInfo',data:{value:49.9,currency:'BRL',content_ids:['SKU-9']}})).status,200,'AddPaymentInfo marcado no site é aceito');
});

test('o /tracker.js servido (sem helper __name) não tem nenhuma chamada a __name, nem na criação do _fbp',async()=>{
 const {createRequire}=await import('node:module');const {readFileSync}=await import('node:fs');
 const {transform}=createRequire(import.meta.resolve('wrangler'))('esbuild');
 const source=readFileSync(new URL('../services/sales/tracker.js',import.meta.url),'utf8').replace('export function installTracker','function installTracker');
 const emitted=vm.runInNewContext((await transform(source+'\ninstallTracker.toString();',{keepNames:true})).code);
 assert.equal(emitted.split('__name(').length-1,0);
});

test('início de checkout com Pixel da Meta: o Verdefy dispara no fbq com o mesmo eventID e o servidor envia junto (não some)',()=>{
 const p=page({pathname:'/checkout',jsonld:null,fbq:true});
 const ic=p.sent.find(e=>e.type==='InitiateCheckout');
 assert.ok(ic,'início de checkout enviado');
 assert.equal(ic.browserPixel,false,'servidor também envia');
 assert.deepEqual(JSON.parse(JSON.stringify(p.fbqCalls.find(c=>c[1]==='InitiateCheckout'))),['track','InitiateCheckout',{},{eventID:ic.eventId}]);
 p.window.Verdefy.checkoutData();
 assert.equal(p.types().filter(t=>t==='InitiateCheckout').length,1,'checkoutData não repete');
 assert.equal(p.fbqCalls.filter(c=>c[1]==='InitiateCheckout').length,1);
});

test('data-initiate-checkout="page": a página dispara o seu fbq e o Verdefy não repete no navegador nem no servidor',()=>{
 const p=page({pathname:'/checkout',jsonld:null,fbq:true,checkoutAttr:'page'});
 const ic=p.sent.find(e=>e.type==='InitiateCheckout');
 assert.equal(ic.browserPixel,true,'o servidor não reenvia');
 assert.equal(p.fbqCalls.filter(c=>c[1]==='InitiateCheckout').length,0,'nada no fbq pelo Verdefy');
 const semFbq=page({pathname:'/checkout',jsonld:null,checkoutAttr:'page'});
 assert.equal(semFbq.sent.find(e=>e.type==='InitiateCheckout').browserPixel,false,'sem Pixel da Meta (bloqueado), o servidor envia');
});

test('Verdefy.track("InitiateCheckout") manual conta como o início da página: checkoutData não manda outro',()=>{
 const p=page({pathname:'/oferta',jsonld:null,fbq:true});
 p.window.Verdefy.track('InitiateCheckout',{data:{value:10,currency:'BRL'}});
 p.window.Verdefy.checkoutData();
 assert.equal(p.types().filter(t=>t==='InitiateCheckout').length,1);
 assert.equal(p.fbqCalls.filter(c=>c[1]==='InitiateCheckout').length,1);
});
