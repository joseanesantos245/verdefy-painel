import {directStatus,backgroundStatus,localStatus,actionMessage,clearActionMessage} from './modules/ad-action.js';
async function api(path,body){const r=await fetch('/api'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.message||'Consulta indisponivel.');return d;}
// Chave de status instantânea: muda na tela no clique e confirma com a Meta em segundo plano.
// level: undefined para campanha, 'adset' ou 'ad'. Só em caso de erro aparece aviso e a tabela é conferida de novo.
export function toggleEntityStatus(row,level,{paint,resync}={}){
 if(!['ACTIVE','PAUSED'].includes(row.status)){actionMessage('Status indisponivel.',true);return;}
 const desired=row.status==='ACTIVE'?'PAUSED':'ACTIVE';
 localStatus(row,desired);paint?.(row);const old=document.getElementById('ad-action-message');if(old)old.classList.remove('error');clearActionMessage();
 backgroundStatus(row.account_id+':'+row.id,desired,want=>directStatus({accountId:row.account_id,campaignId:level?row.campaign_id:row.id,targetId:row.id,...(level?{level}:{}),desiredStatus:want,api}),{
  onError:e=>{actionMessage('Não foi possível alterar o status de '+row.name+': '+e.message+' A chave voltou ao estado atual da Meta.',true);resync?.();}
 });
}
