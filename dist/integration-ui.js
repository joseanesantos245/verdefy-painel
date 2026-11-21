import {saveNavigation} from './modules/navigation-state.js';
import {loadTests} from './integration-tests-ui.js';
const $=id=>document.getElementById(id);let currentCatalog=null,integrationData=null;
const receiver='https://verdefy.loja-oficial.workers.dev';
const feedback=text=>$('integration-feedback').textContent=text;
async function api(body){const r=await fetch('/api/integrations',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.message||'Nao foi possivel consultar integracoes.');return d;}
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function tab(name){name=saveNavigation({integrationTab:name}).integrationTab;if(name==='tests')loadTests();for(const p of document.querySelectorAll('[data-integration-panel]'))p.hidden=p.dataset.integrationPanel!==name;for(const b of document.querySelectorAll('[data-integration-tab]'))b.classList.toggle('selected',b.dataset.integrationTab===name);if(['webhooks','pixels','utms'].includes(name))loadIntegrationData();}
document.addEventListener('verdefy:integration-tab',e=>tab(e.detail));
for(const b of document.querySelectorAll('[data-integration-tab]'))b.onclick=()=>tab(b.dataset.integrationTab);
async function setAccounts(ids,enabled){try{await api({action:'account',ids,enabled});for(const a of currentCatalog.accounts)if(ids.includes(a.id))a.enabled=enabled;renderIntegrationAccounts(currentCatalog);feedback('Preferencias salvas. Atualizando contas e campanhas.');document.dispatchEvent(new CustomEvent('verdefy:accounts-updated'));}catch(e){feedback(e.message);renderIntegrationAccounts(currentCatalog);}}
export function renderIntegrationAccounts(catalog){currentCatalog=catalog;if(integrationData)loadIntegrationData();const status=$('integration-status');status.replaceChildren(node('p',catalog.connection?.profile?.name||(catalog.connection?.connected?'Perfil Facebook conectado':'Conexao Facebook'), 'integration-profile'));status.append(node('small',catalog.businesses.length+' BMs / '+catalog.accounts.length+' contas autorizadas'+(catalog.connection?.expiresAt?' / Validade: '+new Date(catalog.connection.expiresAt).toLocaleDateString('pt-BR'):'')));
 const container=$('integration-accounts');container.replaceChildren();if(!catalog.accounts.length){container.append(node('p','Nenhuma conta disponivel. Conecte seu perfil do Facebook.'));return;}
 const allRow=node('label',undefined,'integration-account');allRow.append(node('strong','Ativar todas'));const all=document.createElement('input');all.type='checkbox';all.checked=catalog.accounts.every(a=>a.enabled!==false);all.onchange=()=>setAccounts(catalog.accounts.map(a=>a.id),all.checked);allRow.append(all);container.append(allRow);
 for(const a of catalog.accounts){const row=node('label',undefined,'integration-account');const info=node('span');info.append(node('strong',a.name),node('small','ID '+a.id+' / '+a.currency+' / '+(a.account_status===1?'Ativa na Meta':a.account_status?'Status Meta: '+a.account_status:'Status nao informado')+(a.business?.name?' / '+a.business.name:'')));const input=document.createElement('input');input.type='checkbox';input.checked=a.enabled!==false;input.setAttribute('aria-label','Consultar '+a.name);input.onchange=()=>setAccounts([a.id],input.checked);row.append(info,input);container.append(row);}
}
async function loadIntegrationData(){try{integrationData=await api();const d=integrationData;renderUtmScripts(d.pixels);$('sales-receipt-state').textContent=d.receipt.count+' vendas recebidas'+((d.salesStates||[]).some(s=>s.state!=='paid')?' ('+d.salesStates.map(s=>({paid:'pagas',refunded:'estornadas'}[s.state]||s.state)+': '+s.count).join(', ')+')':'')+'. '+(d.receipt.last_paid?'Pagamento mais recente: '+new Date(d.receipt.last_paid).toLocaleString('pt-BR')+'. ': 'Aguardando recebimento real. ')+'Pix gerados registrados: '+(d.pixOrders||[]).reduce((n,s)=>n+s.count,0)+'.';
 renderCredentialSources(d);
 const list=$('credential-list');list.replaceChildren();if(!d.credentials.length)list.append(node('p','Nenhuma credencial gerada por aqui.'));for(const c of d.credentials){const row=node('div',undefined,'integration-profile');row.append(node('strong',c.name),node('small',c.revoked_at?'Revogada':'Ativa'));if(!c.revoked_at){const revoke=node('button','Revogar');revoke.type='button';revoke.className='secondary';revoke.onclick=async()=>{if(!confirm('Revogar esta credencial? A loja que usa este token deixara de enviar vendas.'))return;try{await api({action:'revoke',id:c.id});await loadIntegrationData();feedback('Credencial revogada.');}catch(e){feedback(e.message);}};row.append(revoke);}list.append(row);}
 const pixels=$('pixel-list');pixels.replaceChildren();for(const pixel of d.pixels){const row=node('div',undefined,'integration-profile');row.append(node('strong',pixel.name),node('small','ID: '+pixel.id),node('small',pixel.origin),node('small',(pixel.visits||0)+' visitas recebidas'+(pixel.last_visit?' / Ultima visita: '+new Date(pixel.last_visit).toLocaleString('pt-BR'):'')));const snippet='<script defer src="'+receiver+'/tracker.js?pixel='+pixel.id+'"></script>';const code=document.createElement('textarea');code.readOnly=true;code.rows=3;code.value=snippet;code.setAttribute('aria-label','Script de '+pixel.name);const copy=node('button','Copiar script');copy.type='button';copy.onclick=()=>copyText(snippet);row.append(code,copy,destinationControls(pixel,d));pixels.append(row);}if(!d.pixels.length)pixels.append(node('p','Nenhum rastreador criado.'));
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
$('pixel-form').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const f=new FormData(e.target);await api({action:'pixel',name:f.get('name'),origin:f.get('origin')});await loadIntegrationData();e.target.reset();feedback('Rastreador criado. Copie o script para o dominio informado.');}catch(err){feedback(err.message);}finally{b.disabled=false;}};
$('sales-contract').textContent=JSON.stringify({orderId:'ID_REAL_ESTAVEL',status:'pending | paid | refunded | expired',confirmedByProvider:true,currency:'BRL',amount:'CENTAVOS_INTEIROS',netAmount:null,createdAt:'DATA_ISO_DO_PIX_GERADO',paidAt:'DATA_ISO_CONFIRMADA (paid/refunded)',refundedAt:'DATA_ISO_DO_ESTORNO_OU_null',eventId:'ID_ESTAVEL_DO_PURCHASE (opcional)',gateway:'ID_DO_GATEWAY',items:[],tracking:{utm_id:'ID_REAL_DA_CAMPANHA',utm_term:'ID_DO_CONJUNTO',utm_content:'ID_DO_ANUNCIO',verdefy_pixel:'ID_DO_RASTREADOR_SE_INSTALADO',_browser:{fbp:'',fbc:'',ip:'',user_agent:'',source_url:''}}},null,2);

function destinationControls(pixel,data){const wrap=node('div',undefined,'integration-profile');const current=data.destinations?.find(d=>d.tracker_id===pixel.id);wrap.append(node('strong','Destino Meta centralizado'),node('small',current?'Pixel Meta '+current.pixel_id+(current.enabled?' · Envio central ativo':' · Em pausa (Utmify preservada)'):'Selecione uma conta e o Pixel autorizado. O envio permanece em pausa durante a migração.'));
 const account=document.createElement('select'),dest=document.createElement('select'),save=node('button','Salvar destino em pausa');save.type='button';save.disabled=true;account.setAttribute('aria-label','Conta do destino '+pixel.name);dest.setAttribute('aria-label','Pixel Meta de '+pixel.name);account.append(new Option('Escolha a conta',''));for(const a of currentCatalog?.accounts||[])account.append(new Option(a.name,a.id));dest.append(new Option('Escolha primeiro a conta',''));account.onchange=async()=>{save.disabled=true;dest.replaceChildren(new Option('Carregando Pixels…',''));try{const r=await fetch('/api/meta/pixels?account='+encodeURIComponent(account.value),{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.message||'Não foi possível consultar Pixels.');dest.replaceChildren(new Option('Escolha o Pixel',''));for(const p of d.data)dest.append(new Option(p.name+' · '+p.id,p.id));if(!d.data.length)feedback('Nenhum Pixel autorizado para esta conta. Confira o acesso ao ativo na Meta.');}catch(e){dest.replaceChildren(new Option('Consulta indisponível',''));feedback(e.message);}};dest.onchange=()=>save.disabled=!dest.value;save.onclick=async()=>{save.disabled=true;try{await api({action:'destination',tracker:pixel.id,account:account.value,pixel:dest.value});await loadIntegrationData();feedback('Destino central salvo em pausa. Nenhum evento enviado à Meta.');}catch(e){feedback(e.message);save.disabled=false;}};wrap.append(account,dest,save);if(current&&!current.enabled){const activate=node('button','Ativar envio central…');activate.type='button';activate.onclick=async()=>{if(!confirm('Ativar apenas eventos novos? Confirme somente se o envio Purchase da Utmify ou de outro emissor ja estiver desativado para esta oferta. Eventos historicos nao serao reenviados.'))return;activate.disabled=true;try{await api({action:'activate-destination',tracker:pixel.id,confirmOtherSenderStopped:true});await loadIntegrationData();feedback('Ativo para eventos novos. A aceitacao pela Meta sera registrada na fila.');}catch(e){feedback(e.message);activate.disabled=false;}};wrap.append(activate);}if(current?.enabled){const pause=node('button','Pausar envio central');pause.type='button';pause.className='secondary';pause.onclick=async()=>{if(!confirm('Pausar o envio central? Eventos ainda nao enviados serao cancelados e nada sera reenviado. Reative o outro emissor antes, se necessario.'))return;pause.disabled=true;try{const r=await api({action:'deactivate-destination',tracker:pixel.id});await loadIntegrationData();feedback(r.message);}catch(e){feedback(e.message);pause.disabled=false;}};wrap.append(pause);}if(data.capiHealth){let health;try{health=JSON.parse(data.capiHealth.status);}catch{}wrap.append(node('small',health?.connected?'Conexão central Facebook: disponível':'Conexão central Facebook: precisa de atenção'));}wrap.append(node('small','Fila Meta: '+((data.capiStates||[]).map(s=>s.state+': '+s.count).join(' · ')||'vazia')));const issues=(data.capiStates||[]).filter(s=>['failed','uncertain'].includes(s.state)&&s.count);if(issues.length)wrap.append(node('p','Atenção: há eventos recusados ou sem confirmação. Eles precisam de revisão antes de considerar o envio validado.','error'));if(data.queueOldest?.at&&Date.now()-data.queueOldest.at>600000)wrap.append(node('p','Atenção: existem eventos aguardando envio há mais de 10 minutos.','error'));if((data.capiAttempts||[]).length)wrap.append(node('small','Respostas Meta: '+data.capiAttempts.map(a=>a.event_name+' '+({accepted:'aceito',failed:'recusado',uncertain:'sem confirmação',retrying:'nova tentativa agendada'}[a.state]||a.state)+(a.code?' (código '+a.code+')':'')+': '+a.count).join(' · ')));return wrap;}

function renderUtmScripts(pixels){const select=$('utm-tracker'),previous=select.value;select.replaceChildren(new Option('Selecione a oferta',''));for(const p of pixels)select.append(new Option(p.name+' — '+p.origin,p.id));if(pixels.some(p=>p.id===previous))select.value=previous;else if(pixels.length===1)select.value=pixels[0].id;const update=()=>{const p=pixels.find(p=>p.id===select.value);$('utm-tracker-script').value=p?'<script defer src="'+receiver+'/tracker.js?pixel='+p.id+'"></script>':'';$('copy-utm-tracker').disabled=!p;};select.onchange=update;update();}
$('copy-utm-tracker').onclick=()=>copyText($('utm-tracker-script').value);
