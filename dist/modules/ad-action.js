
const pending=new Set();
export async function withAdAction(key,run){if(pending.has(key))return {busy:true};pending.add(key);try{return await run();}finally{pending.delete(key);}}
export async function directStatus({accountId,campaignId,targetId=campaignId,level,desiredStatus,api}){if(!['ACTIVE','PAUSED'].includes(desiredStatus))throw Error('Atualize a tabela antes de alterar o status.');return withAdAction(accountId+':'+targetId,async()=>{const query=new URLSearchParams({account:accountId,campaign:campaignId,...(level?{target:targetId,level}:{})});const d=await api('/campaign-detail?'+query),t=level?d.target:d.campaign;if(!d.canManage)throw Error('Renove a conexao Meta com permissao de edicao.');if(!t||!['ACTIVE','PAUSED'].includes(t.status))throw Error('Objeto indisponivel para edicao.');if(t.status===desiredStatus)return {unchanged:true,value:desiredStatus};await api('/campaign-update',{accountId,campaignId,targetId,field:'status',expected:t.status,value:desiredStatus,...(level?{level}:{}),confirmed:true,operationId:crypto.randomUUID()});return {value:desiredStatus,parentPaused:['CAMPAIGN_PAUSED','ADSET_PAUSED'].includes(t.effective_status)};});}
export function actionMessage(text,error=false){const explorer=document.getElementById('explorer');let e=document.getElementById('message');if(explorer&&!explorer.hidden){e=document.getElementById('ad-action-message');if(!e){e=document.createElement('p');e.id='ad-action-message';e.className='message';e.setAttribute('role','status');e.setAttribute('aria-live','polite');explorer.querySelector('nav').after(e);}}if(e){e.hidden=false;e.textContent=text;e.classList.toggle('error',error);}}
// Clique otimista: a chave já mostra o novo estado e o envio à Meta roda em segundo plano.
// Cliques repetidos enquanto um envio está em andamento valem pelo último estado escolhido (enviado em sequência, nunca em paralelo).
const wanted=new Map(),sending=new Set();
export function backgroundStatus(key,desiredStatus,send,{onDone,onError}={}){
 if(!['ACTIVE','PAUSED'].includes(desiredStatus))throw Error('Status indisponivel.');
 wanted.set(key,desiredStatus);if(sending.has(key))return false;sending.add(key);
 (async()=>{let sent=null,result=null;try{while(wanted.get(key)!==sent){const next=wanted.get(key);result=await send(next);if(result?.busy)throw Error('Ja existe uma alteracao em andamento.');sent=next;}wanted.delete(key);sending.delete(key);onDone?.(result);}catch(e){wanted.delete(key);sending.delete(key);onError?.(e);}})();
 return true;
}
// Estado ainda em envio para esta chave (para recargas não desfazerem o clique na tela).
export const pendingStatus=key=>wanted.get(key);
export function localStatus(row,status){const parentPaused=['CAMPAIGN_PAUSED','ADSET_PAUSED'].includes(row.effective_status);row.status=status;row.effective_status=status==='PAUSED'?'PAUSED':parentPaused?row.effective_status:'ACTIVE';return row;}
export function clearActionMessage(){const e=document.getElementById('ad-action-message');if(e&&!e.classList.contains('error'))e.hidden=true;}
// Lote instantâneo (ativar/pausar selecionadas): cada item usa a mesma fila de backgroundStatus,
// com no máximo `concurrency` envios à Meta ao mesmo tempo. onSettled recebe as falhas uma única vez, no fim.
export function limitConcurrency(n){let active=0;const queue=[];const next=()=>{if(active>=n||!queue.length)return;active++;const {run,resolve,reject}=queue.shift();Promise.resolve().then(run).then(resolve,reject).finally(()=>{active--;next();});};return run=>new Promise((resolve,reject)=>{queue.push({run,resolve,reject});next();});}
export function backgroundBulkStatus(items,desiredStatus,send,{concurrency=3,onSettled}={}){
 if(!['ACTIVE','PAUSED'].includes(desiredStatus))throw Error('Status indisponivel.');
 const limited=limitConcurrency(concurrency),failed=[];let left=items.length;
 const settle=()=>{if(--left===0)onSettled?.({failed});};
 if(!left){onSettled?.({failed});return;}
 for(const item of items){const started=backgroundStatus(item.key,desiredStatus,want=>limited(()=>send(item,want)),{onDone:settle,onError:error=>{failed.push({item,error});settle();}});if(!started)settle();}
}
