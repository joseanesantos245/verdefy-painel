import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {metaApp} from '../services/meta-app/worker.js';
import {metaOperation} from '../services/customer-installation/meta.js';

const app={META_APP_ID:'123456789',META_LOGIN_CONFIG_ID:'234567890',META_APP_SECRET:'mock-platform-secret',PORTAL_ORIGIN:'https://portal.invalid'};
function database(){const sql=new DatabaseSync(':memory:');return {
 prepare(q){const s=sql.prepare(q);let args=[];return {bind(...v){args=v;return this;},first(){return s.get(...args)||null;},
  all(){return {results:s.all(...args)};},run(){return {meta:{changes:s.run(...args).changes}};}};},
 async batch(rows){sql.exec('BEGIN');try{const out=rows.map(r=>r.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}
};}
const request=(owner,path='/status',data)=>new Request('https://meta-app.internal'+path,{method:data===undefined?'GET':'POST',
 headers:{'X-Verdefy-Customer':owner,'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});

test('central app hides its secret, fixes callback and accepts only private calls',async()=>{
 const owner=crypto.randomUUID();
 assert.equal((await metaApp(new Request('https://public.invalid/status'),app)).status,401);
 assert.equal((await metaApp(request('forged'),app)).status,401);
 const status=await(await metaApp(request(owner),app)).json();assert.equal(status.configured,true);
 assert.equal(JSON.stringify(status).includes(app.META_APP_SECRET),false);
 let calls=0;
 const result=await metaApp(request(owner,'/exchange',{code:'mock-code',redirect_uri:'https://foreign.invalid'}),app,async(url,options)=>{
  calls++;assert.equal(url.origin,'https://graph.facebook.com');
  assert.equal(url.searchParams.get('redirect_uri'),app.PORTAL_ORIGIN+'/conta/meta/callback');
  assert.equal(url.searchParams.get('client_secret'),app.META_APP_SECRET);assert.equal(options.redirect,'manual');
  return Response.json({access_token:'mock-user-token',expires_in:864000,unexpectedSecret:app.META_APP_SECRET});
 });
 assert.equal(calls,1);assert.deepEqual(await result.json(),{access_token:'mock-user-token',expires_in:864000});
 const error=await metaApp(request(owner,'/exchange',{code:'mock-code'}),app,async()=>Response.json({error:{message:app.META_APP_SECRET}},{status:400}));
 assert.equal(error.status,503);assert.equal((await error.text()).includes(app.META_APP_SECRET),false);
 const disabled=await metaApp(request(owner,'/exchange',{code:'mock-code'}),{...app,META_APP_SECRET:undefined},()=>{throw Error('must not call provider');});
 assert.equal(disabled.status,503);
});

test('one app configuration serves two customers while tokens and OAuth state stay isolated',async()=>{
 let exchanges=0;
 const broker={fetch:r=>metaApp(r,app,async url=>{
  exchanges++;return Response.json({access_token:'mock-token-'+url.searchParams.get('code'),expires_in:864000});
 })};
 const tenants=[1,2].map(n=>({DB:database(),CUSTOMER_OWNER:crypto.randomUUID(),PORTAL_ORIGIN:app.PORTAL_ORIGIN,
  META_TOKEN_ENCRYPTION_KEY:String(n).repeat(64),META_APP:broker}));
 assert.ok(tenants.every(t=>!t.META_APP_SECRET&&!t.META_APP_ID));
 const sessions=['a'.repeat(64),'b'.repeat(64)],states=[];
 for(let i=0;i<2;i++){
  const r=await metaOperation(new URL('https://installation.internal/meta/start'),tenants[i],'POST',sessions[i],{});
  assert.equal(r.status,200);const target=new URL((await r.json()).redirect);
  assert.equal(target.searchParams.get('client_id'),app.META_APP_ID);states.push(target.searchParams.get('state'));
 }
 const callback=(i,state,session=sessions[i])=>metaOperation(new URL('https://installation.internal/meta/callback'),tenants[i],
  'POST',session,{state,code:'code-'+i});
 assert.equal((await callback(1,states[0])).status,400);assert.equal(exchanges,0);
 assert.equal((await callback(0,states[0],sessions[1])).status,400);assert.equal(exchanges,0);
 assert.equal((await callback(0,states[0])).status,200);
 assert.equal((await callback(0,states[0])).status,400);
 assert.equal((await callback(1,states[1])).status,200);assert.equal(exchanges,2);
 const ciphers=[];
 for(const t of tenants){const row=await t.DB.prepare('SELECT token_cipher FROM customer_meta_connection').first();
  assert.ok(row);assert.doesNotMatch(row.token_cipher,/mock-token|code-/);ciphers.push(row.token_cipher);}
 assert.notEqual(...ciphers);
});

test('registered platform callback is preserved while each customer stores only its random state',async()=>{
 const redirectUri='https://verdefy.loja-oficial.workers.dev/api/meta/callback';
 const owner=crypto.randomUUID(),session='e'.repeat(64);let exchanged=0;
 const upstream={fetch:async r=>new URL(r.url).pathname==='/status'?Response.json({configured:true,appId:app.META_APP_ID,
  loginConfigId:app.META_LOGIN_CONFIG_ID,graphVersion:'v26.0',redirectUri,statePrefix:'vfy_customer_'}):
  (exchanged++,Response.json({access_token:'mock-own-token',expires_in:864000}))};
 const broker={fetch:r=>metaApp(r,{PLATFORM_META_APP:upstream})};
 const env={DB:database(),CUSTOMER_OWNER:owner,PORTAL_ORIGIN:app.PORTAL_ORIGIN,META_TOKEN_ENCRYPTION_KEY:'ab'.repeat(32),META_APP:broker};
 const started=await metaOperation(new URL('https://installation.internal/meta/start'),env,'POST',session,{});
 const target=new URL((await started.json()).redirect);
 assert.equal(target.searchParams.get('redirect_uri'),redirectUri);
 const outer=target.searchParams.get('state');assert.match(outer,/^vfy_customer_[a-f0-9]{64}$/);
 const result=await metaOperation(new URL('https://installation.internal/meta/callback'),env,'POST',session,
  {code:'mock-code',state:outer.slice('vfy_customer_'.length)});
 assert.equal(result.status,200);assert.equal(exchanged,1);
});
