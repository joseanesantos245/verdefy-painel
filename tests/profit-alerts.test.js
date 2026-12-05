import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {alertNotice,dueSlot,profitAlerts} from '../dist/modules/profit-alerts.js';
import {initPush,pushSettings} from '../dist/modules/push-settings.js';
import {handle,init} from '../dist/_worker.js';import {createSession,verifySession} from '../dist/modules/app-session.js';import {storeOrder} from '../services/sales/worker.js';
import {backgroundStatus,pendingStatus,localStatus} from '../dist/modules/ad-action.js';
function database(){const sql=new DatabaseSync(':memory:');return {prepare(q){const st=sql.prepare(q);let args=[];return {bind(...a){args=a;return this;},async run(){return {meta:{changes:Number(st.run(...args).changes)}};},async first(){return st.get(...args)||null;},async all(){return {results:st.all(...args)};}};},async batch(a){return Promise.all(a.map(x=>x.run()));}};}
// 12:03 em Brasília (UTC-3) = 15:03 UTC.
const lunch=Date.parse('2026-12-05T15:03:00Z');
const ok=(stats)=>({meta:{available:true,conversionAvailable:true},stats:{revenue:10000,paid:1,spend:22000,...stats}});

test('horários: só dentro da janela de 10 minutos de cada horário, em horário de Brasília',()=>{
 assert.equal(dueSlot(lunch).slot.id,'almoco');assert.equal(dueSlot(lunch).day,'2026-12-05');
 assert.equal(dueSlot(Date.parse('2026-12-05T15:10:00Z')),null);
 assert.equal(dueSlot(Date.parse('2026-12-06T02:31:00Z')).slot.id,'fechamento');
 assert.equal(dueSlot(Date.parse('2026-12-06T02:31:00Z')).day,'2026-12-05');
 assert.equal(dueSlot(Date.parse('2026-12-05T13:00:00Z')),null);
});

test('mensagem: prejuízo e lucro com valor no título e recado do horário; nunca inventa lucro',()=>{
 const due=dueSlot(lunch);
 const loss=alertNotice(ok({profit:-12000}),due);assert.equal(loss.title,'Prejuízo de R$ 120,00');assert.match(loss.body,/almo/i);assert.match(loss.body,/Anúncios R\$ 220,00/);
 const gain=alertNotice(ok({profit:4550}),due);assert.equal(gain.title,'Lucro de R$ 45,50');
 assert.equal(alertNotice({...ok({profit:-1}),meta:{available:false}},due),null);
 assert.equal(alertNotice({...ok({profit:-1}),meta:{available:true,conversionAvailable:false}},due),null);
 assert.equal(alertNotice(ok({profit:null}),due),null);
 assert.equal(alertNotice(ok({profit:0,spend:0,paid:0}),due),null);
});

test('fila: só aparelhos que ligaram a opção, uma vez por horário; sem consulta quando não há aparelho',async()=>{
 const db=database();await initPush(db);let loads=0;const load=async()=>{loads++;return ok({profit:-12000});};
 assert.equal((await profitAlerts(db,load,lunch)).sent,0);assert.equal(loads,0);
 await db.prepare('INSERT INTO push_devices VALUES(?,?,?)').bind('a','{}',1).run();await db.prepare('INSERT INTO push_devices VALUES(?,?,?)').bind('b','{}',1).run();
 await db.prepare('INSERT INTO push_preferences VALUES(?,?)').bind('a',1).run();await db.prepare('INSERT INTO push_preferences VALUES(?,?)').bind('b',0).run();
 assert.equal((await profitAlerts(db,load,lunch)).sent,1);
 assert.equal((await profitAlerts(db,load,lunch+60000)).sent,0);assert.equal(loads,1);
 const row=await db.prepare('SELECT * FROM push_outbox').first();assert.equal(row.device_id,'a');assert.equal(row.state,'pending');assert.equal(JSON.parse(row.body).title,'Prejuízo de R$ 120,00');
 assert.equal((await profitAlerts(db,load,Date.parse('2026-12-05T16:00:00Z'))).sent,0);
 // Falha da Meta: nada enfileirado, nova tentativa no minuto seguinte.
 const db2=database();await initPush(db2);await db2.prepare('INSERT INTO push_devices VALUES(?,?,?)').bind('a','{}',1).run();await db2.prepare('INSERT INTO push_preferences VALUES(?,?)').bind('a',1).run();
 assert.equal((await profitAlerts(db2,async()=>({meta:{available:false},stats:{}}),lunch)).sent,0);
 assert.equal((await profitAlerts(db2,load,lunch+60000)).sent,1);
});

test('preferência por aparelho exige sessão, origem e aparelho inscrito',async()=>{
 const db=database(),env={ADMIN_EMAIL:'admin@example.invalid',ADMIN_PASSWORD:'x',SESSION_SIGNING_KEY:'isolated-test-signing-key-'.repeat(3),CENTRAL_DB:db,VAPID_PUBLIC_KEY:'k'};
 const id='11111111-2222-3333-4444-555555555555',cookie='verdefy_session='+await createSession(env);
 const post=(body,headers={})=>pushSettings(new Request('https://panel.invalid/api/push',{method:'POST',headers:{Cookie:cookie,Origin:'https://panel.invalid','Content-Type':'application/json',...headers},body:JSON.stringify(body)}),env);
 assert.equal((await pushSettings(new Request('https://panel.invalid/api/push',{method:'POST',headers:{Origin:'https://panel.invalid','Content-Type':'application/json'},body:JSON.stringify({id,action:'alerts',enabled:true})}),env)).status,401);
 assert.equal((await post({id,action:'alerts',enabled:true},{Origin:'https://evil.invalid'})).status,403);
 assert.equal((await post({id,action:'alerts',enabled:true})).status,409);
 await initPush(db);await db.prepare('INSERT INTO push_devices VALUES(?,?,?)').bind(id,'{}',1).run();
 assert.equal((await post({id,action:'alerts',enabled:'sim'})).status,400);
 assert.equal((await post({id,action:'alerts',enabled:true})).status,200);
 const get=await pushSettings(new Request('https://panel.invalid/api/push?device='+id,{headers:{Cookie:cookie}}),env);assert.equal((await get.json()).profitAlerts,true);
 assert.equal((await post({id,action:'remove'})).status,200);assert.equal(await db.prepare('SELECT * FROM push_preferences').first(),null);
});

test('sessão interna do alerta dura no máximo 2 minutos e calcula o Resumo de hoje pelo painel',async()=>{
 const db=database();await init(db);const now=new Date().toISOString();
 await storeOrder(db,{source:'gokoco',orderId:'isolated-paid',status:'paid',amount:10000,netAmount:9000,currency:'BRL',createdAt:now,paidAt:now,items:[],tracking:{}});
 const account={id:'act_654321',name:'Conta isolada',currency:'BRL',timezone_name:'America/Sao_Paulo'};
 const env={ADMIN_EMAIL:'admin@example.invalid',ADMIN_PASSWORD:'isolated-password',SESSION_SIGNING_KEY:'isolated-test-signing-key-'.repeat(3),CENTRAL_DB:db,META_CONNECTOR:{async fetch(req){const path=new URL(req.url).pathname.split('/').pop();assert.equal(await verifySession(req.headers.get('Cf-Access-Jwt-Assertion'),env),true);if(path==='accounts')return Response.json({data:[account]});if(path==='campaigns')return Response.json({data:[]});if(path==='insights')return Response.json({data:[{account_id:'654321',campaign_id:'1234567',spend:'150.00',actions:[]}]});throw Error('rota inesperada '+path);}}};
 const token=await createSession(env,120000);const expiry=Number(token.split('.')[1]);assert.ok(expiry<=Date.now()+120000&&expiry>Date.now()+100000);
 const r=await handle(new Request('https://panel.invalid/api/dashboard?preset=today',{headers:{Cookie:'verdefy_session='+token}}),env);assert.equal(r.status,200);const d=await r.json();
 assert.equal(d.meta.available,true);assert.equal(d.stats.spend,15000);assert.equal(d.stats.profit,-7800);assert.equal(alertNotice(d,dueSlot(lunch)).title,"Prejuízo de R$ 78,00");
});

test('chave instantânea: último clique vence, envios em sequência e erro avisado',async()=>{
 const sent=[];let release;const gate=new Promise(r=>release=r);let done;const finished=new Promise(r=>done=r);
 backgroundStatus('k','PAUSED',async s=>{sent.push(s);if(sent.length===1)await gate;return {value:s};},{onDone:done});
 assert.equal(pendingStatus('k'),'PAUSED');
 backgroundStatus('k','ACTIVE',async()=>assert.fail('não deve abrir segundo envio paralelo'));
 backgroundStatus('k','PAUSED',async()=>assert.fail('não deve abrir segundo envio paralelo'));
 backgroundStatus('k','ACTIVE',async()=>assert.fail('não deve abrir segundo envio paralelo'));
 release();await finished;assert.deepEqual(sent,['PAUSED','ACTIVE']);assert.equal(pendingStatus('k'),undefined);
 const failed=await new Promise(resolve=>backgroundStatus('x','PAUSED',async()=>{throw Error('incerto');},{onError:resolve}));assert.equal(failed.message,'incerto');assert.equal(pendingStatus('x'),undefined);
 assert.deepEqual(localStatus({status:'PAUSED',effective_status:'CAMPAIGN_PAUSED'},'ACTIVE'),{status:'ACTIVE',effective_status:'CAMPAIGN_PAUSED'});
 assert.deepEqual(localStatus({status:'ACTIVE',effective_status:'ACTIVE'},'PAUSED'),{status:'PAUSED',effective_status:'PAUSED'});
});
