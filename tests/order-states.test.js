import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {timingSafeEqual} from 'node:crypto';
import receiver,{validateSale,storeOrder} from '../services/sales/worker.js';import {initCapi,drainCapi} from '../services/sales/capi.js';import {initIntegrations,integrationSettings,tokenHash} from '../dist/modules/integration-settings.js';import {storedSales} from '../dist/modules/stored-sales.js';import {summarize,selectData} from '../dist/modules/model.js';
crypto.subtle.timingSafeEqual=timingSafeEqual;
function database(){const s=new DatabaseSync(':memory:');return {raw:s,prepare(q){const st=s.prepare(q);let p=[];return {bind(...v){p=v;return this;},async run(){return {meta:{changes:Number(st.run(...p).changes)}};},async first(){return st.get(...p)||null;},async all(){return {results:st.all(...p)};}};},async batch(a){return Promise.all(a.map(x=>x.run()));}};}
const tracker='12345678-1234-1234-1234-123456789012',pixel='987654',account='123456';
const H=3600000,day=Date.parse('2026-11-01T00:00:00-03:00');
const iso=t=>new Date(t).toISOString();
const base={source:'gokoco',orderId:'ord-1',currency:'BRL',amount:3794,gateway:'masterfy',eventId:'pix_ord-1',items:[],tracking:{utm_id:'120250073311300694',utm_term:'111',utm_content:'222',verdefy_pixel:tracker}};
const msg=(status,patch={})=>validateSale({...base,status,confirmedByProvider:true,createdAt:iso(day+10*H),...(status==='paid'||status==='refunded'?{paidAt:iso(day+10*H+5*60000)}:{}),...patch});
async function fixture(enabled=1,cutoff=0){const db=database();await initIntegrations(db);await initCapi(db);await db.prepare('INSERT INTO tracking_pixels VALUES(?,?,?,?)').bind(tracker,'Oferta','https://store.invalid',0).run();await db.prepare('INSERT INTO capi_destinations VALUES(?,?,?,?,?)').bind(tracker,account,pixel,enabled,cutoff).run();return db;}
const rows=async(db,q)=>(await db.prepare(q).all()).results;

test('contrato aceita somente estados reais e exige confirmacao do gateway onde aplicavel',()=>{
 assert.equal(msg('pending').status,'pending');assert.equal(msg('pending').confirmationSource,'gateway_pix');
 assert.throws(()=>validateSale({...base,status:'pending'}));
 assert.throws(()=>validateSale({...base,status:'expired',createdAt:iso(day)}));
 assert.throws(()=>validateSale({...base,status:'refunded',paidAt:iso(day)}));
 assert.throws(()=>validateSale({...base,status:'failed',confirmedByProvider:true,createdAt:iso(day)}));
 assert.throws(()=>validateSale({...base,status:'pending',createdAt:iso(Date.now()+86400000)}));
 assert.throws(()=>msg('paid',{eventId:'bad id with spaces'}));
 assert.throws(()=>validateSale({...base,status:'refunded',confirmedByProvider:false,confirmationSource:'admin',paidAt:iso(day)}));
 assert.equal(msg('paid',{eventId:undefined}).eventId,'purchase:gokoco:ord-1');
});

test('Pix gerado -> pago -> avisos atrasados -> estorno atualizam o mesmo pedido sem duplicar receita',async()=>{
 const db=await fixture(0);
 assert.deepEqual(await storeOrder(db,msg('pending')),{duplicate:false,state:'pending'});
 assert.equal((await storeOrder(db,msg('pending',{createdAt:iso(day+11*H),amount:1}))).duplicate,true);
 const paid=await storeOrder(db,msg('paid'));assert.equal(paid.state,'paid');assert.equal(paid.duplicate,false);assert.equal(paid.capi,'inactive');
 assert.equal((await storeOrder(db,msg('paid',{paidAt:iso(day+20*H)}))).duplicate,true);
 assert.equal((await storeOrder(db,msg('pending'))).state,'paid');
 assert.equal((await storeOrder(db,msg('expired'))).state,'paid');
 let [pix]=await rows(db,'SELECT * FROM verdefy_pix_orders');assert.equal(pix.status,'paid');assert.equal(pix.created_at,day+10*H);assert.equal(pix.amount,3794);
 let [sale]=await rows(db,'SELECT * FROM verdefy_sales');assert.equal(sale.paid_at,day+10*H+5*60000);
 assert.deepEqual(await storeOrder(db,msg('refunded',{refundedAt:iso(day+30*H)})),{duplicate:false,state:'refunded'});
 assert.deepEqual(await storeOrder(db,msg('refunded')),{duplicate:true,state:'refunded'});
 assert.equal((await storeOrder(db,msg('paid'))).state,'refunded');
 [sale]=await rows(db,'SELECT * FROM verdefy_sales');const body=JSON.parse(sale.body);assert.equal(body.status,'refunded');assert.equal(body.refundedAt,iso(day+30*H));assert.equal(body.paidAt,iso(day+10*H+5*60000));assert.equal(body.createdAt,iso(day+10*H));assert.equal(sale.paid_at,day+10*H+5*60000);
 assert.equal((await rows(db,'SELECT * FROM verdefy_sales')).length,1);assert.equal((await rows(db,'SELECT * FROM verdefy_pix_orders')).length,1);
});

test('expirado so substitui pendente; pago fora de ordem antes do Pix preserva estado pago',async()=>{
 const db=await fixture(0);
 await storeOrder(db,msg('pending'));assert.equal((await storeOrder(db,msg('expired'))).state,'expired');assert.equal((await storeOrder(db,msg('pending'))).duplicate,true);
 assert.equal((await rows(db,'SELECT status FROM verdefy_pix_orders'))[0].status,'expired');
 await storeOrder(db,msg('paid'));assert.equal((await rows(db,'SELECT status FROM verdefy_pix_orders'))[0].status,'paid');
 const other=await fixture(0);await storeOrder(other,msg('paid',{orderId:'ord-2'}));assert.equal((await storeOrder(other,msg('pending',{orderId:'ord-2'}))).state,'paid');
 assert.equal((await rows(other,'SELECT status FROM verdefy_pix_orders'))[0].status,'paid');
 assert.equal((await storeOrder(other,msg('refunded',{orderId:'ord-3',paidAt:undefined}))).state,'refund_without_paid_record');assert.equal((await rows(other,'SELECT * FROM verdefy_sales')).length,1);
});

test('funil: Pix gerado pela data de geracao, aprovado pela data de pagamento, sem duplicar pedido nem receita',async()=>{
 const db=await fixture(0);
 await storeOrder(db,msg('pending',{orderId:'a'}));await storeOrder(db,msg('paid',{orderId:'a'}));
 await storeOrder(db,msg('pending',{orderId:'b',createdAt:iso(day-2*H)}));await storeOrder(db,msg('paid',{orderId:'b',createdAt:iso(day-2*H),paidAt:iso(day+H)}));
 await storeOrder(db,msg('pending',{orderId:'c',createdAt:iso(day+12*H)}));await storeOrder(db,msg('paid',{orderId:'c',createdAt:iso(day+12*H),paidAt:iso(day+24*H+H)}));
 await storeOrder(db,msg('pending',{orderId:'d',amount:5000}));
 await storeOrder(db,msg('pending',{orderId:'e'}));await storeOrder(db,msg('expired',{orderId:'e'}));
 await storeOrder(db,msg('paid',{orderId:'f'}));await storeOrder(db,msg('refunded',{orderId:'f'}));
 await storeOrder(db,validateSale({...base,orderId:'g',status:'paid',confirmedByProvider:false,confirmationSource:'admin',createdAt:iso(day+9*H),paidAt:iso(day+9*H)}));
 const today=await storedSales(db,{start:day,end:day+86400000});
 const ids=today.orders.map(o=>o.id).sort();assert.deepEqual(ids,['a','b','c','d','e','f','g']);
 const s=summarize(today.orders,[]);
 // Pix hoje: a,c,d,e e f (pago pelo gateway sem aviso de Pix, criado hoje). b foi gerado ontem; g e confirmacao do admin sem Pix registrado.
 assert.equal(s.pix,5);assert.equal(s.paid,3);assert.equal(s.revenue,3794*3);assert.equal(s.pending,1);assert.equal(s.pendingRevenue,5000);assert.equal(s.refunded,1);
 const listed=today.orders.filter(o=>o.listed!==false).map(o=>o.id+':'+o.payment_status).sort();
 assert.deepEqual(listed,['a:PAID','b:PAID','d:WAITING_PAYMENT','e:EXPIRED','f:REFUNDED','g:PAID']);
 const yesterday=summarize((await storedSales(db,{start:day-86400000,end:day})).orders,[]);assert.equal(yesterday.pix,1);assert.equal(yesterday.paid,0);assert.equal(yesterday.revenue,0);
 const tomorrow=summarize((await storedSales(db,{start:day+86400000,end:day+2*86400000})).orders,[]);assert.equal(tomorrow.pix,0);assert.equal(tomorrow.paid,1);
 const filtered=selectData(today.orders,[],[{id:'120250073311300694',account_id:account,name:'Campanha'}],[],{account:account,campaign:'120250073311300694',project:'all',business:'all'});
 assert.equal(filtered.orders.length,7);assert.equal(filtered.unattributed,0);
 const none=selectData(today.orders,[],[{id:'999',account_id:account,name:'Campanha'}],[],{account:account,campaign:'999',project:'all',business:'all'});assert.equal(summarize(none.orders,[]).pix,0);
});

test('Purchase central: gateway e admin autorizado apos corte, event_id estavel e dados do navegador do pedido',async()=>{
 const db=await fixture(1,day+10*H);
 const browser={source_url:'https://store.invalid/pagamento',fbp:'fb.1.1700000000000.123',fbc:'fb.1.1700000000000.abc',ip:'203.0.113.9',user_agent:'Cliente/1.0'};
 assert.equal((await storeOrder(db,msg('pending'),browser)).capi,undefined);
 assert.equal((await storeOrder(db,msg('paid'),browser)).capi,'queued');
 assert.equal((await storeOrder(db,msg('paid',{eventId:'other-id'}),browser)).capi,'duplicate');
 const out=await rows(db,'SELECT * FROM capi_outbox');assert.equal(out.length,1);assert.equal(out[0].event_id,'pix_ord-1');
 const body=JSON.parse(out[0].body);assert.equal(body.event_name,'Purchase');assert.equal(body.custom_data.value,37.94);assert.equal(body.custom_data.currency,'BRL');assert.equal(body.event_time,Math.floor((day+10*H+5*60000)/1000));assert.equal(body.event_source_url,'https://store.invalid/pagamento');
 assert.deepEqual(body.user_data,{fbp:browser.fbp,fbc:browser.fbc,client_ip_address:browser.ip,client_user_agent:browser.user_agent});assert.equal(body.user_data.external_id,undefined);assert.equal(body.user_data.em,undefined);
 assert.equal((await storeOrder(db,msg('paid',{orderId:'early',paidAt:iso(day+9*H)}))).capi,'before_cutoff');
 assert.equal((await storeOrder(db,validateSale({...base,orderId:'adm',eventId:'pix_adm',status:'paid',confirmedByProvider:false,confirmationSource:'admin',paidAt:iso(day+11*H)}))).capi,'queued');
 assert.equal((await storeOrder(db,msg('paid',{orderId:'x',tracking:{}}))).capi,'no_tracker');
 assert.equal((await storeOrder(db,msg('paid',{orderId:'y'}),{source_url:'https://outra.invalid/pagamento'})).capi,'origin_mismatch');
 await storeOrder(db,msg('refunded'));assert.equal((await rows(db,'SELECT * FROM capi_outbox')).length,2);
 assert.equal(JSON.parse((await rows(db,"SELECT body FROM verdefy_sales WHERE order_id='ord-1'"))[0].body).ip,undefined);
});

test('fila: recusa e incerteza sao registradas sem reenvio cego; pausa cancela pendencias',async t=>{
 // Keep this fixed-date fixture within Meta's allowed event age, independently of the calendar.
 t.mock.method(Date,'now',()=>day+12*H);
 const db=await fixture(1,0);await storeOrder(db,msg('paid',{orderId:'r1',eventId:'pix_r1'}));await storeOrder(db,msg('paid',{orderId:'r2',eventId:'pix_r2'}));
 let calls=0;const env={DB:db,META_CAPI:{async status(){return {connected:true};},async sendEvent(p,e){calls++;if(e.event_id==='pix_r1')return {accepted:false,code:100};throw Error('timeout');}}};
 await drainCapi(env);await drainCapi(env);assert.equal(calls,2);
 assert.deepEqual((await rows(db,'SELECT event_id,state FROM capi_outbox ORDER BY event_id')).map(r=>r.event_id+':'+r.state),['pix_r1:failed','pix_r2:uncertain']);
 assert.deepEqual((await rows(db,'SELECT event_name,state,code FROM capi_attempts ORDER BY state')).map(r=>r.state+':'+r.code),['failed:100','uncertain:null']);
 await storeOrder(db,msg('paid',{orderId:'r3',eventId:'pix_r3'}));
 const post=d=>new Request('https://panel.invalid/api/integrations',{method:'POST',body:JSON.stringify(d)});
 const r=await (await integrationSettings(post({action:'deactivate-destination',tracker}),db,async()=>[],async()=>[])).json();assert.equal(r.enabled,false);assert.equal(r.cancelled,1);
 await drainCapi(env);assert.equal(calls,2);assert.equal((await rows(db,"SELECT state FROM capi_outbox WHERE event_id='pix_r3'"))[0].state,'cancelled');
 assert.equal((await storeOrder(db,msg('paid',{orderId:'r4'}))).capi,'inactive');
 const reactivated=await integrationSettings(post({action:'activate-destination',tracker,confirmOtherSenderStopped:true}),db,async()=>[{id:account}],async()=>[{id:pixel}]);assert.equal(reactivated.status,200);
 await drainCapi(env);assert.equal(calls,2);
});

test('credencial pode substituir origem existente sem criar outra; origem desconhecida e recusada; contrato funciona pelo HTTP',async()=>{
 const db=await fixture(0);await storeOrder(db,msg('paid',{orderId:'legacy'}));
 const post=d=>new Request('https://panel.invalid/api/integrations',{method:'POST',body:JSON.stringify(d)});
 assert.equal((await integrationSettings(post({action:'credential',name:'X',source:'inexistente'}),db,async()=>[])).status,400);
 const same=await (await integrationSettings(post({action:'credential',name:'GOKOCO nova',source:'gokoco'}),db,async()=>[])).json();assert.equal(same.source,'gokoco');
 const fresh=await (await integrationSettings(post({action:'credential',name:'Nova loja'}),db,async()=>[])).json();assert.match(fresh.source,/^src_/);
 const send=(token,body)=>receiver.fetch(new Request('https://isolated.invalid/v1/sales',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}),{DB:db,SALES_TOKEN:'legacy-isolated'});
 const pending={...base,orderId:'http-1',status:'pending',createdAt:iso(Date.now()-60000),tracking:{...base.tracking,_browser:{ip:'203.0.113.1'}}};
 assert.equal((await send('vfy_'+'0'.repeat(64),pending)).status,401);
 assert.equal((await send(same.token,pending)).status,200);
 assert.equal((await send(same.token,{...pending,source:'src_other'})).status,400);
 assert.equal((await send(fresh.token,pending)).status,400);
 const ok=await (await send('legacy-isolated',{...pending,status:'paid',confirmedByProvider:true,paidAt:iso(Date.now())})).json();assert.equal(ok.ok,true);assert.equal(ok.state,'paid');
 assert.equal((await rows(db,"SELECT count(*) AS n FROM verdefy_sales WHERE order_id='http-1'"))[0].n,1);
 assert.equal((await rows(db,'SELECT DISTINCT source FROM verdefy_sales'))[0].source,'gokoco');
 const g=await (await integrationSettings(new Request('https://panel.invalid/api/integrations'),db,async()=>[])).json();assert.deepEqual(g.sources.map(s=>s.source),['gokoco']);assert.equal(g.pixOrders[0].count,1);
});

test('contrato ponta a ponta: payloads do adaptador da loja passam no recebedor e levam dados do navegador ao Purchase',async t=>{
 let adapter;try{adapter=await import('../site-source/worker-src/verdefy-sales.js');}catch{return t.skip('site-source ausente');}
 const db=await fixture(1,0);const sent=[];
 const send=async(url,req)=>{const input=JSON.parse(req.body);sent.push(input);const r=await receiver.fetch(new Request('https://isolated.invalid/v1/sales',{method:'POST',headers:{Authorization:req.headers.Authorization,'Content-Type':'application/json'},body:req.body}),{DB:db,SALES_TOKEN:'legacy-isolated'});return new Response(await r.text(),{status:r.status});};
 const env={VERDEFY_SALES_TOKEN:'legacy-isolated'};
 const order={id:'0f1e2d3c-aaaa-bbbb-cccc-123456789abc',status:'pending',gateway:'masterfy',transaction_id:'tx-1',pix_code:'000201',amount:37.94,created_at:new Date(Date.now()-600000).toISOString(),products:[{name:'Escova',quantity:1}],tracking:{utm_id:'120250073311300694',utm_term:'111',utm_content:'222',verdefy_pixel:tracker,_browser:{fbp:'fb.1.1700000000000.1',fbc:null,ip:'203.0.113.7',user_agent:'Navegador/1',source_url:'https://store.invalid/pagamento'}}};
 const pixAt=new Date(Date.now()-500000).toISOString(),paidAt=new Date(Date.now()-60000).toISOString();
 assert.equal((await adapter.mirrorVerdefy(env,order,'pending',{pixAt},()=>assert.fail(),send)).verdefy_state,'pending');
 const paid=await adapter.mirrorVerdefy(env,{...order,status:'paid',tracking:{...order.tracking,_payment:{paid_at:paidAt}}},'paid',{},async()=>({isPaid:true,paidAt}),send);
 assert.equal(paid.verdefy_state,'paid');assert.equal(paid.capi,'queued');
 const [out]=await rows(db,'SELECT * FROM capi_outbox');assert.equal(out.event_id,'pix_'+order.id);const body=JSON.parse(out.body);
 assert.equal(body.user_data.client_ip_address,'203.0.113.7');assert.equal(body.user_data.client_user_agent,'Navegador/1');assert.equal(body.user_data.fbp,'fb.1.1700000000000.1');assert.equal(body.user_data.fbc,undefined);assert.equal(body.custom_data.value,37.94);assert.equal(body.event_time,Math.floor(Date.parse(paidAt)/1000));
 const [pix]=await rows(db,'SELECT * FROM verdefy_pix_orders');assert.equal(pix.created_at,Date.parse(pixAt));assert.equal(pix.status,'paid');
 const [sale]=await rows(db,'SELECT * FROM verdefy_sales');const stored=JSON.parse(sale.body);assert.equal(stored.source,'gokoco');assert.equal(stored.tracking.utm_term,'111');assert.equal(JSON.stringify(stored).includes('203.0.113.7'),false);
 assert.equal((await adapter.mirrorVerdefy(env,{...order,status:'refunded',tracking:{...order.tracking,_payment:{paid_at:paidAt}}},'refunded',{},async()=>({isRefunded:true}),send)).verdefy_state,'refunded');
 const s=summarize((await storedSales(db,{start:Date.now()-86400000,end:Date.now()+60000})).orders,[]);assert.equal(s.pix,1);assert.equal(s.paid,0);assert.equal(s.refunded,1);assert.equal(s.revenue,0);
});

test('pagamento recupera rastreador e UTMs apenas do mesmo source+pedido pendente',async()=>{
 const db=await fixture(1,0);await storeOrder(db,msg('pending'));
 const paid=await storeOrder(db,msg('paid',{tracking:{utm_id:'',verdefy_pixel:''}}));assert.equal(paid.capi,'queued');
 const saved=JSON.parse((await rows(db,"SELECT body FROM verdefy_sales WHERE order_id='ord-1'"))[0].body);assert.equal(saved.tracking.verdefy_pixel,tracker);assert.equal(saved.tracking.utm_id,base.tracking.utm_id);
 assert.equal((await storeOrder(db,msg('paid',{orderId:'another',tracking:{}}))).capi,'no_tracker');
});

test('Purchase sem verdefy_pixel usa fallback do tracker ligado à credencial; rejeição nunca é silenciosa',async()=>{
 const db=await fixture(1);
 await db.prepare('INSERT INTO tracking_pixel_sources VALUES(?,?)').bind(tracker,'gokoco').run();
 const semTracker=msg('paid',{orderId:'fallback-1',tracking:{utm_id:'111'}});
 const r=await storeOrder(db,semTracker);
 assert.equal(r.capi,'queued','fallback enfileira o Purchase em vez de descartar');
 // Tracker de outra origem: recusa registrada.
 const outro='22222222-2222-4222-8222-222222222222';
 await db.prepare('INSERT INTO tracking_pixel_sources VALUES(?,?)').bind(outro,'outra-loja').run();
 const cruzado=await storeOrder(db,msg('paid',{orderId:'fallback-2',tracking:{verdefy_pixel:outro}}));
 assert.equal(cruzado.capi,'tracker_other_source');
 // Dois trackers na mesma origem e venda sem tracker: ambíguo, registrado.
 await db.prepare('INSERT INTO tracking_pixel_sources VALUES(?,?)').bind('33333333-3333-4333-8333-333333333333','gokoco').run();
 const ambiguo=await storeOrder(db,msg('paid',{orderId:'fallback-3',tracking:{}}));
 assert.equal(ambiguo.capi,'ambiguous_tracker');
 const rejeicoes=await rows(db,'SELECT order_id,reason FROM capi_rejections ORDER BY order_id');
 assert.deepEqual(rejeicoes.map(x=>[x.order_id,x.reason]),[['fallback-2','tracker_other_source'],['fallback-3','ambiguous_tracker']]);
});
