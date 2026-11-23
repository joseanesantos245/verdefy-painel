import test from 'node:test';import assert from 'node:assert/strict';
import {batchRead,batchItems,runBatch} from '../services/meta/src/batch-read.js';

const env={META_GRAPH_API_VERSION:'v26.0'};
const reply=items=>Response.json(items.map(body=>body===null?null:{code:body.error?400:200,body:JSON.stringify(body)}));
const urlFor=q=>new URL('https://meta.internal/api/central-meta/insights?'+q);
const accounts=Array.from({length:14},(_,i)=>String(1000000+i));

test('quatorze contas usam uma única requisição Graph e preservam a conta de cada linha',async()=>{
 const calls=[];const fetcher=async(url,init)=>{calls.push({url,init});const batch=JSON.parse(new URLSearchParams(init.body.toString()).get('batch'));return reply(batch.map(b=>{const id=b.relative_url.match(/act_(\d+)/)[1];return {data:[{campaign_id:'9'+id,spend:'1.00',inline_link_clicks:'5',actions:[{action_type:'landing_page_view',value:'4'}]}]};}));};
 const {items}=batchItems('insights',urlFor('accounts='+accounts.join(',')+'&since=2026-11-22&until=2026-11-22'));
 const rows=await batchRead(env,'isolated-token','insights',items,fetcher);
 assert.equal(calls.length,1);assert.equal(calls[0].init.method,'POST');assert.equal(calls[0].init.headers.Authorization,'Bearer isolated-token');
 assert.equal(rows.length,14);assert.deepEqual(rows.map(r=>r.account_id),accounts);
 const first=JSON.parse(new URLSearchParams(calls[0].init.body.toString()).get('batch'))[0].relative_url;
 assert.match(first,/^act_1000000\/insights\?/);assert.equal(calls[0].url,'https://graph.facebook.com/v26.0/');assert.match(decodeURIComponent(first),/time_range=\{"since":"2026-11-22","until":"2026-11-22"\}/);assert.match(first,/level=campaign/);
});

test('paginação segue apenas a conta com próxima página e recusa de campos estendidos usa campos mínimos',async()=>{
 let round=0;const seen=[];const fetcher=async(url,init)=>{round++;const batch=JSON.parse(new URLSearchParams(init.body.toString()).get('batch'));seen.push(batch.map(b=>b.relative_url));return reply(batch.map(b=>{
  if(b.relative_url.includes('act_1000000')&&!b.relative_url.includes('after='))return {data:[{campaign_id:'a1'}],paging:{next:'x',cursors:{after:'CUR'}}};
  if(b.relative_url.includes('act_1000000'))return {data:[{campaign_id:'a2'}]};
  if(b.relative_url.includes('bid_strategy'))return {error:{code:100,message:'campo'}};
  return {data:[{id:'c1'}]};}));};
 const {items}=batchItems('campaigns',new URL('https://meta.internal/api/central-meta/campaigns?accounts=1000000,1000001'));
 const rows=await batchRead(env,'t','campaigns',items,fetcher);
 assert.equal(round,2);assert.equal(seen[1].length,2);assert.ok(seen[1].some(u=>u.includes('after=CUR')));assert.ok(seen[1].some(u=>u.includes('act_1000001')&&!u.includes('bid_strategy')));
 assert.deepEqual(rows.map(r=>[r.account_id,r.campaign_id||r.id]),[['1000000','a1'],['1000000','a2'],['1000001','c1']]);
});

test('erro de uma conta não vira zero: a consulta inteira falha com mensagem sem token',async()=>{
 const fetcher=async(url,init)=>{const batch=JSON.parse(new URLSearchParams(init.body.toString()).get('batch'));return reply(batch.map((b,i)=>i?{error:{code:190,message:'Invalid token '+'x'.repeat(50)}}:{data:[]}));};
 const {items}=batchItems('insights',urlFor('accounts=1000000,1000001&maximum=true'));
 const r=await runBatch(env,'t','insights',items,fetcher),d=await r.json();
 assert.equal(r.status,502);assert.match(d.message,/1000001/);assert.match(d.message,/190/);assert.doesNotMatch(d.message,/x{40}/);
 const nullItem=await runBatch(env,'t','insights',items,async(u,init)=>Response.json([{code:200,body:'{"data":[]}'},null]));assert.equal(nullItem.status,502);
 const down=await runBatch(env,'t','insights',items,async()=>{throw Error('network');});assert.equal(down.status,502);
});

test('validação de contas e intervalos horários',()=>{
 assert.ok(batchItems('insights',urlFor('accounts=abc&maximum=true')).error);
 assert.ok(batchItems('insights',urlFor('accounts=1000000&since=2026-11-23&until=2026-11-22')).error);
 assert.ok(batchItems('campaigns',urlFor('accounts='+Array.from({length:101},(_,i)=>String(2000000+i)).join(','))).error);
 const ok=batchItems('hourly',new URL('https://meta.internal/api/central-meta/hourly?ranges=1000000:2026-11-21:2026-11-22,1000001:2026-11-22:2026-11-22'));
 assert.equal(ok.items.length,2);assert.equal(ok.items[0].params.breakdowns,'hourly_stats_aggregated_by_advertiser_time_zone');
 assert.ok(batchItems('hourly',new URL('https://meta.internal/api/central-meta/hourly?ranges=1000000:2026-09-01:2026-11-22')).error);
});

test('mais de 50 contas são divididas em requisições de 50',async()=>{
 let calls=0;const fetcher=async(url,init)=>{calls++;const batch=JSON.parse(new URLSearchParams(init.body.toString()).get('batch'));assert.ok(batch.length<=50);return reply(batch.map(()=>({data:[]})));};
 const {items}=batchItems('campaigns',new URL('https://meta.internal/api/central-meta/campaigns?accounts='+Array.from({length:60},(_,i)=>String(3000000+i)).join(',')));
 await batchRead(env,'t','campaigns',items,fetcher);assert.equal(calls,2);
});

import {DatabaseSync} from 'node:sqlite';import {handle,init} from '../dist/_worker.js';import {createSession} from '../dist/modules/app-session.js';import {storeOrder} from '../services/sales/worker.js';
function db(){const sql=new DatabaseSync(':memory:');return {prepare(q){const st=sql.prepare(q);let a=[];return {bind(...v){a=v;return this;},async run(){return {meta:{changes:Number(st.run(...a).changes)}};},async first(){return st.get(...a)||null;},async all(){return {results:st.all(...a)};}};},async batch(s){return Promise.all(s.map(x=>x.run()));}};}
test('Resumo com quatorze contas faz uma leitura de Insights e uma de campanhas e preenche o funil',async()=>{
 const central=db();await init(central);await storeOrder(central,{source:'gokoco',orderId:'isolated-batch',status:'paid',amount:10000,netAmount:9000,currency:'BRL',createdAt:new Date().toISOString(),paidAt:new Date().toISOString(),confirmedByProvider:true,gateway:'isolated',items:[{productId:'item-a',title:'Isolated',quantity:1}],tracking:{utm_id:'5551000000'}});
 const calls=[];const meta=async request=>{const u=new URL(request.url),kind=u.pathname.split('/').pop();calls.push(kind+'?'+u.search);
  if(kind==='accounts')return Response.json({data:accounts.map(id=>({id:'act_'+id,currency:'BRL',timezone_name:'America/Sao_Paulo',business:{id:'111111'}}))});
  if(kind==='businesses')return Response.json({data:[]});
  const ids=(u.searchParams.get('accounts')||'').split(',');assert.equal(ids.length,14);
  if(kind==='campaigns')return Response.json({data:ids.map(id=>({id:'555'+id,name:'C'+id,account_id:id}))});
  if(kind==='insights')return Response.json({data:ids.map(id=>({account_id:id,campaign_id:'555'+id,spend:'1.00',inline_link_clicks:'10',actions:[{action_type:'landing_page_view',value:'7'},{action_type:'offsite_conversion.fb_pixel_initiate_checkout',value:'2'}]}))});
  throw Error('Unexpected '+kind);};
 const env={ADMIN_EMAIL:'owner@example.invalid',ADMIN_PASSWORD:'isolated-password',SESSION_SIGNING_KEY:'isolated-test-key'.repeat(4),CENTRAL_DB:central,META_CONNECTOR:{fetch:meta}};const token=await createSession(env);
 const r=await handle(new Request('https://verdefy-painel.pages.dev/api/dashboard?phase=summary&preset=today',{headers:{Cookie:'verdefy_session='+token}}),env),d=await r.json();
 assert.equal(r.status,200);assert.equal(d.meta.available,true);
 assert.equal(calls.filter(c=>c.startsWith('insights')).length,1);assert.equal(calls.filter(c=>c.startsWith('campaigns')).length,1);
 assert.equal(d.stats.clicks,140);assert.equal(d.stats.views,98);assert.equal(d.stats.checkouts,28);assert.equal(d.stats.spend,1400);
});
