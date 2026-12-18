import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {storeOrder} from '../services/sales/worker.js';import {purgeAttribution,ATTRIBUTION_WINDOW} from '../services/sales/attribution.js';
function database(){const s=new DatabaseSync(':memory:');return {s,prepare(q){const st=s.prepare(q);let p=[];return {bind(...v){p=v;return this;},async run(){return {meta:{changes:Number(st.run(...p).changes)}};},async first(){return st.get(...p)||null;},async all(){return {results:st.all(...p)};}};},async batch(a){const r=[];for(const x of a)r.push(await x.run());return r;}};}
const em='a'.repeat(64),ph='b'.repeat(64),other='c'.repeat(64),source='src_loja';
const utm={utm_id:'120255366659530184',utm_source:'FB',utm_medium:'Loja Broad|1',utm_campaign:'Volume|120255366659530184',utm_content:'anuncio|2',utm_term:'an'};
const empty={utm_id:'',utm_source:'',utm_medium:'',utm_campaign:'',utm_content:'',utm_term:'',verdefy_pixel:'px',fbp:'',fbc:'',visitor_id:''};
const order=(orderId,status,tracking,minutesAgo)=>{const t=new Date(Date.now()-minutesAgo*60000).toISOString();return {source,orderId,status,currency:'BRL',amount:9790,createdAt:t,...(status==='paid'?{paidAt:t,confirmationSource:'provider'}:{}),eventId:'compra_'+orderId,items:[],tracking:{...empty,...tracking}};};
const sale=async(db,id)=>JSON.parse((await db.prepare('SELECT body FROM verdefy_sales WHERE order_id=?').bind(id).first()).body);
test('compra pelo WhatsApp sem UTM herda a campanha do Pix que veio do anúncio (mesmo e-mail)',async()=>{
 const db=database();
 await storeOrder(db,order('pix-anuncio','pending',{...utm,fbc:'fb.1.1.click'},120),{hashed:{em,ph}});
 await storeOrder(db,order('venda-whats','paid',{},5),{hashed:{em}});
 const s=await sale(db,'venda-whats');
 assert.equal(s.tracking.utm_campaign,utm.utm_campaign);assert.equal(s.tracking.utm_id,utm.utm_id);assert.equal(s.tracking.fbc,'fb.1.1.click');
 assert.deepEqual({by:s.attribution.by,orderId:s.attribution.orderId},{by:'customer',orderId:'pix-anuncio'});
 // Nada em texto puro nem o hash da loja: só SHA-256(loja+identificador).
 const keys=db.s.prepare('SELECT key FROM customer_attribution').all().map(r=>r.key);assert.equal(keys.length,2);for(const k of keys){assert.match(k,/^[a-f0-9]{64}$/);assert.notEqual(k,em);assert.notEqual(k,ph);}
});
test('Pix gerado sem UTM também herda; o pagamento do mesmo pedido mantém a herança',async()=>{
 const db=database();
 await storeOrder(db,order('pix-anuncio','pending',utm,60),{hashed:{ph}});
 await storeOrder(db,order('pix-whats','pending',{},10),{hashed:{ph}});
 await storeOrder(db,order('pix-whats','paid',{},2),{});
 const s=await sale(db,'pix-whats');assert.equal(s.tracking.utm_source,'FB');assert.equal(s.attribution.orderId,'pix-anuncio');
});
test('sem identificador igual, recusa de cookies, outra loja ou fora de 30 dias: não herda',async()=>{
 const db=database();
 await storeOrder(db,order('pix-anuncio','pending',utm,60),{hashed:{em}});
 await storeOrder(db,order('outro-cliente','paid',{},5),{hashed:{em:other}});
 await storeOrder(db,order('recusou','paid',{},5),{hashed:{em},consent:'denied'});
 await storeOrder(db,{...order('outra-loja','paid',{},5),source:'src_outra'},{hashed:{em}});
 for(const id of ['outro-cliente','recusou','outra-loja']){const s=await sale(db,id);assert.equal(s.tracking.utm_source,'');assert.equal(s.attribution,undefined);}
 const old=database();
 await storeOrder(old,order('pix-velho','pending',utm,31*24*60),{hashed:{em}});
 await storeOrder(old,order('venda-nova','paid',{},1),{hashed:{em}});
 assert.equal((await sale(old,'venda-nova')).tracking.utm_source,'');
 await purgeAttribution(old,Date.now());assert.equal(old.s.prepare('SELECT count(*) n FROM customer_attribution').get().n,0);
 assert.equal(ATTRIBUTION_WINDOW,30*86400000);
});
test('venda com UTM própria não é sobrescrita e vira a referência mais recente; ID anônimo e _fbp também ligam',async()=>{
 const db=database(),vid='0f8fad5b-d9cb-469f-a165-70867728950e';
 await storeOrder(db,order('pix-a','pending',utm,90),{hashed:{em}});
 const novo={...utm,utm_campaign:'Outra|999',utm_id:'999'};
 await storeOrder(db,order('venda-b','paid',{...novo,visitor_id:vid,fbp:'fb.1.1700000000000.123'},30),{hashed:{em}});
 assert.equal((await sale(db,'venda-b')).tracking.utm_campaign,'Outra|999');assert.equal((await sale(db,'venda-b')).attribution,undefined);
 await storeOrder(db,order('venda-c','paid',{},5),{hashed:{em}});assert.equal((await sale(db,'venda-c')).tracking.utm_id,'999');
 await storeOrder(db,order('venda-d','paid',{visitor_id:vid},4),{});assert.equal((await sale(db,'venda-d')).tracking.utm_id,'999');
 await storeOrder(db,order('venda-e','paid',{fbp:'fb.1.1700000000000.123'},3),{});assert.equal((await sale(db,'venda-e')).tracking.utm_id,'999');
});
