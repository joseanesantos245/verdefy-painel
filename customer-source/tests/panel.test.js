import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {customerPanel} from '../services/customer-installation/panel.js';
import {panelApi,panelDocument} from '../services/customer-auth/panel.js';
import {initSales,storeOrder} from '../services/sales/order-storage.js';
import {dashboardValues} from '../dist/modules/dashboard-metrics.js';
import {readFile} from 'node:fs/promises';

function database(){
 const db=new DatabaseSync(':memory:');
 return {prepare(sql){const stmt=db.prepare(sql);let values=[];return {
  bind(...args){values=args;return this;},async run(){return {meta:{changes:stmt.run(...values).changes}};},
  async all(){return {results:stmt.all(...values)};},async first(){return stmt.get(...values);}
 };},async batch(statements){return Promise.all(statements.map(s=>s.run()));}};
}
test('original panel contract keeps filters and financial settings inside the customer database',async()=>{
 const make=()=>({CENTRAL_DB:database(),CUSTOMER_STORES:[],CUSTOMER_META_CONNECTED:false,
  CUSTOMER_OWNER:crypto.randomUUID(),ADMIN_EMAIL:'isolated@example.invalid',
  META_CONNECTOR:{fetch:req=>Response.json({data:[]})}});
 const a=make(),b=make();await initSales(a.CENTRAL_DB);await initSales(b.CENTRAL_DB);
 const req=(path,body)=>new Request('https://installation.internal/api/'+path,{
  method:body?'POST':'GET',headers:{Origin:'https://installation.internal','Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined});
 const d=await (await customerPanel(req('dashboard?preset=today'),a)).json();
 assert.equal(d.meta.available,false);assert.equal(d.orders.length,0);
 assert.equal(d.stats.spend,null);
 const fee={gateway:'isolated',percent:7.99,fixed_cents:149};
 assert.equal((await customerPanel(req('fees',fee),a)).status,200);
 assert.equal((await(await customerPanel(req('fees'),a)).json()).fees.length,1);
 assert.equal((await(await customerPanel(req('fees'),b)).json()).fees.length,0);
 const catalog=await(await customerPanel(req('catalog'),a)).json();
 assert.deepEqual(catalog.projects,[]);
 assert.deepEqual(catalog.accounts,[]);
 assert.equal((await customerPanel(req('dashboard?account=999999'),a)).status,400);
});
test('official document and empty installation APIs use the authenticated customer identity',async()=>{
 const template=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
 const response=await panelDocument(new Request('https://portal.invalid/conta'),{
  ASSETS:{fetch:async()=>new Response(template)}
 },{user_metadata:{verdefy_profile:{name:'<Ana>'}}});
 const html=await response.text();
 assert.match(html,/data-customer-name="&lt;Ana&gt;"/);
 assert.match(html,/id="dashboard-top"|class="dashboard-top"/);
 assert.doesNotMatch(html,/wsssfmeng@gmail.com/);
 assert.match(html,/data-view="fees"/);
 const data=await(await panelApi(new Request('https://portal.invalid/api/dashboard'),{},
  {id:crypto.randomUUID()})).json();
 assert.equal(data.meta.available,false);
 assert.equal(data.stats.spend,null);
 assert.deepEqual(data.orders,[]);
});
test('o menu do portal abre a página de notificações servida pelo Worker',async()=>{
 const script=await readFile(new URL('../dist/customer-panel.js',import.meta.url),'utf8');
 assert.match(script,/data-notifications-link/);
 assert.match(script,/'\/conta\/notificacoes'/);
 const dashboard=await readFile(new URL('../services/customer-auth/dashboard.js',import.meta.url),'utf8');
 assert.match(dashboard,/<a href="\/conta\/notificacoes"><span class="nav-icon">♧<\/span><span class="nav-text">Notificações<\/span><\/a>/);
});
test('faturamento accumulates across sales and persists even when Meta is disconnected or in error',async()=>{
 const env={CENTRAL_DB:database(),CUSTOMER_STORES:[{id:'store-1',source:'store-1',name:'Loja 1',origin:'https://example.com'}],
  CUSTOMER_META_CONNECTED:false,CUSTOMER_OWNER:crypto.randomUUID(),ADMIN_EMAIL:'owner@example.invalid',
  META_CONNECTOR:{fetch:async()=>{return new Response(JSON.stringify({message:'Meta disconnected'}),{status:503});}}};
 await initSales(env.CENTRAL_DB);
 const req=query=>new Request('https://installation.internal/api/dashboard?'+query,{
  method:'GET',headers:{Origin:'https://installation.internal','Content-Type':'application/json'}});

 // Sale 1: R$ 100,00 yesterday
 await storeOrder(env.CENTRAL_DB,{source:'store-1',orderId:'ord-1',status:'paid',confirmedByProvider:true,amount:10000,
  paidAt:'2026-11-20T12:00:00Z',createdAt:'2026-11-20T12:00:00Z'});
 // Sale 2: R$ 50,00 today
 const today=new Date().toISOString();
 await storeOrder(env.CENTRAL_DB,{source:'store-1',orderId:'ord-2',status:'paid',confirmedByProvider:true,amount:5000,
  paidAt:today,createdAt:today});

 // Even though Meta connector returns 503 error, dashboard must return 200 with all sales
 const res=await customerPanel(req('preset=maximum'),env);
 assert.equal(res.status,200);
 const data=await res.json();
 assert.equal(data.meta.available,false);
 assert.equal(data.stats.allTimeRevenue,15000);
 assert.equal(data.stats.allTimePaid,2);
 const values=dashboardValues(data);
 assert.equal(values.revenue,15000);
 assert.equal(values.paid,2);

 // Querying preset=today respects the period for the cards while preserving lifetime allTimeRevenue
 const resToday=await customerPanel(req('preset=today'),env);
 assert.equal(resToday.status,200);
 const dataToday=await resToday.json();
 assert.equal(dataToday.stats.allTimeRevenue,15000); // Lifetime revenue for the header progress bar
 const valuesToday=dashboardValues(dataToday);
 assert.equal(valuesToday.revenue,5000); // Card shows today's revenue correctly!
 assert.equal(valuesToday.paid,1); // Card shows today's paid count correctly!

 // Add Sale 3: R$ 25,00
 await storeOrder(env.CENTRAL_DB,{source:'store-1',orderId:'ord-3',status:'paid',confirmedByProvider:true,amount:2500,
  paidAt:today,createdAt:today});
 const resAfter=await customerPanel(req('preset=maximum'),env);
 const dataAfter=await resAfter.json();
 assert.equal(dataAfter.stats.allTimeRevenue,17500);
 assert.equal(dashboardValues(dataAfter).revenue,17500);
});
