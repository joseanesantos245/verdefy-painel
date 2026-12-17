import {directStatus,backgroundStatus,backgroundBulkStatus,localStatus,actionMessage,clearActionMessage} from './modules/ad-action.js';
async function api(path,body){const r=await fetch('/api'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.message||'Consulta indisponivel.');return d;}
const sendStatus=(row,level,want)=>directStatus({accountId:row.account_id,campaignId:level?row.campaign_id:row.id,targetId:row.id,...(level?{level}:{}),desiredStatus:want,api});
const clearError=()=>{const old=document.getElementById('ad-action-message');if(old)old.classList.remove('error');clearActionMessage();};
// Chave de status instantânea: muda na tela no clique e confirma com a Meta em segundo plano.
// level: undefined para campanha, 'adset' ou 'ad'. Só em caso de erro aparece aviso e a tabela é conferida de novo.
export function toggleEntityStatus(row,level,{paint,resync}={}){
 if(!['ACTIVE','PAUSED'].includes(row.status)){actionMessage('Status indisponivel.',true);return;}
 const desired=row.status==='ACTIVE'?'PAUSED':'ACTIVE';
 localStatus(row,desired);paint?.(row);clearError();
 backgroundStatus(row.account_id+':'+row.id,desired,want=>sendStatus(row,level,want),{
  onError:e=>{actionMessage('Não foi possível alterar o status de '+row.name+': '+e.message+' A chave voltou ao estado atual da Meta.',true);resync?.();}
 });
}
// Ativar/pausar selecionadas: todas as chaves mudam na hora, sem janela; consulta, permissão e gravação
// rodam em segundo plano (3 por vez). Só em caso de erro aparece um aviso único e a tabela é conferida de novo.
export function setEntitiesStatus(rows,level,desired,{paint,resync}={}){
 if(!['ACTIVE','PAUSED'].includes(desired))return;
 const list=rows.filter(r=>['ACTIVE','PAUSED'].includes(r.status)||r.status==null);
 for(const row of list){localStatus(row,desired);paint?.(row);}clearError();
 backgroundBulkStatus(list.map(row=>({key:row.account_id+':'+row.id,row})),desired,(item,want)=>sendStatus(item.row,level,want),{onSettled:({failed})=>{
  if(!failed.length)return;
  const names=failed.slice(0,3).map(f=>f.item.row.name).join(', ')+(failed.length>3?' e mais '+(failed.length-3):'');
  actionMessage('Não foi possível '+(desired==='PAUSED'?'pausar':'ativar')+' '+failed.length+(failed.length===1?' campanha':' campanhas')+' ('+names+'): '+failed[0].error.message+' As chaves voltaram ao estado atual da Meta.',true);resync?.();
 }});
}
