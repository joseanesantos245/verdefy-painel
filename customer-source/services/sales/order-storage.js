import {enqueueCapi} from './capi.js';

// verdefy_sales guarda pagamentos confirmados (e estornos desses pagamentos); verdefy_pix_orders guarda Pix gerados pelo gateway.
export async function initSales(db){await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))'),db.prepare('CREATE TABLE IF NOT EXISTS verdefy_pix_orders(source TEXT NOT NULL,order_id TEXT NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,amount INTEGER NOT NULL,body TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(source,order_id))')]);await db.prepare('CREATE INDEX IF NOT EXISTS verdefy_pix_orders_created ON verdefy_pix_orders(created_at)').run();}
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=Date.now()+300000;
export function validateSale(d,source,allowAdmin=false){
 const status=d?.status;const provider=d?.confirmedByProvider===true;
 const adminPaid=status==='paid'&&allowAdmin&&d.confirmedByProvider===false&&d.confirmationSource==='admin';
 if(d?.source!==source||!['pending','expired','paid','refunded'].includes(status)||!/^[-\w]{1,100}$/.test(d.orderId||'')||d.currency!=='BRL'||!Number.isSafeInteger(d.amount)||d.amount<=0||d.amount>100000000)throw Error('Venda confirmada inválida.');
 if(status==='pending'&&!date(d.createdAt))throw Error('Pix gerado sem data válida.');
 if(status==='expired'&&(!provider||!date(d.createdAt)))throw Error('Expiração não confirmada.');
 if(status==='paid'&&(!(provider||adminPaid)||!date(d.paidAt)))throw Error('Venda confirmada inválida.');
 if(status==='refunded'&&(!provider||d.paidAt!=null&&!date(d.paidAt)||d.refundedAt!=null&&!date(d.refundedAt)))throw Error('Estorno não confirmado.');
 if(d.netAmount!==null&&d.netAmount!==undefined&&(!Number.isSafeInteger(d.netAmount)||d.netAmount<0||d.netAmount>d.amount))throw Error('Líquido inválido.');
 if(d.eventId!==undefined&&d.eventId!==null&&!/^[\w:.-]{1,100}$/.test(d.eventId))throw Error('event_id inválido.');
 const paidAt=status==='paid'||status==='refunded'&&d.paidAt?d.paidAt:null;
 return {source,orderId:d.orderId,status,confirmationSource:status==='pending'?'gateway_pix':adminPaid?'admin':'provider',currency:'BRL',amount:d.amount,netAmount:d.netAmount??null,paidAt,createdAt:date(d.createdAt)?d.createdAt:paidAt,...(status==='refunded'?{refundedAt:d.refundedAt||null}:{}),eventId:d.eventId||'purchase:'+source+':'+d.orderId,gateway:String(d.gateway||'').slice(0,50),items:(d.items||[]).slice(0,50).map(i=>({productId:String(i.productId||'').slice(0,80),title:String(i.title||'').slice(0,200),quantity:Math.max(1,Math.min(1000,Number(i.quantity)||1))})),tracking:Object.fromEntries(['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term','verdefy_pixel','fbp','fbc'].map(k=>[k,String(d.tracking?.[k]||'').slice(0,300)]))};
}
// Estados avancam somente: pending -> expired -> paid -> refunded. Avisos atrasados nao revertem pagamento nem estorno.
export async function storeOrder(db,d,browser={}){
 await initSales(db);const now=Date.now(),key=[d.source,d.orderId];
 const saleOf=async()=>{const r=await db.prepare("SELECT coalesce(json_extract(body,'$.status'),'paid') AS status,body FROM verdefy_sales WHERE source=? AND order_id=?").bind(...key).first();return r?{status:r.status,body:JSON.parse(r.body)}:null;};
 if(d.status==='pending'||d.status==='expired'){
  const sale=await saleOf();const initial=sale?sale.status:d.status;
  const r=await db.prepare("INSERT INTO verdefy_pix_orders VALUES(?,?,?,?,?,?,?) ON CONFLICT(source,order_id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at WHERE verdefy_pix_orders.status='pending' AND excluded.status='expired'").bind(...key,Date.parse(d.createdAt),initial,d.amount,JSON.stringify(d),now).run();
  return {duplicate:r.meta.changes===0,state:sale?sale.status:d.status};
 }
 if(d.status==='paid'){
  // Preserva rastreamento do mesmo pedido; nenhuma inferencia por nome.
  const previous=await db.prepare('SELECT body FROM verdefy_pix_orders WHERE source=? AND order_id=?').bind(...key).first();
  if(previous){const saved=JSON.parse(previous.body).tracking||{};d={...d,tracking:{...saved,...Object.fromEntries(Object.entries(d.tracking||{}).filter(([,v])=>v!==''&&v!=null))}};}
  const r=await db.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?) ON CONFLICT(source,order_id) DO NOTHING').bind(...key,Date.parse(d.paidAt),JSON.stringify(d)).run();
  await db.prepare("UPDATE verdefy_pix_orders SET status='paid',updated_at=? WHERE source=? AND order_id=? AND status IN ('pending','expired')").bind(now,...key).run();
  const sale=await saleOf();let capi;
  // Purchase central para gateway ou admin legado explicitamente autorizado; event_id vem do primeiro registro, estavel em reenvios.
  if(sale.status==='paid'&&sale.body.capiAllowed!==false)capi=await enqueueCapi(db,{tracker:sale.body.tracking?.verdefy_pixel,eventId:sale.body.eventId||'purchase:'+d.source+':'+d.orderId,name:'Purchase',at:Date.parse(sale.body.paidAt),value:sale.body.amount,url:browser.source_url,user:{fbp:browser.fbp||sale.body.tracking?.fbp,fbc:browser.fbc||sale.body.tracking?.fbc,client_ip_address:browser.ip,client_user_agent:browser.user_agent}});
  return {duplicate:r.meta.changes===0,state:sale.status,...(capi?{capi}:{})};
 }
 const refundedAt=d.refundedAt||null,detectedAt=new Date(now).toISOString();
 const r=await db.prepare("UPDATE verdefy_sales SET body=json_set(body,'$.status','refunded','$.refundedAt',?,'$.refundDetectedAt',?) WHERE source=? AND order_id=? AND coalesce(json_extract(body,'$.status'),'paid')='paid'").bind(refundedAt,detectedAt,...key).run();
 await db.prepare("UPDATE verdefy_pix_orders SET status='refunded',updated_at=? WHERE source=? AND order_id=? AND status<>'refunded'").bind(now,...key).run();
 if(r.meta.changes)return {duplicate:false,state:'refunded'};
 if(await saleOf())return {duplicate:true,state:'refunded'};
 if(!d.paidAt)return {duplicate:false,state:'refund_without_paid_record'};
 await db.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?) ON CONFLICT(source,order_id) DO NOTHING').bind(...key,Date.parse(d.paidAt),JSON.stringify({...d,refundDetectedAt:detectedAt})).run();
 return {duplicate:false,state:'refunded'};
}
