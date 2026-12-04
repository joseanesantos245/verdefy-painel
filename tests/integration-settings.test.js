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

test('delete-pixel removes an unused pixel, pauses its Meta destination and protects pixels in use',async()=>{
 const DB=database();await initIntegrations(DB);
 const create=async name=>(await (await integrationSettings(post({action:'pixel',name,origin:'https://'+name+'.invalid'}),DB,async()=>[])).json()).id;
 const idle=await create('idle'),busy=await create('busy'),store=await create('store');
 await integrationSettings(post({action:'destination',tracker:idle,account:'123456',pixel:'987654'}),DB,async()=>[{id:'123456'}],async()=>[{id:'987654'}]);
 await DB.prepare('UPDATE capi_destinations SET enabled=1 WHERE tracker_id=?').bind(idle).run();
 await DB.prepare('INSERT INTO tracking_events VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),busy,Date.now(),'/','{}').run();
 await DB.prepare('INSERT INTO tracking_pixel_sources VALUES(?,?)').bind(store,'gokoco').run();
 const del=async(id,force)=>integrationSettings(post({action:'delete-pixel',id,...(force?{force:true}:{})}),DB,async()=>[]);
 assert.equal((await del('nope')).status,400);
 const ok=await del(idle);assert.equal(ok.status,200);assert.equal((await ok.json()).deleted,true);
 assert.equal(await DB.prepare('SELECT id FROM tracking_pixels WHERE id=?').bind(idle).first(),null);
 assert.equal(await DB.prepare('SELECT tracker_id FROM capi_destinations WHERE tracker_id=?').bind(idle).first(),null);
 for(const id of [busy,store]){const r=await del(id);assert.equal(r.status,409);assert.equal((await r.json()).inUse,true);}
 assert.equal((await del(busy,true)).status,200);
 assert.equal((await DB.prepare('SELECT count(*) AS n FROM tracking_events WHERE pixel_id=?').bind(busy).first()).n,1,'history is kept');
 assert.equal((await del(store,true)).status,200);
 assert.equal(await DB.prepare('SELECT source FROM tracking_pixel_sources WHERE pixel_id=?').bind(store).first(),null);
 assert.equal((await (await del(store)).json()).deleted,false);
});

test('visita e checkout vão à Meta pelo servidor só quando a página não tem o Pixel da Meta',async()=>{
 const DB=database();const pixel=await (await integrationSettings(post({action:'pixel',name:'Loja',origin:'https://store.invalid'}),DB,async()=>[])).json();
 await integrationSettings(post({action:'destination',tracker:pixel.id,account:'123456',pixel:'987654'}),DB,async()=>[{id:'123456'}],async()=>[{id:'987654'}]);
 await integrationSettings(post({action:'activate-destination',tracker:pixel.id,confirmOtherSenderStopped:true}),DB,async()=>[{id:'123456'}],async()=>[{id:'987654'}]);
 const send=(id,extra={},env={})=>receiver.fetch(new Request('https://receiver.invalid/v1/events',{method:'POST',headers:{Origin:'https://store.invalid','Content-Type':'application/json'},body:JSON.stringify({pixel:pixel.id,eventId:id,type:'PageView',path:'/p',tracking:{},fbp:'fb.1.1700000000000.1234567890',...extra})}),{DB,...env});
 assert.equal((await send('11111111-1111-1111-1111-111111111111')).status,200);
 assert.equal((await send('22222222-2222-2222-2222-222222222222',{browserPixel:true})).status,200);
 assert.equal((await send('33333333-3333-3333-3333-333333333333',{},{CAPI_BROWSER_EVENTS:'false'})).status,200);
 const queued=(await DB.prepare('SELECT event_id,body FROM capi_outbox').all()).results;
 assert.deepEqual(queued.map(r=>r.event_id),['11111111-1111-1111-1111-111111111111']);
 assert.equal(JSON.parse(queued[0].body).user_data.fbp,'fb.1.1700000000000.1234567890');
});

test('Comece aqui: token ligado ao rastreador e status contam só as vendas desta loja',async()=>{
 const DB=database();await initIntegrations(DB);
 const pixel=async name=>(await (await integrationSettings(post({action:'pixel',name,origin:'https://'+name+'.invalid'}),DB,async()=>[])).json()).id;
 const nova=await pixel('nova'),antiga=await pixel('antiga');
 await DB.prepare('INSERT INTO tracking_pixel_sources VALUES(?,?)').bind(antiga,'gokoco').run();
 for(let i=0;i<3;i++)await DB.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?)').bind('gokoco','G'+i,Date.now(),JSON.stringify({status:'paid',tracking:{verdefy_pixel:antiga}})).run();
 const list=async()=>Object.fromEntries((await (await integrationSettings(new Request('https://panel.invalid/api/integrations'),DB,async()=>[])).json()).pixels.map(p=>[p.id,p]));
 let px=await list();
 assert.equal(px[nova].sales,0,'vendas de outra loja não contam');assert.equal(px[nova].active_tokens,0);assert.equal(px[antiga].sales,3);
 const bad=await integrationSettings(post({action:'credential',name:'x',tracker:'00000000-0000-0000-0000-000000000000'}),DB,async()=>[]);assert.equal(bad.status,400);
 const cred=await (await integrationSettings(post({action:'credential',name:'Loja nova',tracker:nova}),DB,async()=>[])).json();
 assert.match(cred.source,/^src_/);
 const again=await (await integrationSettings(post({action:'credential',name:'Loja nova 2',tracker:nova}),DB,async()=>[])).json();
 assert.equal(again.source,cred.source,'novo token da mesma loja mantém a origem');
 const reuse=await (await integrationSettings(post({action:'credential',name:'GOKOCO',tracker:antiga}),DB,async()=>[])).json();assert.equal(reuse.source,'gokoco');
 const send=body=>receiver.fetch(new Request('https://receiver.invalid/v1/sales',{method:'POST',headers:{Authorization:'Bearer '+cred.token,'Content-Type':'application/json'},body:JSON.stringify(body)}),{DB});
 assert.equal((await send({orderId:'N1',status:'pending',confirmedByProvider:true,currency:'BRL',amount:1000,createdAt:new Date().toISOString(),tracking:{verdefy_pixel:nova}})).status,200);
 px=await list();
 assert.equal(px[nova].active_tokens,2);assert.equal(px[nova].pix_orders,1);assert.equal(px[nova].sales,0);assert.equal(px[nova].source,cred.source);
 assert.equal(px[antiga].pix_orders,0);assert.equal(px[antiga].sales,3);
 assert.equal(px[nova].tracked,1,'Pix com rastreio do checkout');assert.equal(px[antiga].tracked,3);
 assert.equal((await send({orderId:'N2',status:'pending',confirmedByProvider:true,currency:'BRL',amount:1000,createdAt:new Date().toISOString()})).status,200);
 px=await list();assert.equal(px[nova].pix_orders,2);assert.equal(px[nova].tracked,1,'sem rastreio não conta como ligado ao anúncio');
 await DB.prepare('INSERT INTO capi_destinations VALUES(?,?,?,1,0)').bind(nova,'123','555').run();
 await DB.prepare("INSERT INTO capi_outbox(event_id,pixel_id,body,state,next_at) VALUES('e1','555','{}','accepted',0),('e2','555','{}','failed',0),('e3','999','{}','accepted',0)").run();
 px=await list();assert.equal(px[nova].meta_accepted,1);assert.equal(px[nova].meta_failed,1);assert.equal(px[antiga].meta_accepted,0);
});
