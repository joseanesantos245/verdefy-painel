import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {handle,init} from '../dist/_worker.js';import {createSession} from '../dist/modules/app-session.js';import {storeOrder} from '../services/sales/worker.js';
import {metaReadCache} from '../services/meta/src/read-cache.js';import {centralMeta} from '../services/meta/src/central-meta.js';
function db(){const sql=new DatabaseSync(':memory:'),queries=[];return {queries,prepare(q){queries.push(q);const st=sql.prepare(q);let a=[];return {bind(...v){a=v;return this;},async run(){return {meta:{changes:Number(st.run(...a).changes)}};},async first(){return st.get(...a)||null;},async all(){return {results:st.all(...a)};}};},async batch(s){return Promise.all(s.map(x=>x.run()));}};}
async function fixture(meta){const central=db();await init(central);await storeOrder(central,{source:'gokoco',orderId:'isolated-real-contract',status:'paid',amount:10000,netAmount:9000,currency:'BRL',createdAt:new Date().toISOString(),paidAt:new Date().toISOString(),confirmedByProvider:true,gateway:'isolated',items:[{productId:'item-a',title:'Isolated',quantity:1}],tracking:{utm_id:'123456'}});const env={ADMIN_EMAIL:'owner@example.invalid',ADMIN_PASSWORD:'isolated-password',SESSION_SIGNING_KEY:'isolated-test-key'.repeat(4),CENTRAL_DB:central,META_CONNECTOR:{fetch:meta}};const token=await createSession(env);return {env,req:path=>new Request('https://verdefy-painel.pages.dev'+path,{headers:{Cookie:'verdefy_session='+token}})};}
const account={id:'act_654321',currency:'BRL',timezone_name:'America/Recife',business:{id:'111111'}};
const campaigns=[{id:'123456',name:'Isolated campaign'}];
test('sales stage is fresh from D1 and never waits for or contacts Meta, with unknown spend and profit',async()=>{
 let calls=0;const {env,req}=await fixture(async()=>{calls++;throw Error('Meta must not be called');});const r=await handle(req('/api/dashboard?phase=sales&preset=today'),env),d=await r.json();assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(calls,0);assert.equal(d.stats.revenue,10000);assert.equal(d.stats.net,9000);assert.equal(d.stats.paid,1);assert.equal(d.stats.spend,null);assert.equal(d.stats.profit,null);assert.equal(d.meta.pending,true);assert.equal(d.phase,'sales');
 const filtered=await(await handle(req('/api/dashboard?phase=sales&products=other-item'),env)).json();assert.equal(filtered.stats.revenue,0);
 assert.equal((await handle(new Request('https://verdefy-painel.pages.dev/api/dashboard?phase=sales'),env)).status,401);assert.equal((await handle(req('/api/dashboard?phase=bad'),env)).status,400);
});
test('filtered sales validates account and exact attribution without requesting insights',async()=>{
 const paths=[];const {env,req}=await fixture(async request=>{const u=new URL(request.url),kind=u.pathname.split('/').pop();paths.push(kind);if(kind==='accounts')return Response.json({data:[account]});if(kind==='campaigns')return Response.json({data:campaigns});throw Error('Unexpected '+kind);});
 const good=await(await handle(req('/api/dashboard?phase=sales&account=654321&campaign=123456'),env)).json();assert.equal(good.stats.revenue,10000);assert.ok(!paths.includes('insights'));
 const other=await(await handle(req('/api/dashboard?phase=sales&account=654321&campaign=123457'),env)).json();assert.equal(other.stats.revenue,0);assert.equal((await handle(req('/api/dashboard?phase=sales&account=999999'),env)).status,400);
});
test('base summary starts insights before campaign catalogue finishes; hourly is separate and cache timestamp is preserved',{timeout:3000},async()=>{
 let releaseCampaign,insightsStarted;const gate=new Promise(r=>releaseCampaign=r),started=new Promise(r=>insightsStarted=r),paths=[];let block=true;
 const at=Date.now()-30000;const {env,req}=await fixture(async request=>{const kind=new URL(request.url).pathname.split('/').pop();paths.push(kind);if(kind==='accounts')return Response.json({data:[account]});if(kind==='campaigns'){if(block)await gate;return Response.json({data:campaigns});}if(kind==='insights'){insightsStarted();return Response.json({data:[{account_id:'654321',campaign_id:'123456',spend:'10'}],cache:{hit:true,fetchedAt:at}});}if(kind==='hourly')return Response.json({data:[]});throw Error('Unexpected '+kind);});
 const pending=handle(req('/api/dashboard'),env);await started;releaseCampaign();const summary=await(await pending).json();assert.equal(summary.stats.spend,1000);assert.equal(summary.stats.profit,7880);assert.equal(summary.meta.updatedAt,at);assert.equal(summary.meta.reused,true);assert.ok(!paths.includes('hourly'));
 block=false;paths.length=0;const hourly=await(await handle(req('/api/dashboard?phase=hourly'),env)).json();assert.equal(hourly.hourly.available,true);assert.ok(paths.includes('hourly'));assert.ok(!paths.includes('insights'));assert.equal(hourly.stats,undefined);
});
test('manual refresh forwards fresh flag without exposing tokens or changing accounts',async()=>{let count=0;const {env,req}=await fixture(async request=>{count++;assert.equal(request.headers.get('X-Verdefy-Fresh'),'1');const kind=new URL(request.url).pathname.split('/').pop();return Response.json({data:kind==='accounts'?[account]:kind==='campaigns'?campaigns:[]});});await handle(req('/api/dashboard?fresh=true'),env);assert.equal(count,3);});
function cacheStore(){const values=new Map();return {values,async match(key){return values.get(key.url)?.clone();},async put(key,value){assert.ok(!key.url.includes('isolated-private'));values.set(key.url,value.clone());}};}
test('Meta read cache isolates connection/date, expires after60s and honours forced refresh',async()=>{
 const store=cacheStore(),env={META_APP_ID:'isolated',CENTRAL_ADMIN_EMAIL:'owner@example.invalid'};let time=100000,calls=0;const load=async()=>{calls++;return Response.json({data:[{spend:String(calls)}]});};const req=(query='since=2026-11-07',fresh=false)=>new Request('https://meta.internal/api/central-meta/insights?'+query,{headers:fresh?{'X-Verdefy-Fresh':'1'}:{}}),read=(token='isolated-private-A',request=req())=>metaReadCache(request,env,token,load,{store,now:()=>time});
 let r=await read();assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal((await r.json()).cache.hit,false);let hit=await(await read()).json();assert.equal(hit.cache.hit,true);assert.equal(hit.cache.fetchedAt,100000);assert.equal(calls,1);
 await read('isolated-private-B');await read('isolated-private-A',req('since=2026-11-06'));assert.equal(calls,3);
 time+=1000;const fresh=await(await read('isolated-private-A',req(undefined,true))).json();assert.equal(fresh.cache.hit,false);assert.equal(fresh.cache.fetchedAt,time);assert.equal(calls,4);
 time+=60000;assert.equal((await(await read()).json()).cache.hit,false);assert.equal(calls,5);
});
test('cache never turns Meta errors into zeros and remains optional if the cache fails',async()=>{
 const store=cacheStore(),request=new Request('https://meta.internal/api/central-meta/accounts');let calls=0;const load=async()=>{calls++;return Response.json({message:'Isolated provider failure'},{status:502});};for(let i=0;i<2;i++)assert.equal((await metaReadCache(request,{},'isolated-private',load,{store})).status,502);assert.equal(calls,2);assert.equal(store.values.size,0);
 const broken={async match(){throw Error('cache unavailable');}};const r=await metaReadCache(request,{},'isolated-private',async()=>Response.json({data:[]}),{store:broken});assert.equal(r.status,200);assert.deepEqual((await r.json()).data,[]);
});
test('central Meta rejects missing or expired authentication before even reading the connection',async()=>{
 const request=new Request('https://meta.internal/api/central-meta/accounts'),env={CENTRAL_ACCESS_AUD:'isolated'};assert.equal((await centralMeta(request,env,async()=>{throw Error('Credential must not be read');})).status,401);
});

test('authenticated Meta cache still checks the current connection and never serves a previous profile',async()=>{
 const previousFetch=global.fetch,previousCaches=global.caches,store=cacheStore();let token='isolated-private-profile-A',calls=0;
 const key='isolated-central-signing-key'.repeat(3),email='owner@example.invalid',env={CENTRAL_ACCESS_AUD:'isolated',CENTRAL_ADMIN_EMAIL:email,SESSION_SIGNING_KEY:key};
 global.caches={open:async()=>store};global.fetch=async(url,opts)=>{calls++;assert.equal(opts.headers.Authorization,'Bearer '+token);return Response.json({data:[{id:'act_654321',name:'Profile '+calls}]});};
 const session=await createSession({ADMIN_EMAIL:email,SESSION_SIGNING_KEY:key});const request=()=>new Request('https://meta.internal/api/central-meta/accounts',{headers:{'Cf-Access-Jwt-Assertion':session}});
 try{
  const connection=async()=>({token});await centralMeta(request(),env,connection);assert.equal((await(await centralMeta(request(),env,connection)).json()).cache.hit,true);assert.equal(calls,1);
  token='isolated-private-profile-B';assert.equal((await(await centralMeta(request(),env,connection)).json()).cache.hit,false);assert.equal(calls,2);
  token='';assert.equal((await centralMeta(request(),env,connection)).status,503);assert.equal(calls,2);
  assert.equal((await centralMeta(new Request('https://meta.internal/api/central-meta/accounts'),env,()=>{throw Error('must not load connection');})).status,401);
 }finally{global.fetch=previousFetch;if(previousCaches===undefined)delete global.caches;else global.caches=previousCaches;}
});

test('hourly stage does not invent zero cost when account currency cannot be converted',async()=>{
 const {env,req}=await fixture(async request=>{const kind=new URL(request.url).pathname.split('/').pop();if(kind==='accounts')return Response.json({data:[{...account,currency:'EUR'}]});if(kind==='campaigns')return Response.json({data:campaigns});throw Error('Provider must not receive an invalid hourly query');});
 const real=globalThis.fetch;globalThis.fetch=async()=>{throw Error('sem rede no teste');};let result;try{result=await(await handle(req('/api/dashboard?phase=hourly'),env)).json();}finally{globalThis.fetch=real;}assert.equal(result.hourly.available,false);assert.match(result.hourly.message,/moeda|Cotação/);assert.equal(result.hourly.bins,undefined);
});

test('warm sales reads do not perform schema writes or mapping/Meta queries',async()=>{
 const {env,req}=await fixture(()=>{throw Error('Meta must not be called');});await handle(req('/api/dashboard?phase=sales'),env);env.CENTRAL_DB.queries.length=0;const response=await handle(req('/api/dashboard?phase=sales'),env);assert.equal(response.status,200);assert.ok(env.CENTRAL_DB.queries.length>0);assert.ok(env.CENTRAL_DB.queries.every(q=>!/^CREATE|campaign_projects|meta_account_preferences/i.test(q)));
});
