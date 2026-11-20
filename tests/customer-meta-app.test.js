import test from 'node:test';
import assert from 'node:assert/strict';
import {customerApp,customerCallback} from '../services/meta/customer-app.js';
import unified from '../worker.js';

const env={META_APP_ID:'123456789',META_GENERAL_LOGIN_CONFIG_ID:'234567890',META_APP_SECRET:'mock-app-secret',
 META_REDIRECT_URI:'https://verdefy.loja-oficial.workers.dev/api/meta/callback'};
const owner=crypto.randomUUID();
const req=(path,data)=>new Request('https://meta-app.internal'+path,{method:data?'POST':'GET',
 headers:{'X-Verdefy-Customer':owner,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});

test('customer app reuses only platform configuration through an internal service request',async()=>{
 const status=await unified.fetch(req('/status'),env,{});assert.equal(status.status,200);
 const data=await status.json();assert.equal(data.configured,true);assert.equal(data.statePrefix,'vfy_customer_');
 assert.equal(data.redirectUri,env.META_REDIRECT_URI);assert.equal(JSON.stringify(data).includes(env.META_APP_SECRET),false);
 assert.equal((await customerApp(new Request('https://public.invalid/status'),env)).status,401);
 assert.equal((await customerApp(req('/status'),{...env,META_REDIRECT_URI:'https://foreign.invalid'})).status,200);
 assert.equal((await(await customerApp(req('/status'),{...env,META_REDIRECT_URI:'https://foreign.invalid'})).json()).configured,false);
 const token=await customerApp(req('/exchange',{code:'mock-code',redirect_uri:'https://foreign.invalid'}),env,async url=>{
  assert.equal(url.origin,'https://graph.facebook.com');assert.equal(url.searchParams.get('redirect_uri'),env.META_REDIRECT_URI);
  return Response.json({access_token:'mock-customer-token',expires_in:864000});
 });
 assert.deepEqual(await token.json(),{access_token:'mock-customer-token',expires_in:864000});
 const failed=await customerApp(req('/exchange',{code:'mock-code'}),env,async()=>Response.json({error:env.META_APP_SECRET},{status:400}));
 assert.equal(failed.status,503);assert.equal((await failed.text()).includes(env.META_APP_SECRET),false);
});

test('customer callback relay has one fixed destination and leaves administrative callbacks alone',async()=>{
 const url=new URL(env.META_REDIRECT_URI);url.search=new URLSearchParams({state:'vfy_customer_'+'a'.repeat(64),
  code:'mock-code',next:'https://foreign.invalid'});
 const response=customerCallback(new Request(url));assert.equal(response.status,303);
 const location=new URL(response.headers.get('Location'));
 assert.equal(location.origin,'https://verdefy-auth.loja-oficial.workers.dev');assert.equal(location.pathname,'/conta/meta/callback');
 assert.equal(location.searchParams.get('state'),'a'.repeat(64));assert.equal(location.searchParams.get('code'),'mock-code');
 assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');assert.equal(response.headers.get('Cache-Control'),'no-store');
 url.searchParams.set('state','administrator-existing-state');assert.equal(customerCallback(new Request(url)),null);
 url.searchParams.set('state','vfy_customer_bad');assert.equal(customerCallback(new Request(url)).status,400);
 url.searchParams.set('state','vfy_customer_'+'a'.repeat(64));url.searchParams.set('error','denied');
 url.searchParams.set('error_description','sensitive-provider-detail');
 const denied=customerCallback(new Request(url)).headers.get('Location');assert.equal(denied.includes('sensitive-provider-detail'),false);
 assert.equal(denied.includes('mock-code'),false);
 url.hostname='foreign.invalid';assert.equal(customerCallback(new Request(url)),null);
});
