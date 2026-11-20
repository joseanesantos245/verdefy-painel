import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {customerPanel} from '../services/customer-installation/panel.js';
import {panelApi,panelDocument} from '../services/customer-auth/panel.js';
import {initSales} from '../services/sales/order-storage.js';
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
