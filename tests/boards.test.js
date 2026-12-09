import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {handle,init} from '../dist/_worker.js';import {createSession} from '../dist/modules/app-session.js';import {storeOrder} from '../services/sales/worker.js';
import {siteFunnel} from '../dist/modules/site-funnel.js';import {clearExchangeCache} from '../dist/modules/exchange.js';
function db(){const sql=new DatabaseSync(':memory:');return {sql,prepare(q){const st=sql.prepare(q);let a=[];return {bind(...v){a=v;return this;},async run(){return {meta:{changes:Number(st.run(...a).changes)}};},async first(){return st.get(...a)||null;},async all(){return {results:st.all(...a)};}};},async batch(s){return Promise.all(s.map(x=>x.run()));}};}
const now=()=>new Date().toISOString();
const sale=(source,orderId,currency,amount)=>({source,orderId,status:'paid',amount,currency,createdAt:now(),paidAt:now(),confirmedByProvider:true,gateway:'teste',items:[{productId:'p',title:'P',quantity:1}],tracking:{}});
async function fixture(){
 const central=db();await init(central);
 await storeOrder(central,sale('loja-br','br-1','BRL',10000));await storeOrder(central,sale('oferta-es','es-1','USD',2000));
 const env={ADMIN_EMAIL:'owner@example.invalid',ADMIN_PASSWORD:'isolated-password',SESSION_SIGNING_KEY:'isolated-test-key'.repeat(4),CENTRAL_DB:central,
  META_CONNECTOR:{fetch:async r=>{const kind=new URL(r.url).pathname.split('/').pop();if(kind==='accounts')return Response.json({data:[]});return Response.json({data:[]});}}};
 const token=await createSession(env),headers={Cookie:'verdefy_session='+token};
 const get=path=>handle(new Request('https://verdefy-painel.pages.dev'+path,{headers}),env);
 const send=(method,path,body)=>handle(new Request('https://verdefy-painel.pages.dev'+path,{method,headers:{...headers,Origin:'https://verdefy-painel.pages.dev','Content-Type':'application/json'},body:body&&JSON.stringify(body)}),env);
 return {central,env,get,send};
}
// Cotação simulada: nada sai do computador. US$ 1 = R$ 5,00.
function offlineQuote(){const real=globalThis.fetch;clearExchangeCache();globalThis.fetch=async url=>{if(String(url).includes('olinda.bcb'))return Response.json({value:[{cotacaoVenda:5,dataHoraCotacao:new Date(Date.now()-10800000).toISOString().slice(0,10)+' 13:00:00.000'}]});throw Error('sem rede no teste');};return ()=>{globalThis.fetch=real;clearExchangeCache();};}

test('dashboard por loja: vendas em dólar só na dashboard dela, convertidas para reais; a Principal fica sem elas',async()=>{
 const restore=offlineQuote();try{
  const {get,send}=await fixture();
  const list=await(await get('/api/boards')).json();assert.deepEqual(list.boards,[]);assert.ok(list.options.sources.some(s=>s.source==='oferta-es'));
  const created=await send('POST','/api/boards',{name:'Espanha (USD)',sources:['oferta-es'],accounts:[],pixels:[]});assert.equal(created.status,200);const board=(await created.json()).board;
  const es=await(await get('/api/dashboard?phase=sales&preset=today&board='+board.id)).json();
  assert.equal(es.board.name,'Espanha (USD)');assert.equal(es.stats.revenue,10000);assert.equal(es.stats.paid,1);assert.equal(es.salesConversion.rates.USD.rate,5);
  assert.equal(es.orders[0].originalAmount,2000);assert.equal(es.orders[0].originalCurrency,'USD');
  const main=await(await get('/api/dashboard?phase=sales&preset=today')).json();assert.equal(main.board.id,'main');assert.equal(main.stats.revenue,10000);assert.equal(main.stats.paid,1);assert.equal(main.stats.allTimeRevenue,10000);
  // a mesma loja não pode estar em duas dashboards; nome repetido e "Principal" recusados
  assert.equal((await send('POST','/api/boards',{name:'Outra',sources:['oferta-es'],accounts:[],pixels:[]})).status,409);
  assert.equal((await send('POST','/api/boards',{name:'principal',sources:['loja-br'],accounts:[],pixels:[]})).status,400);
  assert.equal((await send('POST','/api/boards',{name:'Fantasma',sources:['nao-existe'],accounts:[],pixels:[]})).status,400);
  assert.equal((await get('/api/dashboard?phase=sales&board=b000000000000')).status,400);
  // sem origem do painel, nada é gravado
  const forged=await handle(new Request('https://verdefy-painel.pages.dev/api/boards',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}),(await fixture()).env);assert.notEqual(forged.status,200);
  // apagar: a loja volta para a Principal
  assert.equal((await send('DELETE','/api/boards?id='+board.id)).status,200);
  const back=await(await get('/api/dashboard?phase=sales&preset=today')).json();assert.equal(back.stats.revenue,20000);
 }finally{restore();}
});

test('sem cotação a venda em dólar fica fora (não vira zero nem é somada em dólar como se fosse real)',async()=>{
 const real=globalThis.fetch;clearExchangeCache();globalThis.fetch=async()=>{throw Error('sem rede no teste');};try{
  const {get,send}=await fixture();const board=(await(await send('POST','/api/boards',{name:'Espanha',sources:['oferta-es'],accounts:[],pixels:[]})).json()).board;
  const es=await(await get('/api/dashboard?phase=sales&preset=today&board='+board.id)).json();assert.equal(es.stats.paid,0);assert.equal(es.salesConversion.unconverted,1);
 }finally{globalThis.fetch=real;clearExchangeCache();}
});

test('funil por dashboard: só os pixels dela; a Principal não conta os pixels das outras',async()=>{
 const central=db();central.sql.exec("CREATE TABLE tracking_events(id TEXT PRIMARY KEY,pixel_id TEXT NOT NULL,at INTEGER NOT NULL,tracking TEXT);CREATE TABLE tracking_pixel_sources(pixel_id TEXT PRIMARY KEY,source TEXT NOT NULL);");
 const at=Date.now();let n=0;for(const [pixel,type] of [['px-br','PageView'],['px-br','PageView'],['px-es','PageView'],['px-es','InitiateCheckout']])central.sql.prepare('INSERT INTO tracking_events VALUES(?,?,?,?)').run('e'+(n++),pixel,at,JSON.stringify({_event_type:type}));
 const p={start:at-1000,end:at+1000},f={products:'all',project:'all',account:'all',business:'all',campaign:'all'};
 assert.deepEqual(await siteFunnel(central,p,{...f,boardPixels:{include:['px-es']}},[]),{views:1,checkouts:1});
 assert.deepEqual(await siteFunnel(central,p,{...f,boardPixels:{exclude:['px-es']}},[]),{views:2,checkouts:0});
 assert.equal((await siteFunnel(central,p,{...f,boardPixels:{include:[]}},[])).views,null);
});
