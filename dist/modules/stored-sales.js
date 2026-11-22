import {readFinance,orderCosts} from './finance-rules.js';
const STATUS={paid:'PAID',refunded:'REFUNDED',pending:'WAITING_PAYMENT',expired:'EXPIRED'};
// Pix gerado conta pela data de geracao; aprovacao/estorno pela data confirmada de pagamento. Um pedido aparece uma unica vez.
export async function storedSales(db,p){
 const missingTable=e=>/no such table/i.test(String(e?.message||e));
 const readRows=async()=>Promise.all([
  db.prepare('SELECT (SELECT COUNT(*) FROM verdefy_sales)+(SELECT COUNT(*) FROM verdefy_pix_orders) AS count').first(),
  db.prepare('SELECT s.body,x.created_at AS pix_at FROM verdefy_sales s LEFT JOIN verdefy_pix_orders x ON x.source=s.source AND x.order_id=s.order_id WHERE s.paid_at>=? AND s.paid_at<? ORDER BY s.paid_at DESC LIMIT 10001').bind(p.start,p.end).all(),
  db.prepare('SELECT x.body,x.status,x.created_at AS pix_at,s.body AS sale FROM verdefy_pix_orders x LEFT JOIN verdefy_sales s ON s.source=x.source AND s.order_id=x.order_id WHERE x.created_at>=? AND x.created_at<? AND (s.paid_at IS NULL OR s.paid_at<? OR s.paid_at>=?) ORDER BY x.created_at DESC LIMIT 10001').bind(p.start,p.end,p.start,p.end).all()
 ]);
 const rowsTask=readRows().catch(async e=>{if(!missingTable(e))throw e;await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))'),db.prepare('CREATE TABLE IF NOT EXISTS verdefy_pix_orders(source TEXT NOT NULL,order_id TEXT NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,amount INTEGER NOT NULL,body TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(source,order_id))')]);return readRows();});
 const feesTask=Promise.resolve().then(()=>db.prepare('SELECT * FROM gateway_fees').all()).catch(async e=>{if(!missingTable(e))throw e;await db.prepare('CREATE TABLE IF NOT EXISTS gateway_fees(gateway TEXT PRIMARY KEY,percent REAL NOT NULL,fixed_cents INTEGER NOT NULL,updated_at TEXT NOT NULL)').run();return db.prepare('SELECT * FROM gateway_fees').all();});
 const namesTask=Promise.resolve().then(()=>db.prepare('SELECT source,name FROM api_credentials').all()).catch(()=>({results:[]}));
 const allTimeTask=Promise.resolve().then(()=>db.prepare("SELECT COUNT(*) AS total_paid, COALESCE(SUM(CAST(json_extract(body,'$.amount') AS INTEGER)), 0) AS total_revenue FROM verdefy_sales WHERE coalesce(json_extract(body,'$.status'),'paid')='paid'").first()).catch(()=>({total_paid:0,total_revenue:0}));
 const [[total,paid,pix],feeRows,names,allTime]=await Promise.all([rowsTask,feesTask,namesTask,allTimeTask]);
 if(!total?.count)throw Object.assign(Error('NO_SALES_SOURCE'),{publicMessage:'Nenhuma venda confirmada recebida ainda. A conexão do backend da loja está em preparação.'});
 if(paid.results.length>10000||pix.results.length>10000)throw Error('Limite de pedidos excedido.');
 const rules=await readFinance(db);
 const fees=feeRows.results,sourceNames=new Map(names.results.map(row=>[row.source,row.name]));
 const inPeriod=t=>Number.isFinite(t)&&t>=p.start&&t<p.end;
 const order=(d,status,flags)=>{const fee=fees.find(f=>f.gateway===d.gateway);const real=Number.isSafeInteger(d.netAmount);const financialNet=real?d.netAmount:fee?Math.max(0,d.amount-Math.round(d.amount*fee.percent/100)-fee.fixed_cents):null;const additionalCosts=orderCosts(rules,{...d,financialNet});return {additionalCosts,productCosts:orderCosts(rules.filter(r=>r.kind==='cost'),{...d,financialNet}),id:d.orderId,order_code:d.orderId,project:d.source,sourceName:sourceNames.get(d.source)||d.source,gateway:d.gateway,confirmationSource:d.confirmationSource||'provider',currency:d.currency,amount:d.amount,...(real?{netAmount:d.netAmount}:fee?{estimatedNetAmount:Math.max(0,d.amount-Math.round(d.amount*fee.percent/100)-fee.fixed_cents)}:{}),missingFee:status==='PAID'&&flags.paidInPeriod&&((!real&&!fee)||additionalCosts===null),payment_status:status,created_at:Date.parse(d.createdAt),paid_at:d.paidAt?Date.parse(d.paidAt):null,refunded_at:d.refundedAt?Date.parse(d.refundedAt):null,customer:{name:'',email:''},items:d.items,attribution:{last:d.tracking},bumps:[],stage:0,deliveryStatus:'unavailable',...flags};};
 const orders=paid.results.map(row=>{const d=JSON.parse(row.body);const pixInPeriod=row.pix_at!=null?inPeriod(row.pix_at):d.confirmationSource!=='admin'&&inPeriod(Date.parse(d.createdAt));return order(d,STATUS[d.status]||'PAID',{pixInPeriod,paidInPeriod:true});});
 for(const row of pix.results){if(row.sale){const d=JSON.parse(row.sale);orders.push(order(d,STATUS[d.status]||'PAID',{pixInPeriod:true,paidInPeriod:false,listed:false}));continue;}const d=JSON.parse(row.body);orders.push(order({...d,status:row.status},STATUS[row.status]||'WAITING_PAYMENT',{pixInPeriod:true}));}
 return {orders,fees:[],allTimeRevenue:Number(allTime?.total_revenue)||0,allTimePaid:Number(allTime?.total_paid)||0};
}
