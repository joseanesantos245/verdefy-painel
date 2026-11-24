// Despesas da operação (ferramentas, equipe, contador, avulsas). Guardadas no D1 do próprio painel.
// Mensal: rateada por dia (valor ÷ dias do mês) em cada dia do período, no fuso da loja (UTC-3).
// Avulsa: entra inteira no dia informado.
const DAY=86400000,OFFSET=3*3600000;
const TABLE='CREATE TABLE IF NOT EXISTS operation_expenses(id TEXT PRIMARY KEY,body TEXT NOT NULL)';
const isDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&Number.isFinite(Date.parse(v+'T00:00:00Z'));
export const expenseCategories=['Ferramentas','Equipe','Contabilidade','Marketing','Logística','Impostos','Outros'];

export function validateExpense(d){
 const e={id:d.id||crypto.randomUUID(),name:String(d.name||'').trim(),type:d.type,amount:Math.round(Number(d.amount)*100),date:d.date,until:d.until||'',category:expenseCategories.includes(d.category)?d.category:'Outros'};
 if(!/^[\w-]{1,60}$/.test(e.id)||!e.name||e.name.length>80||!['monthly','once'].includes(e.type)||!Number.isSafeInteger(e.amount)||e.amount<=0||e.amount>100000000||!isDate(e.date)||e.until&&(!isDate(e.until)||e.until<e.date||e.type!=='monthly'))
  throw Error('Preencha nome, tipo, valor maior que zero e datas válidas.');
 return e;
}

export async function readExpenses(db){
 try{return (await db.prepare('SELECT body FROM operation_expenses').all()).results.map(r=>JSON.parse(r.body)).sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name));}
 catch(e){if(/no such table/i.test(String(e)))return [];throw e;}
}

const localDay=at=>new Date(at-OFFSET).toISOString().slice(0,10);
const daysInMonth=day=>new Date(Date.UTC(Number(day.slice(0,4)),Number(day.slice(5,7)),0)).getUTCDate();

// Valor (centavos) das despesas que caem no período [start,end).
export function expensesInPeriod(list,period){
 if(!list.length||!Number.isFinite(period?.start)||!Number.isFinite(period?.end)||period.end<=period.start)return {total:0,items:[]};
 const first=localDay(period.start),last=localDay(period.end-1),items=[];let total=0;
 for(const e of list){
  let raw=0;
  if(e.type==='once'){if(e.date>=first&&e.date<=last)raw=e.amount;}
  else{
   const from=e.date>first?e.date:first,to=e.until&&e.until<last?e.until:last;
   for(let t=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z');t<=end;t+=DAY){const day=new Date(t).toISOString().slice(0,10);raw+=e.amount/daysInMonth(day);}
  }
  const cents=Math.round(raw);if(cents>0){items.push({id:e.id,name:e.name,category:e.category,type:e.type,amount:cents});total+=cents;}
 }
 return {total,items};
}

// Lucro real = lucro do painel − despesas da operação. Só quando o lucro existe e o recorte é a operação inteira.
export function withExpenses(stats,list,period,filters){
 const operation=['business','account','campaign','project','products'].every(k=>(filters?.[k]??'all')==='all');
 const {total,items}=expensesInPeriod(list,period);
 return {...stats,expenses:operation?total:null,expenseItems:operation?items:[],realProfit:operation&&Number.isFinite(stats.profit)?stats.profit-total:null,expensesScope:operation?'operation':'filtered'};
}

export async function expensesApi(request,db){
 if(request.method==='GET'){
  const list=await readExpenses(db);const now=Date.now(),start=Date.parse(localDay(now).slice(0,8)+'01T03:00:00Z');
  return Response.json({expenses:list,categories:expenseCategories,month:expensesInPeriod(list,{start,end:now+1})},{headers:{'Cache-Control':'no-store'}});
 }
 if(request.method!=='POST')return new Response(null,{status:405});
 const raw=await request.text();if(raw.length>4000)return Response.json({message:'Solicitação grande demais.'},{status:413});
 let d;try{d=JSON.parse(raw);}catch{return Response.json({message:'JSON inválido.'},{status:400});}
 await db.prepare(TABLE).run();
 if(d.action==='delete'){if(!/^[\w-]{1,60}$/.test(d.id||''))return Response.json({message:'Despesa inválida.'},{status:400});await db.prepare('DELETE FROM operation_expenses WHERE id=?').bind(d.id).run();return Response.json({ok:true});}
 let e;try{e=validateExpense(d.expense||{});}catch(err){return Response.json({message:err.message},{status:400});}
 if(!d.expense?.id&&(await readExpenses(db)).length>=500)return Response.json({message:'Limite de 500 despesas atingido.'},{status:400});
 await db.prepare('INSERT INTO operation_expenses(id,body) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').bind(e.id,JSON.stringify(e)).run();
 return Response.json({ok:true,expense:e});
}
