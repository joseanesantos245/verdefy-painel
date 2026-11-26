import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {integrationSettings,initIntegrations} from '../dist/modules/integration-settings.js';import receiver,{validateSale} from '../services/sales/worker.js';import {timingSafeEqual} from 'node:crypto';crypto.subtle.timingSafeEqual=timingSafeEqual;
function database(){const sql=new DatabaseSync(':memory:');return {prepare(q){const statement=sql.prepare(q);let params=[];return {bind(...v){params=v;return this;},async run(){const d=statement.run(...params);return {meta:{changes:Number(d.changes)}};},async first(){return statement.get(...params)||null;},async all(){return {results:statement.all(...params)};}};},async batch(statements){return Promise.all(statements.map(s=>s.run()));}};}
const post=d=>new Request('https://panel.invalid/api/integrations',{method:'POST',body:JSON.stringify(d)});
test('a credential created by name identifies its sales without a source in the payload',async()=>{
 const DB=database();await initIntegrations(DB);
 const issue=async name=>{
  const response=await integrationSettings(post({action:'credential',name}),DB,async()=>[]);
  assert.equal(response.status,201);
  return response.json();
 };
 const first=await issue('Isolated store');
 const second=await issue('Another isolated store');
 assert.match(first.token,/^vfy_[a-f0-9]{64}$/);
 assert.notEqual(first.source,second.source);
 const listed=await (await integrationSettings(new Request('https://panel.invalid/api/integrations'),DB,async()=>[])).json();
 assert.equal(listed.credentials.length,2);
 for(const credential of listed.credentials){
  assert.equal(credential.token,undefined);
  assert.equal(credential.token_hash,undefined);
 }
 const sale={orderId:'isolated-order',status:'paid',confirmedByProvider:true,currency:'BRL',amount:1000,paidAt:new Date().toISOString()};
 const send=(token,body=sale)=>receiver.fetch(new Request('https://receiver.invalid/v1/sales',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}),{DB,SALES_TOKEN:'legacy-isolated'});
 for(const credential of [first,second]){
  const result=await send(credential.token);
  assert.equal(result.status,200);
  assert.equal((await result.json()).duplicate,false);
 }
 assert.deepEqual((await DB.prepare('SELECT source FROM verdefy_sales ORDER BY source').all()).results.map(row=>row.source),[first.source,second.source].sort());
 assert.equal((await (await send(first.token,{...sale,source:first.source})).json()).duplicate,true);
 assert.equal((await send(first.token,{...sale,source:second.source})).status,400);
 assert.equal((await send(first.token,{...sale,source:null})).status,400);
 await integrationSettings(post({action:'revoke',id:first.id}),DB,async()=>[]);
 assert.equal((await send(first.token)).status,401);
 // Desfazer logo após revogar volta o mesmo token; depois do prazo, não.
 assert.equal((await integrationSettings(post({action:'delete-credential',id:second.id}),DB,async()=>[])).status,409);
 assert.equal((await integrationSettings(post({action:'restore-credential',id:first.id}),DB,async()=>[])).status,200);
 assert.equal((await send(first.token,{...sale,orderId:'after-undo'})).status,200);
 await integrationSettings(post({action:'revoke',id:first.id}),DB,async()=>[]);
 await DB.prepare('UPDATE api_credentials SET revoked_at=? WHERE id=?').bind(Date.now()-60000,first.id).run();
 assert.equal((await integrationSettings(post({action:'restore-credential',id:first.id}),DB,async()=>[])).status,409);
 assert.equal((await send(first.token)).status,401);
 assert.equal((await send('legacy-isolated',sale)).status,400);
 assert.equal((await send('legacy-isolated',{...sale,source:'gokoco'})).status,200);
 assert.equal(validateSale({...sale,source:'gokoco'}).source,'gokoco');
 assert.equal((await integrationSettings(post({action:'delete-credential',id:first.id}),DB,async()=>[])).status,200);
 assert.equal((await DB.prepare('SELECT count(*) AS n FROM api_credentials WHERE id=?').bind(first.id).first()).n,0);
});
test('account preferences cannot enable accounts outside authorized profile',async()=>{const DB=database();const allowed=async()=>[{id:'123456'}];assert.equal((await integrationSettings(post({action:'account',ids:['999999'],enabled:true}),DB,allowed)).status,403);assert.equal((await integrationSettings(post({action:'account',ids:['123456'],enabled:false}),DB,allowed)).status,200);assert.equal((await DB.prepare('SELECT enabled FROM meta_account_preferences').first()).enabled,0);});
test('tracker script is public but events require configured origin; only PageView accepted',async()=>{const DB=database();const result=await integrationSettings(post({action:'pixel',name:'Isolated tracker',origin:'https://store.invalid'}),DB,async()=>[]);const pixel=await result.json();assert.equal(result.status,201);assert.equal((await integrationSettings(post({action:'pixel',name:'Bad',origin:'http://unsafe.invalid'}),DB,async()=>[])).status,400);
 const js=await receiver.fetch(new Request('https://receiver.invalid/tracker.js?pixel='+pixel.id),{DB});assert.equal(js.status,200);assert.match(await js.text(),/getTracking/);
 const event=(origin,type='PageView')=>new Request('https://receiver.invalid/v1/events',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({pixel:pixel.id,eventId:'12345678-1234-1234-1234-123456789012',type,path:'/product',tracking:{utm_id:'123456'}})});
 assert.equal((await receiver.fetch(event('https://evil.invalid'),{DB})).status,403);assert.equal((await receiver.fetch(event('https://store.invalid','Purchase'),{DB})).status,400);assert.equal((await receiver.fetch(event('https://store.invalid'),{DB})).status,200);assert.equal((await receiver.fetch(event('https://store.invalid'),{DB})).status,200);assert.equal((await DB.prepare('SELECT count(*) AS n FROM tracking_events').first()).n,1);
});
