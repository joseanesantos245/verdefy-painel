import test from 'node:test';import assert from 'node:assert/strict';import {validateSale} from '../services/sales/worker.js';
const base={source:'gokoco',orderId:'order-1',status:'paid',confirmedByProvider:true,currency:'BRL',amount:1000,paidAt:new Date().toISOString()};
test('recebedor exige confirmação da fonte e centavos inteiros; remove dados pessoais',()=>{assert.equal(validateSale(base).amount,1000);for(const patch of [{status:'pending'},{confirmedByProvider:false},{amount:1.2},{currency:'dolar'},{netAmount:1001},{orderId:'../x'}])assert.throws(()=>validateSale({...base,...patch}));assert.equal(validateSale({...base,document:'sensitive'}).document,undefined);});
import receiver from '../services/sales/worker.js';
import {timingSafeEqual} from 'node:crypto';
crypto.subtle.timingSafeEqual=timingSafeEqual;
import {DatabaseSync} from 'node:sqlite';
test('autenticação bloqueia antes do banco; reentrega não duplica venda',async()=>{
 let inserts=0;const s=new DatabaseSync(':memory:');
 const DB={prepare(q){const st=s.prepare(q);let p=[];return {bind(...v){p=v;return this;},async run(){if(q.startsWith('INSERT'))inserts++;return {meta:{changes:Number(st.run(...p).changes)}};},async first(){return st.get(...p)||null;},async all(){return {results:st.all(...p)};}};},async batch(a){return Promise.all(a.map(x=>x.run()));}};
 const request=token=>new Request('https://isolated.invalid/v1/sales',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(base)});
 assert.equal((await receiver.fetch(request('wrong'),{SALES_TOKEN:'isolated',DB})).status,401);assert.equal(inserts,0);
 assert.equal((await (await receiver.fetch(request('isolated'),{SALES_TOKEN:'isolated',DB})).json()).duplicate,false);
 assert.equal((await (await receiver.fetch(request('isolated'),{SALES_TOKEN:'isolated',DB})).json()).duplicate,true);
});

test('admin confirmation is explicit and restricted to existing owner source',()=>{
 const d={...base,confirmedByProvider:false,confirmationSource:'admin'};
 assert.equal(validateSale(d).confirmationSource,'admin');
 assert.throws(()=>validateSale({...d,source:'another'},'another'));
 assert.throws(()=>validateSale({...d,confirmationSource:'unknown'}));
 assert.equal(validateSale(base).confirmationSource,'provider');
});

test('conexão autenticada confirma origem sem criar venda ou evento',async()=>{const r=await receiver.fetch(new Request('https://isolated.invalid/v1/connection',{headers:{Authorization:'Bearer isolated'}}),{SALES_TOKEN:'isolated',DB:new Proxy({},{get(){throw Error('não deve consultar banco');}})});assert.equal(r.status,200);assert.equal((await r.json()).source,'gokoco');assert.equal(r.headers.get('Cache-Control'),'no-store');});
