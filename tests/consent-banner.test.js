import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {DatabaseSync} from 'node:sqlite';
import {integrationSettings,initIntegrations} from '../dist/modules/integration-settings.js';import receiver from '../services/sales/worker.js';
// Sem aviso de cookies (decisão do proprietário, 08/12/2026): o /verdefy.js servido não cria caixa nenhuma e a medição segue igual.
function database(){const sql=new DatabaseSync(':memory:');return {prepare(q){const statement=sql.prepare(q);let params=[];return {bind(...v){params=v;return this;},async run(){const d=statement.run(...params);return {meta:{changes:Number(d.changes)}};},async first(){return statement.get(...params)||null;},async all(){return {results:statement.all(...params)};}};},async batch(statements){return Promise.all(statements.map(s=>s.run()));}};}
async function bundle(){
 const DB=database();await initIntegrations(DB);
 const created=await integrationSettings(new Request('https://panel.invalid/api/integrations',{method:'POST',body:JSON.stringify({action:'pixel',name:'Loja',origin:'https://store.invalid'})}),DB,async()=>[]);
 const pixel=await created.json();
 const res=await receiver.fetch(new Request('https://receiver.invalid/verdefy.js?pixel='+pixel.id),{DB});
 assert.equal(res.status,200);assert.equal(res.headers.get('Cache-Control'),'no-store');
 return {src:await res.text(),id:pixel.id};
}
function run(src,{stored=null,search='?utm_id=123&fbclid=ABC',dataset={banner:'off',policy:'/privacidade'}}={}){
 const jar={},sent=[],created=[],storage=new Map(stored?[['verdefy:consent',stored]]:[]);
 const document={currentScript:{dataset},body:{append:x=>created.push(x)},createElement:t=>{created.push(t);return {style:{},setAttribute(){},append(){}};},getElementById:()=>null,addEventListener(){},dispatchEvent(){},
  get cookie(){return Object.entries(jar).map(([k,v])=>k+'='+v).join('; ');},set cookie(v){const [kv]=v.split(';');const i=kv.indexOf('=');jar[kv.slice(0,i)]=kv.slice(i+1);}};
 const window={};
 const context={window,document,location:{origin:'https://store.invalid',hostname:'store.invalid',pathname:'/product',search,href:'https://store.invalid/product'+search},URLSearchParams,Date,Math,JSON,crypto:{randomUUID:()=>'12345678-1234-1234-1234-123456789012'},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem:()=>null,setItem(){}},CustomEvent:class{},fetch:(u,o)=>{sent.push({u,o,body:JSON.parse(o.body)});return Promise.resolve();}};
 vm.runInNewContext(src,context);
 return {jar,sent,created,window,storage};
}
test('bundle servido não tem aviso de cookies e não cria elemento na página',async()=>{
 const {src}=await bundle();
 for(const s of ['Aceitar','Recusar','Preferências de cookies','verdefy-consent'])assert.equal(src.includes(s),false,s);
 const page=run(src);assert.deepEqual(page.created,[]);
 const old=run(src,{dataset:{policy:'/privacidade',mode:'opt-in'}});assert.deepEqual(old.created,[]);
});
test('sem escolha gravada: grava _fbp/_fbc, consent "unset" e envia PageView com keepalive',async()=>{
 const {src,id}=await bundle();const page=run(src);
 assert.match(page.jar._fbp,/^fb\.1\.\d+\.\d{10}$/);assert.match(page.jar._fbc,/^fb\.1\.\d+\.ABC$/);
 const t=page.window.Verdefy.getTracking();assert.equal(t.consent,'unset');assert.equal(t.fbp,page.jar._fbp);assert.equal(t.utm_id,'123');assert.equal(t.verdefy_pixel,id);
 assert.equal(page.sent[0].u,'https://receiver.invalid/v1/events');assert.equal(page.sent[0].o.keepalive,true);assert.equal(page.sent[0].body.type,'PageView');assert.equal(page.sent[0].body.consent,'unset');
 assert.equal(JSON.parse(page.storage.get('verdefy:'+id)).utm_id,'123');
 for(const k of ['setConsent','getConsent','getTracking','track','checkoutData','openConsent'])assert.equal(typeof page.window.Verdefy[k],'function',k);
});
test('openConsent é chamável, não lança e não cria nada; recusa gravada continua valendo',async()=>{
 const {src}=await bundle();const page=run(src);
 assert.equal(page.window.Verdefy.openConsent(),'');assert.deepEqual(page.created,[]);
 const denied=run(src,{stored:'denied'});assert.equal(denied.jar._fbp,undefined);assert.equal(denied.jar._fbc,undefined);
 assert.equal(denied.window.Verdefy.getTracking().fbp,'');assert.equal(denied.window.Verdefy.openConsent(),'denied');assert.deepEqual(denied.created,[]);
});
