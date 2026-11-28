export function buildBulkPlan(details,mode,amount){
 if(!['budget','activate','pause'].includes(mode))throw Error('Ação inválida.');
 const entries=[],skipped=[];
 for(const d of details){const c=d.campaign;
  let reason=!d.canManage?'Sem permissão de edição':!['ACTIVE','PAUSED'].includes(c.status)?'Estado indisponível':'';
  const field=mode==='budget'?(Number(c.daily_budget)>0?'daily_budget':Number(c.lifetime_budget)>0?'lifetime_budget':null):'status';
  if(!reason&&!field)reason='ABO: orçamento nos conjuntos';
  const currency=d.currency||'BRL',divisor=10**new Intl.NumberFormat('pt-BR',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
  const value=mode==='budget'?Math.round(Number(amount)*divisor):mode==='activate'?'ACTIVE':'PAUSED';
  if(mode==='budget'&&(!Number.isFinite(Number(amount))||Number(amount)<1||Number(amount)>1000000))throw Error('Informe orçamento entre 1 e 1.000.000 na moeda da conta.');
  if(!reason&&String(c[field])===String(value))reason='Já está no valor solicitado';
  if(reason){skipped.push({id:c.id,name:c.name,reason});continue;}
  entries.push({name:c.name,currency,accountId:c.account_id,campaignId:c.id,targetId:c.id,field,expected:c[field],value,confirmed:true,operationId:crypto.randomUUID()});
 }
 return {entries,skipped};
}
export async function executeBulkPlan(entries,send,onResult=()=>{}){
 const results=[];
 for(const entry of entries){const {name,currency,...body}=entry;try{await send(body);results.push({id:entry.campaignId,name,state:'confirmed'});}catch(e){results.push({id:entry.campaignId,name,state:'not-confirmed',message:e.message});onResult(results);break;}onResult(results);}
 return {results,notExecuted:entries.slice(results.length).map(e=>({id:e.campaignId,name:e.name}))};
}
