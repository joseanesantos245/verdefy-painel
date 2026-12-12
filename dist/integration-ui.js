import {saveNavigation} from './modules/navigation-state.js';
import {renderPixelCards,initPixelForm} from './pixel-ui.js?v=quick3';
import {loadTests} from './integration-tests-ui.js';
const $=id=>document.getElementById(id);let currentCatalog=null,integrationData=null;
const receiver='https://verdefy.loja-oficial.workers.dev';
const feedback=text=>$('integration-feedback').textContent=text;
const pixelCtx={api,feedback,copyText:t=>copyText(t),reload:()=>loadIntegrationData(),accounts:()=>currentCatalog?.accounts||[],receiver};
async function api(body){const r=await fetch('/api/integrations',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json().catch(()=>({message:r.status===401?'Sua sessão expirou. Entre de novo no painel.':'O servidor não respondeu direito (código '+r.status+'). Recarregue a página e tente de novo.'}));if(!r.ok)throw Error(d.message||'Nao foi possivel consultar integracoes.');return d;}
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function tab(name){name=saveNavigation({integrationTab:name}).integrationTab;if(name==='tests')loadTests();for(const p of document.querySelectorAll('[data-integration-panel]'))p.hidden=p.dataset.integrationPanel!==name;for(const b of document.querySelectorAll('[data-integration-tab]'))b.classList.toggle('selected',b.dataset.integrationTab===name);if(['webhooks','pixels','utms'].includes(name))loadIntegrationData();}
document.addEventListener('verdefy:integration-tab',e=>tab(e.detail));
for(const b of document.querySelectorAll('[data-integration-tab]'))b.onclick=()=>tab(b.dataset.integrationTab);
async function setAccounts(ids,enabled){try{await api({action:'account',ids,enabled});for(const a of currentCatalog.accounts)if(ids.includes(a.id))a.enabled=enabled;renderIntegrationAccounts(currentCatalog);feedback('Preferencias salvas. Atualizando contas e campanhas.');document.dispatchEvent(new CustomEvent('verdefy:accounts-updated'));}catch(e){feedback(e.message);renderIntegrationAccounts(currentCatalog);}}
export function renderIntegrationAccounts(catalog){const firstCatalog=!currentCatalog?.accounts?.length;currentCatalog=catalog;if(firstCatalog&&catalog.accounts?.length)$('pixel-form')?.dispatchEvent(new Event('verdefy:accounts'));if(integrationData)loadIntegrationData();const status=$('integration-status');status.replaceChildren(node('p',catalog.connection?.profile?.name||(catalog.connection?.connected?'Perfil Facebook conectado':'Conexao Facebook'), 'integration-profile'));status.append(node('small',catalog.businesses.length+' BMs / '+catalog.accounts.length+' contas autorizadas'+(catalog.connection?.expiresAt?' / Validade: '+new Date(catalog.connection.expiresAt).toLocaleDateString('pt-BR'):'')));
 const container=$('integration-accounts');container.replaceChildren();if(!catalog.accounts.length){container.append(node('p','Nenhuma conta disponivel. Conecte seu perfil do Facebook.'));return;}
 const allRow=node('label',undefined,'integration-account');allRow.append(node('strong','Ativar todas'));const all=document.createElement('input');all.type='checkbox';all.checked=catalog.accounts.every(a=>a.enabled!==false);all.onchange=()=>setAccounts(catalog.accounts.map(a=>a.id),all.checked);allRow.append(all);container.append(allRow);
 for(const a of catalog.accounts){const row=node('label',undefined,'integration-account');const info=node('span');info.append(node('strong',a.name),node('small','ID '+a.id+' / '+a.currency+' / '+(a.account_status===1?'Ativa na Meta':a.account_status?'Status Meta: '+a.account_status:'Status nao informado')+(a.business?.name?' / '+a.business.name:'')));const input=document.createElement('input');input.type='checkbox';input.checked=a.enabled!==false;input.setAttribute('aria-label','Consultar '+a.name);input.onchange=()=>setAccounts([a.id],input.checked);row.append(info,input);container.append(row);}
}
async function loadIntegrationData(){try{integrationData=await api();const d=integrationData;$('sales-receipt-state').textContent=d.receipt.count+' vendas recebidas'+((d.salesStates||[]).some(s=>s.state!=='paid')?' ('+d.salesStates.map(s=>({paid:'pagas',refunded:'estornadas'}[s.state]||s.state)+': '+s.count).join(', ')+')':'')+'. '+(d.receipt.last_paid?'Pagamento mais recente: '+new Date(d.receipt.last_paid).toLocaleString('pt-BR')+'. ': 'Aguardando recebimento real. ')+'Pix gerados registrados: '+(d.pixOrders||[]).reduce((n,s)=>n+s.count,0)+'.';
 renderCredentialSources(d);
 renderCredentials(d.credentials);
 renderPixelCards($('pixel-list'),d,pixelCtx);
 }catch(e){feedback(e.message);}}
async function copyText(text){try{await navigator.clipboard.writeText(text);feedback('Copiado.');}catch{feedback('Selecione o texto e copie manualmente.');}}
$('copy-facebook-utms').onclick=()=>copyText($('facebook-utm-code').value);
function renderCredentialSources(data){
 const select=$('credential-source-select'),previous=select.value;
 const names=new Map(data.credentials.map(c=>[c.source,c.name]));
 for(const saleSource of data.sources||[])if(!names.has(saleSource.source))names.set(saleSource.source,saleSource.source);
 select.replaceChildren(new Option('Criar nova credencial',''));
 for(const [source,name] of names)select.append(new Option(name,source));
 select.value=names.has(previous)?previous:'';
 $('credential-options').hidden=!names.size;
}
$('credential-form').onsubmit=async event=>{
 event.preventDefault();
 const form=event.currentTarget,button=form.querySelector('button');
 const fields=new FormData(form);
 const source=$('credential-options').open?fields.get('source'):'';
 button.disabled=true;
 try{
  const credential=await api({action:'credential',name:fields.get('name'),...(source?{source}:{})});
  $('credential-token').value=credential.token;
  form.reset();
  $('credential-options').open=false;
  form.hidden=true;
  $('new-credential').hidden=false;
  $('copy-credential').focus();
  feedback('Credencial criada.');
  await loadIntegrationData();
 }catch(error){
  feedback(error.message);
 }finally{
  button.disabled=false;
 }
};
$('copy-credential').onclick=()=>copyText($('credential-token').value);
function showCredential(visible){
 $('credential-token').type=visible?'text':'password';
 $('show-credential').textContent=visible?'Ocultar token':'Mostrar token';
 $('show-credential').setAttribute('aria-pressed',String(visible));
}
$('show-credential').onclick=()=>showCredential($('credential-token').type==='password');
$('hide-credential').onclick=()=>{
 $('credential-token').value='';
 showCredential(false);
 $('new-credential').hidden=true;
 $('credential-form').hidden=false;
 $('credential-form').elements.name.focus();
};
initPixelForm($('pixel-form'),pixelCtx);
$('sales-contract').textContent=JSON.stringify({orderId:'ID_REAL_ESTAVEL',status:'pending | paid | refunded | expired',confirmedByProvider:true,currency:'BRL',amount:'CENTAVOS_INTEIROS',netAmount:null,createdAt:'DATA_ISO_DO_PIX_GERADO',paidAt:'DATA_ISO_CONFIRMADA (paid/refunded)',refundedAt:'DATA_ISO_DO_ESTORNO_OU_null',eventId:'ID_ESTAVEL_DO_PURCHASE (opcional)',gateway:'ID_DO_GATEWAY',items:[],tracking:{utm_id:'ID_REAL_DA_CAMPANHA',utm_term:'ID_DO_CONJUNTO',utm_content:'ID_DO_ANUNCIO',verdefy_pixel:'ID_DO_RASTREADOR_SE_INSTALADO',_browser:{fbp:'',fbc:'',ip:'',user_agent:'',source_url:''}}},null,2);



// Tokens: Revogar (vermelho, com confirmação), Desfazer por alguns segundos e × para tirar revogados da lista.
const undoUntil=new Map();let credentialTimer=null,credentialItems=[];
const when=t=>new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
function credentialButton(text,cls,onclick,label){const b=node('button',text,cls);b.type='button';b.onclick=onclick;if(label){b.setAttribute('aria-label',label);b.title=label;}return b;}
function askInline(row,question,confirmText,action){
 const box=node('div',undefined,'credential-confirm');box.append(node('span',question));
 const actions=node('div',undefined,'credential-actions');
 actions.append(credentialButton('Cancelar','secondary',()=>renderCredentials(credentialItems)),credentialButton(confirmText,'credential-danger',async e=>{e.currentTarget.disabled=true;await action();}));
 box.append(actions);row.replaceChildren(box);row.classList.add('is-asking');
}
function renderCredentials(items){
 credentialItems=items;clearInterval(credentialTimer);credentialTimer=null;
 const list=$('credential-list');list.replaceChildren();
 if(!items.length){list.append(node('p','Nenhuma credencial gerada por aqui.'));return;}
 for(const c of items){
  const row=node('div',undefined,'integration-profile credential-row'+(c.revoked_at?' is-revoked':''));
  const info=node('div',undefined,'credential-info');info.append(node('strong',c.name));
  const status=node('small',c.revoked_at?'Revogado em '+when(c.revoked_at):'Ativo'+(c.created_at?' · criado em '+when(c.created_at):''),'credential-status '+(c.revoked_at?'is-off':'is-on'));info.append(status);row.append(info);
  const actions=node('div',undefined,'credential-actions');
  if(!c.revoked_at){
   actions.append(credentialButton('Revogar','credential-danger',()=>askInline(row,'Revogar o token “'+c.name+'”? A loja que usa este token para de enviar vendas na hora.','Revogar',async()=>{try{const r=await api({action:'revoke',id:c.id});undoUntil.set(c.id,r.undoUntil||Date.now()+15000);await loadIntegrationData();feedback('Token revogado. Clicou sem querer? Use Desfazer.');}catch(e){feedback(e.message);renderCredentials(credentialItems);}})));
  }else if((undoUntil.get(c.id)||0)>Date.now()){
   const undo=credentialButton('','credential-undo',async()=>{undo.disabled=true;try{await api({action:'restore-credential',id:c.id});undoUntil.delete(c.id);await loadIntegrationData();feedback('Pronto: o token voltou a funcionar, sem precisar mudar nada na loja.');}catch(e){undoUntil.delete(c.id);feedback(e.message);renderCredentials(credentialItems);}});
   const tick=()=>{const left=Math.ceil(((undoUntil.get(c.id)||0)-Date.now())/1000);if(left<=0){undoUntil.delete(c.id);renderCredentials(credentialItems);return false;}undo.textContent='↶ Desfazer ('+left+'s)';return true;};
   tick();actions.append(undo);if(!credentialTimer)credentialTimer=setInterval(()=>{for(const b of document.querySelectorAll('.credential-undo'))b.dispatchEvent(new Event('tick'));},500);undo.addEventListener('tick',tick);
  }else{
   actions.append(credentialButton('×','credential-remove',()=>askInline(row,'Excluir o token “'+c.name+'” da lista? Ele já não funciona; isso só limpa a lista.','Excluir',async()=>{try{await api({action:'delete-credential',id:c.id});await loadIntegrationData();feedback('Token excluído da lista.');}catch(e){feedback(e.message);renderCredentials(credentialItems);}}),'Excluir da lista'));
  }
  row.append(actions);list.append(row);
 }
}
