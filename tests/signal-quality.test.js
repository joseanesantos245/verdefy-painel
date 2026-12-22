// Qualidade de sinal para a Meta: eventos completos, identificação hasheada e opções da linha do script.
import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {DatabaseSync} from 'node:sqlite';
import {installTracker} from '../services/sales/tracker.js';
import {enqueueCapi,initCapi,customData,orderCustom} from '../services/sales/capi.js';
import {initIntegrations} from '../dist/modules/integration-settings.js';

const config={id:'12345678-1234-1234-1234-123456789012',origin:'https://store.invalid',receiver:'https://receiver.invalid'};
const sha=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(b=>b.toString(16).padStart(2,'0')).join('');

function page({pathname='/oferta',search='',hash='',attrs={},fbq=false,cookie='',storage=new Map(),session=new Map()}={}){
 const sent=[],urls=[],fbqCalls=[],handlers={};let n=0;
 const jar={};for(const part of cookie.split('; ')){if(!part)continue;const i=part.indexOf('=');jar[part.slice(0,i)]=part.slice(i+1);}
 const document={readyState:'complete',referrer:'https://www.google.com/search?q=escova',dispatchEvent(){},addEventListener(type,fn){handlers[type]=fn;},
  get cookie(){return Object.entries(jar).map(([k,v])=>k+'='+v).join('; ');},
  set cookie(v){const [kv]=v.split(';');const i=kv.indexOf('=');jar[kv.slice(0,i)]=kv.slice(i+1);},
  querySelectorAll:()=>[],querySelector:sel=>sel.includes('pixel='+config.id)?{getAttribute:k=>attrs[k]??null}:null};
 const window=fbq?{fbq:(...a)=>fbqCalls.push(a),addEventListener(type,fn){handlers['window:'+type]=fn;}}:{addEventListener(type,fn){handlers['window:'+type]=fn;}};
 const location={origin:config.origin,hostname:'store.invalid',pathname,search,hash,href:config.origin+pathname+search+hash};
 const context={location,URLSearchParams,Date,Math,TextEncoder,
  crypto:{randomUUID:()=>'00000000-0000-4000-8000-'+String(++n).padStart(12,'0'),subtle:crypto.subtle},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  sessionStorage:{getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,v)},
  window,document,CustomEvent:class{},history:{pushState(){},replaceState(){}},
  fetch:(u,o)=>{urls.push(u);sent.push(JSON.parse(o.body));return Promise.resolve();}};
 vm.runInNewContext('('+installTracker.toString()+')('+JSON.stringify(config)+')',context);
 return {sent,urls,fbqCalls,handlers,window,location,jar,storage,types:()=>sent.map(e=>e.type)};
}
const el=(attrs={},extra={})=>({innerText:'',parentElement:null,closest:()=>null,
 getAttribute:k=>attrs[k]??null,
 matches(sel){return sel.split(',').map(s=>s.trim()).some(s=>s==='button'||(s==='[data-verdefy-event]'&&attrs['data-verdefy-event']));},...extra});

test('botão marcado com data-verdefy-event envia evento com produto e valor, sem adivinhar texto',()=>{
 const p=page();
 p.handlers.click({target:el({'data-verdefy-event':'AddToCart','data-verdefy-content-id':'pistola-deko','data-verdefy-content-name':'Pistola Deko','data-verdefy-value':'89,90','data-verdefy-num-items':'2'})});
 const atc=p.sent.at(-1);
 assert.equal(atc.type,'AddToCart');
 assert.deepEqual(atc.data,{content_type:'product',content_ids:['pistola-deko'],content_name:'Pistola Deko',value:89.9,currency:'BRL',num_items:2});
 p.handlers.click({target:el({'data-verdefy-event':'Purchase'})});
 assert.equal(p.types().filter(t=>t==='Purchase').length,0,'Purchase marcado no site nunca sai do navegador');
});

test('identify cifra e-mail/telefone/nome no navegador e os eventos seguintes levam só o hash',async()=>{
 const p=page({attrs:{'data-meta-pixel':'1511687390847987'},fbq:true});
 const hashed=await p.window.Verdefy.identify({email:'  Maria@Exemplo.com ',phone:'(83) 99999-0000',name:'Maria da Silva',city:'João Pessoa',state:'PB',zip:'58000-000'});
 assert.equal(hashed.em,await sha('maria@exemplo.com'));
 assert.equal(hashed.ph,await sha('5583999990000'));
 assert.equal(hashed.fn,await sha('maria'));assert.equal(hashed.ln,await sha('silva'));
 assert.equal(hashed.ct,await sha('joao pessoa'));assert.equal(hashed.st,await sha('pb'));assert.equal(hashed.zp,await sha('58000000'));
 assert.ok(!JSON.stringify(p.storage.get('verdefy:identity')).includes('maria@exemplo'),'texto puro não é guardado');
 assert.ok(p.fbqCalls.some(c=>c[0]==='init'&&c[1]==='1511687390847987'&&c[2].em===hashed.em),'correspondência avançada no Pixel');
 p.window.Verdefy.track('InitiateCheckout',{data:{value:89.9,currency:'BRL'}});
 const ic=p.sent.at(-1);
 assert.equal(ic.hashed.em,hashed.em);assert.equal(ic.tracking.hashed.ph,hashed.ph);
 const checkout=p.window.Verdefy.checkoutData();
 assert.equal(checkout.hashed.em,hashed.em);
 assert.equal(checkout.landing_page,'/oferta');assert.equal(checkout.referrer,'https://www.google.com/search');
 assert.match(checkout.session_id,/^[-a-f0-9]{36}$/);
});

test('campo de e-mail/telefone preenchido identifica sozinho; data-identify=off desliga',async()=>{
 const p=page({pathname:'/pistolatl/cep'});
 assert.deepEqual(p.types(),['PageView','InitiateCheckout'],'rota /cep é checkout');
 const field=(sel,value)=>({value,matches:s=>s.includes(sel)});
 p.handlers.change({target:field('type=email','joao@exemplo.com')});
 await new Promise(r=>setTimeout(r,10));
 p.window.Verdefy.track('AddPaymentInfo',{data:{value:89.9}});
 assert.equal(p.sent.at(-1).hashed.em,await sha('joao@exemplo.com'));
 const off=page({attrs:{'data-identify':'off'}});
 off.handlers.change({target:field('type=email','joao@exemplo.com')});
 await new Promise(r=>setTimeout(r,10));
 off.window.Verdefy.track('Lead');
 assert.equal(off.sent.at(-1).hashed,undefined);
});

test('clique novo atualiza o _fbc; data-pageview=verdefy manda visita dos dois lados; receiver same-origin',()=>{
 const p=page({search:'?fbclid=NOVOCLIQUE',cookie:'_fbc=fb.1.1700000000000.CLICKANTIGO; _fbp=fb.1.1700000000000.1234567890',
  attrs:{'data-pageview':'verdefy','data-receiver':'same-origin'},fbq:true});
 assert.ok(p.jar._fbc.endsWith('.NOVOCLIQUE'),'fbc fresco do clique atual');
 const pv=p.sent[0];
 assert.equal(pv.type,'PageView');assert.equal(pv.browserPixel,false,'servidor também envia a visita');
 assert.deepEqual(JSON.parse(JSON.stringify(p.fbqCalls[0])),['track','PageView',{},{eventID:pv.eventId}]);
 assert.equal(p.urls[0],'/v1/events','evento pelo domínio da própria loja');
});

test('loja #/produto e #/checkout com data-hash-routes detecta ViewContent e InitiateCheckout',()=>{
 const p=page({pathname:'/',hash:'#/produto/pistola-deko',attrs:{'data-hash-routes':'on'}});
 const vc=p.sent.find(e=>e.type==='ViewContent');
 assert.ok(vc,'ViewContent da rota hash');assert.deepEqual(vc.data.content_ids,['pistola-deko']);
 p.location.hash='#/checkout';p.handlers['window:hashchange']();
 assert.ok(p.types().includes('InitiateCheckout'));
});

test('Purchase e AddPaymentInfo do servidor levam produto, quantidade e pedido',async()=>{
 assert.deepEqual(orderCustom([{productId:'pistola-deko',title:'Pistola Deko',quantity:2}],'pedido-1'),
  {content_type:'product',contents:[{id:'pistola-deko',quantity:2}],content_ids:['pistola-deko'],num_items:2,content_name:'Pistola Deko',order_id:'pedido-1'});
 assert.deepEqual(customData({contents:[{id:'SKU-1',quantity:3,item_price:29.9}],order_id:'p-9'}),
  {contents:[{id:'SKU-1',quantity:3,item_price:29.9}],content_ids:['SKU-1'],num_items:3,content_type:'product',order_id:'p-9'});
 const s=new DatabaseSync(':memory:');
 const db={prepare(q){const st=s.prepare(q);let p=[];return {bind(...v){p=v;return this;},
  async run(){return {meta:{changes:Number(st.run(...p).changes)}};},async first(){return st.get(...p)||null;},
  async all(){return {results:st.all(...p)};}};},async batch(a){return Promise.all(a.map(x=>x.run()));}};
 await initIntegrations(db);await initCapi(db);
 await db.prepare('INSERT INTO tracking_pixels VALUES(?,?,?,?)').bind(config.id,'Loja',config.origin,0).run();
 await db.prepare('INSERT INTO capi_destinations VALUES(?,?,?,?,?)').bind(config.id,'123','987',1,0).run();
 const hashed={em:'a'.repeat(64),ph:'b'.repeat(64)};
 assert.equal(await enqueueCapi(db,{tracker:config.id,eventId:'pix_pedido-1',name:'Purchase',at:Date.now(),value:17980,
  items:[{productId:'pistola-deko',title:'Pistola Deko',quantity:2}],orderId:'pedido-1',
  url:config.origin+'/obrigado',user:{fbp:'fb.1.1.1',hashed}}),'queued');
 const body=JSON.parse((await db.prepare("SELECT body FROM capi_outbox WHERE event_id='pix_pedido-1'").first()).body);
 assert.deepEqual(body.custom_data,{content_type:'product',contents:[{id:'pistola-deko',quantity:2}],
  content_ids:['pistola-deko'],num_items:2,content_name:'Pistola Deko',order_id:'pedido-1',value:179.8,currency:'BRL'});
 assert.equal(body.user_data.em,hashed.em);assert.equal(body.user_data.ph,hashed.ph);
});

test('InitiateCheckout nasce com valor/produto do último ViewContent/AddToCart',()=>{
 const p=page({pathname:'/produto/escova'});
 p.handlers.click({target:el({'data-verdefy-event':'AddToCart','data-verdefy-content-id':'escova-rosa','data-verdefy-value':'37.90'})});
 p.window.Verdefy.checkoutData();
 const ic=p.sent.find(e=>e.type==='InitiateCheckout');
 assert.equal(ic.data.value,37.9);
 assert.deepEqual(ic.data.content_ids,['escova-rosa']);
 assert.ok(ic.fbc===undefined||typeof ic.fbc==='string');
});

test('UTM nova sem fbclid não apaga o clique do anúncio salvo',()=>{
 const storage=new Map(),session=new Map();
 page({search:'?utm_source=FB&fbclid=CLIQUE1',storage,session});
 const p2=page({search:'?utm_source=FB&utm_campaign=Nova',storage,session});
 const tracking=p2.window.Verdefy.checkoutData();
 assert.equal(tracking.fbclid,'CLIQUE1');
 assert.ok(String(tracking.fbc||'').endsWith('CLIQUE1'),'fbc presente a partir do clique salvo');
});
