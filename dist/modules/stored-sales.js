import {readFinance,orderCosts} from './finance-rules.js';
const STATUS={paid:'PAID',refunded:'REFUNDED',pending:'WAITING_PAYMENT',expired:'EXPIRED'};
// Pix gerado conta pela data de geracao; aprovacao/estorno pela data confirmada de pagamento. Um pedido aparece uma unica vez.
// scope(source): a dashboard escolhida inclui esta integração? rate(moeda): cotação {rate,date} para converter em reais.
// Venda em outra moeda vira reais pela cotação informada (valor original preservado); sem cotação, fica fora e é contada em unconverted.
export async function storedSales(db,p,{scope=null,rate=null}={}){
 const missingTable=e=>/no such table/i.test(String(e?.message||e));
 const readRows=async()=>Promise.all([
  db.prepare('SELECT (SELECT COUNT(*) FROM verdefy_sales)+(SELECT COUNT(*) FROM verdefy_pix_orders) AS count').first(),
  db.prepare('SELECT s.body,x.created_at AS pix_at FROM verdefy_sales s LEFT JOIN verdefy_pix_orders x ON x.source=s.source AND x.order_id=s.order_id WHERE s.paid_at>=? AND s.paid_at<? ORDER BY s.paid_at DESC LIMIT 10001').bind(p.start,p.end).all(),
  db.prepare('SELECT x.body,x.status,x.created_at AS pix_at,s.body AS sale FROM verdefy_pix_orders x LEFT JOIN verdefy_sales s ON s.source=x.source AND s.order_id=x.order_id WHERE x.created_at>=? AND x.created_at<? AND (s.paid_at IS NULL OR s.paid_at<? OR s.paid_at>=?) ORDER BY x.created_at DESC LIMIT 10001').bind(p.start,p.end,p.start,p.end).all()
 ]);
 const rowsTask=readRows().catch(async e=>{if(!missingTable(e))throw e;await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))'),db.prepare('CREATE TABLE IF NOT EXISTS verdefy_pix_orders(source TEXT NOT NULL,order_id TEXT NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,amount INTEGER NOT NULL,body TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(source,order_id))')]);return readRows();});
 const feesTask=Promise.resolve().then(()=>db.prepare('SELECT * FROM gateway_fees').all()).catch(async e=>{if(!missingTable(e))throw e;await db.prepare('CREATE TABLE IF NOT EXISTS gateway_fees(gateway TEXT PRIMARY KEY,percent REAL NOT NULL,fixed_cents INTEGER NOT NULL,updated_at TEXT NOT NULL)').run();return db.prepare('SELECT * FROM gateway_fees').all();});
 const namesTask=Promise.resolve().then(()=>db.prepare('SELECT source,name FROM api_credentials').all()).catch(()=>({results:[]}));
 const allTimeTask=Promise.resolve().then(()=>db.prepare("SELECT source,coalesce(json_extract(body,'$.currency'),'BRL') AS currency,COUNT(*) AS total_paid, COALESCE(SUM(CAST(json_extract(body,'$.amount') AS INTEGER)), 0) AS total_revenue FROM verdefy_sales WHERE coalesce(json_extract(body,'$.status'),'paid')='paid' GROUP BY 1,2").all()).then(r=>r.results).catch(()=>[]);
 const [[total,paid,pix],feeRows,names,allTime]=await Promise.all([rowsTask,feesTask,namesTask,allTimeTask]);
 if(!total?.count)throw Object.assign(Error('NO_SALES_SOURCE'),{publicMessage:'Nenhuma venda confirmada recebida ainda. A conexão do backend da loja está em preparação.'});
 if(paid.results.length>10000||pix.results.length>10000)throw Error('Limite de pedidos excedido.');
 const rules=await readFinance(db);
 const inScope=src=>!scope||scope(src);
 const bodies=[...paid.results.map(r=>r.body),...pix.results.map(r=>r.sale||r.body)].map(b=>{try{return JSON.parse(b);}catch{return {};}});
 const currencies=[...new Set([...bodies.map(d=>d.currency),...allTime.map(r=>r.currency)].filter(c=>c&&c!=='BRL'))];
 const rates=Object.fromEntries(await Promise.all(currencies.map(async c=>[c,rate?await rate(c).catch(()=>null):null])));
 let unconverted=0;
 // Converte para reais (valor original guardado em originalAmount/originalCurrency). Sem cotação: null (fica fora).
 const toBRL=d=>{if(!d.currency||d.currency==='BRL')return d;const q=rates[d.currency];if(!Number.isFinite(q?.rate)||q.rate<=0){unconverted++;return null;}const k=x=>Number.isSafeInteger(x)?Math.round(x*q.rate):x;return {...d,amount:k(d.amount),netAmount:k(d.netAmount),originalAmount:d.amount,originalCurrency:d.currency,exchangeRate:q.rate,exchangeDate:q.date||null,currency:'BRL'};};
 const fees=feeRows.results,sourceNames=new Map(names.results.map(row=>[row.source,row.name]));
 const inPeriod=t=>Number.isFinite(t)&&t>=p.start&&t<p.end;
 const order=(d,status,flags)=>{const fee=fees.find(f=>f.gateway===d.gateway);const real=Number.isSafeInteger(d.netAmount);// Sem líquido na venda e sem taxa cadastrada: lucro/ROI estimados sem descontar taxa de gateway (identificado por feeUnknown).
const financialNet=real?d.netAmount:fee?Math.max(0,d.amount-Math.round(d.amount*fee.percent/100)-fee.fixed_cents):d.amount;const additionalCosts=orderCosts(rules,{...d,financialNet});return {additionalCosts,productCosts:orderCosts(rules.filter(r=>r.kind==='cost'),{...d,financialNet}),id:d.orderId,order_code:d.orderId,project:d.source,sourceName:sourceNames.get(d.source)||d.source,gateway:d.gateway,confirmationSource:d.confirmationSource||'provider',currency:d.currency,amount:d.amount,...(d.originalCurrency?{originalAmount:d.originalAmount,originalCurrency:d.originalCurrency,exchangeRate:d.exchangeRate,exchangeDate:d.exchangeDate}:{}),...(real?{netAmount:d.netAmount}:fee?{estimatedNetAmount:Math.max(0,d.amount-Math.round(d.amount*fee.percent/100)-fee.fixed_cents)}:{estimatedNetAmount:d.amount,feeUnknown:true}),missingFee:status==='PAID'&&flags.paidInPeriod&&additionalCosts===null,payment_status:status,created_at:Date.parse(d.createdAt),paid_at:d.paidAt?Date.parse(d.paidAt):null,refunded_at:d.refundedAt?Date.parse(d.refundedAt):null,customer:{name:'',email:''},items:d.items,attribution:{last:d.tracking},bumps:[],stage:0,deliveryStatus:'unavailable',...flags};};
 const orders=[];for(const row of paid.results){const raw=JSON.parse(row.body);if(!inScope(raw.source))continue;const d=toBRL(raw);if(!d)continue;const pixInPeriod=row.pix_at!=null?inPeriod(row.pix_at):d.confirmationSource!=='admin'&&inPeriod(Date.parse(d.createdAt));orders.push(order(d,STATUS[d.status]||'PAID',{pixInPeriod,paidInPeriod:true}));}
 for(const row of pix.results){if(row.sale){const raw=JSON.parse(row.sale);if(!inScope(raw.source))continue;const d=toBRL(raw);if(!d)continue;orders.push(order(d,STATUS[d.status]||'PAID',{pixInPeriod:true,paidInPeriod:false,listed:false}));continue;}const raw=JSON.parse(row.body);if(!inScope(raw.source))continue;const d=toBRL({...raw,status:row.status});if(!d)continue;orders.push(order(d,STATUS[row.status]||'WAITING_PAYMENT',{pixInPeriod:true}));}
 let allTimeRevenue=0,allTimePaid=0;for(const r of allTime){if(!inScope(r.source))continue;const q=r.currency==='BRL'?{rate:1}:rates[r.currency];if(!Number.isFinite(q?.rate))continue;allTimeRevenue+=Math.round((Number(r.total_revenue)||0)*q.rate);allTimePaid+=Number(r.total_paid)||0;}
 return {orders,fees:[],allTimeRevenue,allTimePaid,conversion:{rates:Object.fromEntries(Object.entries(rates).filter(([,q])=>q).map(([c,q])=>[c,{rate:q.rate,date:q.date||null,source:q.source||null}])),unconverted}};
}
