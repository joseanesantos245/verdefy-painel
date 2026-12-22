// Tela "Regras" (regras automáticas de anúncios).
// API: /api/ad-rules (+ /runs, /:id/toggle). Contas: /api/meta/accounts e objetos:
// /api/meta/explorer?level=campaigns|adsets|ads&account=… — as mesmas fontes do
// finance-ui.js (contas) e do explorer-ui.js (objetos da conta).
import {parseDecimalBR,formatDecimalBR} from './modules/fee-input.js';

const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// fmt: money (R$) · int · decimal · pct (já em %) · ratio (x)
const METRICS=[
 {group:'Meta',items:[
  ['spend','Gasto','money'],['impressions','Impressões','int'],['reach','Alcance','int'],
  ['frequency','Frequência','decimal'],['clicks','Cliques (todos)','int'],
  ['link_clicks','Cliques no link','int'],['ctr_link','CTR do link (%)','pct'],
  ['cpc','CPC','money'],['cpm','CPM','money'],['results','Resultados','decimal'],
  ['cost_per_result','Custo por resultado','money'],['purchases','Compras (Meta)','decimal'],
  ['cost_per_purchase','Custo por compra (Meta)','money'],
  ['conversion_value','Valor de conversão (Meta)','money'],
  ['purchase_roas','ROAS da compra (Meta)','ratio'],
  ['page_views','Visitas à página (Meta)','int'],['view_content','ViewContent (Meta)','int'],
  ['add_to_cart','AddToCart (Meta)','int'],['initiate_checkout','Iniciou checkout (Meta)','int'],
  ['add_payment_info','AddPaymentInfo (Meta)','int']]},
 {group:'Real (Verdefy)',items:[
  ['real_sales','Vendas pagas reais','int'],
  ['real_revenue_gross','Faturamento bruto real (R$)','money'],
  ['real_revenue_net','Faturamento líquido real (R$)','money'],
  ['real_profit','Lucro real (R$)','money'],
  ['real_roi','ROI real (fat. bruto real ÷ gasto)','ratio'],
  ['real_profit_roi','Lucro real ÷ gasto','ratio']]}];
const METRIC=new Map(METRICS.flatMap(g=>g.items.map(([id,label,fmt])=>[id,{id,label,fmt,group:g.group}])));
const OPS=[['>','maior que'],['<','menor que'],['>=','maior ou igual a'],['<=','menor ou igual a'],
 ['=','igual a'],['!=','diferente de'],['between','entre']];
const OP_LABEL=Object.fromEntries(OPS);
const WINDOWS={today:'hoje',yesterday:'ontem',day_before:'anteontem',last_3d:'últimos 3 dias',
 last_7d:'últimos 7 dias',last_14d:'últimos 14 dias',last_30d:'últimos 30 dias',lifetime:'todo o período'};
const LEVELS={campaign:'Campanha',adset:'Conjunto',ad:'Anúncio'};
const LEVEL_PLURAL={campaign:'campanhas',adset:'conjuntos',ad:'anúncios'};
const EXPLORER_LEVEL={campaign:'campaigns',adset:'adsets',ad:'ads'};
const ACTIONS=[
 ['pause','Pausar'],['activate','Ativar'],['notify','Só notificar (não mexer no anúncio)'],
 ['budget_daily_inc','Aumentar orçamento diário'],['budget_daily_dec','Diminuir orçamento diário'],
 ['budget_lifetime_inc','Aumentar orçamento total (lifetime)'],
 ['budget_lifetime_dec','Diminuir orçamento total (lifetime)'],
 ['budget_daily_set','Definir orçamento diário para um valor'],
 ['budget_lifetime_set','Definir orçamento total (lifetime) para um valor']];
const ACTION_LABEL=Object.fromEntries(ACTIONS);
const COOLDOWN={1:'1 hora',12:'12 horas',24:'1 dia',168:'1 semana',336:'2 semanas'};
const DAYS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];

// Conversão só para exibição aproximada ao lado do campo (o motor compara o
// número na moeda da conta, sem converter). Ajuste aqui se o dólar andar muito.
const USD_BRL_APPROX=5.67;
const MONEY_META=new Set(['spend','cpc','cpm','cost_per_result','cost_per_purchase','conversion_value']);
const accountCurrency=id=>accounts.find(a=>a.id===(id??$('rule-account')?.value))?.currency||'BRL';
const currencySymbol=c=>({BRL:'R$',USD:'US$',EUR:'€'})[c]||c;
let rules=[],canManage=true,permissionNote='',accounts=[],accountsLoaded=false;
let editing=null,nameTouched=false,objectsCache=new Map(),chosen=new Map(); // id -> nome
let runsLoaded=false;

async function api(path,method='GET',body){
 const r=await fetch('/api'+path,{method,cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 const d=await r.json().catch(()=>({}));
 if(!r.ok||d.ok===false)throw Error(d.message||d.error||'Não foi possível concluir (erro '+r.status+').');
 return d;
}
const fmtValue=(metric,v,currency='BRL')=>{
 if(v===null||v===undefined||v===''||!Number.isFinite(Number(v)))return '—';
 const n=Number(v),fmt=METRIC.get(metric)?.fmt;
 // Métrica Meta em dinheiro = moeda da conta; métrica real Verdefy = sempre R$.
 if(fmt==='money')return n.toLocaleString('pt-BR',{style:'currency',
  currency:MONEY_META.has(metric)?currency:'BRL'});
 if(fmt==='pct')return formatDecimalBR(n)+'%';
 if(fmt==='ratio')return formatDecimalBR(n)+'x';
 if(fmt==='int')return Math.round(n).toLocaleString('pt-BR');
 return formatDecimalBR(n);
};
const fmtDate=v=>{if(!v)return 'nunca';const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString('pt-BR'):'—';};
function conditionText(c,windowKey,currency='BRL'){
 const m=METRIC.get(c.metric),label=m?m.label:c.metric;
 const base=label+(windowKey?' ('+(WINDOWS[windowKey]||windowKey)+')':'');
 if(c.op==='between')return base+' entre '+fmtValue(c.metric,c.value,currency)+' e '+fmtValue(c.metric,c.value2,currency);
 return base+' '+(OP_LABEL[c.op]||c.op)+' '+fmtValue(c.metric,c.value,currency);
}
function actionText(a,currency='BRL'){
 if(!a)return '—';
 let t=ACTION_LABEL[a.type]||a.type;
 if(a.type?.includes('_inc')||a.type?.includes('_dec'))
  t+=' em '+(a.amountType==='percent'?formatDecimalBR(a.amount)+'%':fmtValue('spend',a.amount,currency));
 if(a.type?.endsWith('_set'))t+=': '+fmtValue('spend',a.amount,currency);
 if(a.cap!=null)t+=' (teto '+fmtValue('spend',a.cap,currency)+')';
 if(a.floor!=null)t+=' (piso '+fmtValue('spend',a.floor,currency)+')';
 return t;
}
function scheduleText(s){
 if(!s||s.mode!=='custom')return 'continuamente';
 const parts=[];
 for(let d=0;d<7;d++){const h=(s.slots?.[String(d)]||[]).slice().sort((a,b)=>a-b);
  if(h.length)parts.push(DAYS[d]+' '+h.map(x=>x+'h').join(', '));}
 return parts.length?parts.join(' · '):'sem horário marcado';
}
function ruleSummary(r){
 const cur=accountCurrency(r.accountId);
 const conds=(r.conditions||[]).map(c=>conditionText(c,r.window,cur)).join(' e ');
 return actionText(r.action,cur)+(conds?' quando '+conds:'');
}
// Frase-resumo ao vivo do formulário: "Pausar anúncio quando gastar mais de …"
function updateSummary(){
 const box=$('rule-summary');if(!box)return;
 const r=draftRule(),cur=accountCurrency();
 const conds=r.conditions.filter(c=>Number.isFinite(c.value))
  .map(c=>conditionText(c,r.window,cur)).join(' e ');
 const scope=r.scope==='specific'
  ?(chosen.size?chosen.size+' '+(LEVEL_PLURAL[r.level]||'')+' escolhido(s)':'itens escolhidos')
  :(r.action.type==='activate'?'todos os '+(LEVEL_PLURAL[r.level]||'')+' da conta (inclui pausados)'
    :'todos os '+(LEVEL_PLURAL[r.level]||'')+' ativos');
 box.textContent='Resumo: '+actionText(r.action,cur)+' · '+(LEVELS[r.level]||r.level)
  +' ('+scope+')'+(conds?' quando '+conds:' quando as condições baterem')+'.';
 const note=$('rule-currency-note');
 if(note){
  note.hidden=cur==='BRL';
  if(cur!=='BRL')note.textContent='Conta em '+cur+': gasto e métricas Meta são comparados pelo número em '
   +cur+', sem conversão. Valores reais do Verdefy são em R$.';
 }
 for(const row of $('rule-conditions').children)row._syncCurrency?.();
}

// ---------- lista ----------
function renderList(){
 const box=$('rules-list');box.replaceChildren();
 const perm=$('rules-permission');
 perm.hidden=canManage;
 if(!canManage)perm.textContent='⚠️ '+(permissionNote||'A conexão atual da Meta permite só consultar.')+' Regras de só avisar funcionam; pausar/ativar/orçamento só agem com ads_management. Desligar e excluir continua liberado.';
 if(!rules.length){
  box.innerHTML='<p class="fine">Nenhuma regra ainda — clique em <strong>+ Nova regra</strong>.</p>';
  return;
 }
 for(const r of rules){
  const card=document.createElement('div');card.className='rule-card'+(r.enabled?' is-on':'');
  const scope=r.scope==='specific'
   ?((r.objectIds||[]).length+' '+(LEVEL_PLURAL[r.level]||'')+' escolhido(s)')
   :(r.action?.type==='activate'?'todos os '+(LEVEL_PLURAL[r.level]||'')+' da conta (inclui pausados)'
     :'todos os '+(LEVEL_PLURAL[r.level]||'')+' ativos');
  card.innerHTML=
   '<div class="rule-card-main"><strong>'+esc(r.name||ruleSummary(r))+'</strong>'
   +'<small>'+esc(ruleSummary(r))+'</small>'
   +'<small>'+esc(r.accountName||r.accountId||'—')+' · '+(LEVELS[r.level]||r.level)+' · '+esc(scope)
   +' · '+esc(scheduleText(r.schedule))+' · espera '+(COOLDOWN[r.cooldownHours]||r.cooldownHours+'h')
   +(r.notify?' · push':'')
   +' · última: '+fmtDate(r.lastRunAt)+' · '+(r.runCount??0)+' verificações · '+(r.actionCount??0)+' ações</small></div>';
  const actions=document.createElement('div');actions.className='rule-card-actions';
  const toggle=document.createElement('button');toggle.type='button';
  toggle.className='rule-toggle'+(r.enabled?' is-on':'');
  toggle.setAttribute('aria-pressed',String(!!r.enabled));
  toggle.innerHTML='<span class="rule-toggle-dot" aria-hidden="true"></span>'+(r.enabled?'Ligada':'Desligada');
  toggle.title=r.enabled?'Clique para desligar a regra':'Clique para ligar a regra';
  
  toggle.onclick=async()=>{toggle.disabled=true;$('rules-feedback').textContent='';
   try{const d=await api('/ad-rules/'+encodeURIComponent(r.id)+'/toggle','POST',{enabled:!r.enabled});
    Object.assign(r,d.rule||{enabled:!r.enabled});renderList();
    $('rules-feedback').textContent='Regra “'+(r.name||'')+'” '+(r.enabled?'ligada.':'desligada.');
   }catch(e){$('rules-feedback').textContent=e.message;toggle.disabled=false;}};
  const edit=document.createElement('button');edit.type='button';edit.className='secondary';
  edit.textContent='Editar';edit.onclick=()=>openForm(r);
  const dup=document.createElement('button');dup.type='button';dup.className='secondary';
  dup.textContent='Duplicar';
  dup.title='Abre o formulário igual a esta regra; ao salvar, nasce desligada';
  dup.onclick=()=>openForm(r,{duplicate:true});
  const sim=document.createElement('button');sim.type='button';sim.className='secondary';
  sim.textContent='Simular';
  sim.title='Avalia agora sem agir: mostra quem seria pego';
  sim.onclick=()=>simulateSaved(r,sim);
  const del=document.createElement('button');del.type='button';del.className='secondary rule-delete';
  del.textContent='Excluir';
  del.onclick=()=>{
   // Confirmação própria (sem window.confirm): 1º clique arma, 2º exclui.
   const ask=document.createElement('span');ask.className='rule-delete-ask';
   ask.textContent='Excluir de vez?';
   const yes=document.createElement('button');yes.type='button';
   yes.className='secondary rule-delete';yes.textContent='Sim, excluir';
   const no=document.createElement('button');no.type='button';
   no.className='secondary';no.textContent='Cancelar';
   no.onclick=()=>renderList();
   yes.onclick=async()=>{yes.disabled=true;no.disabled=true;$('rules-feedback').textContent='';
    try{await api('/ad-rules/'+encodeURIComponent(r.id),'DELETE');
     rules=rules.filter(x=>x.id!==r.id);renderList();
     $('rules-feedback').textContent='Regra excluída.';
    }catch(e){$('rules-feedback').textContent=e.message;yes.disabled=false;no.disabled=false;}};
   actions.replaceChildren(ask,yes,no);yes.focus();};
  actions.append(toggle,edit,dup,sim,del);card.append(actions);box.append(card);
 }
}
async function loadRules(){
 $('rules-feedback').textContent='Carregando regras…';
 try{const d=await api('/ad-rules');rules=d.rules||[];
  loadAccounts().then(()=>{if(rules.length)renderList();});
  canManage=d.canManage!==false;permissionNote=d.permissionNote||'';
  $('rules-feedback').textContent='';renderList();
 }catch(e){$('rules-feedback').textContent='Não foi possível carregar as regras: '+e.message;
  $('rules-list').innerHTML='<p class="fine">Nada foi inventado aqui — tente “Atualizar”.</p>';}
}

// ---------- histórico ----------
function fmtBeforeAfter(v){
 if(v===null||v===undefined||v==='')return '—';
 if(typeof v==='object')return Object.entries(v).map(([k,val])=>k+': '+(typeof val==='object'?JSON.stringify(val):val)).join(' · ')||'—';
 return String(v);
}
function renderRuns(runs){
 const box=$('rules-runs-list');box.replaceChildren();
 $('rules-runs-count').textContent=runs.length?(runs.length+' execuç'+(runs.length===1?'ão':'ões')):'nenhuma execução';
 if(!runs.length){box.innerHTML='<p class="fine">Nenhuma execução registrada'+($('rules-hide-nochange').checked?' com alteração (desmarque “Ocultar sem alteração” para ver as verificações sem ação)':'')+'.</p>';return;}
 for(const run of runs){
  const row=document.createElement('div');row.className='rule-run'+(run.error?' is-error':run.changed?' is-changed':'');
  const conds=(run.conditionValues||[]).map(c=>
   '<li>'+(c.passed?'✅':'❌')+' '+esc(c.label||METRIC.get(c.metric)?.label||c.metric)
   +': real <strong>'+esc(fmtValue(c.metric,c.actual,c.currency||'BRL'))+'</strong> · condição '
   +esc(c.op==='between'?'entre '+fmtValue(c.metric,c.value,c.currency||'BRL')+' e '+fmtValue(c.metric,c.value2,c.currency||'BRL')
        :(OP_LABEL[c.op]||c.op)+' '+fmtValue(c.metric,c.value,c.currency||'BRL'))
   +(c.note?' <small>('+esc(c.note)+')</small>':'')+'</li>').join('');
  row.innerHTML='<div class="rule-run-head"><strong>'+esc(run.ruleName||'Regra')+'</strong>'
   +'<span>'+esc(fmtDate(run.checkedAt))+'</span>'
   +'<span class="badge'+(run.changed?' paid':'')+'">'+(run.error?'Erro':run.changed?'Agiu':run.matched?'Condição bateu':'Sem alteração')+'</span></div>'
   +'<small>'+esc(LEVELS[run.level]||run.level||'')+': '+esc(run.objectName||run.objectId||'—')+'</small>'
   +(conds?'<ul class="rule-run-conds">'+conds+'</ul>':'')
   +(run.actionType?'<small>Ação: '+esc(ACTION_LABEL[run.actionType]||run.actionType)
     +' · antes: '+esc(fmtBeforeAfter(run.before))+' → depois: '+esc(fmtBeforeAfter(run.after))+'</small>':'')
   +(run.note?'<small>'+esc(run.note)+'</small>':'')
   +(run.error?'<small class="rule-run-error">Erro: '+esc(run.error)+'</small>':'');
  box.append(row);
 }
}
async function loadRuns(){
 $('rules-runs-feedback').textContent='Carregando histórico…';
 try{const q=new URLSearchParams({limit:'100'});
  if($('rules-hide-nochange').checked)q.set('hideNoChange','1');
  const d=await api('/ad-rules/runs?'+q);runsLoaded=true;
  $('rules-runs-feedback').textContent='';renderRuns(d.runs||[]);
 }catch(e){$('rules-runs-feedback').textContent='Não foi possível carregar o histórico: '+e.message;}
}

// ---------- formulário ----------
async function loadAccounts(){
 if(accountsLoaded)return;
 const sel=$('rule-account');
 try{const r=await fetch('/api/meta/accounts',{cache:'no-store'});const d=await r.json();
  if(!r.ok)throw Error(d.message||'erro '+r.status);
  accounts=(d.accounts||[]).filter(a=>a.enabled!==false);accountsLoaded=true;
 }catch(e){sel.innerHTML='<option value="">Não foi possível carregar as contas</option>';
  $('rule-error').textContent='Contas indisponíveis: '+e.message;return;}
 sel.replaceChildren(...(accounts.length
  ?accounts.map(a=>new Option(a.name+(a.currency?' · '+a.currency:''),a.id))
  :[new Option('Nenhuma conta conectada','')]));
}
const todayFortaleza=()=>new Date(Date.now()-3*3600e3).toISOString().slice(0,10);
async function loadObjects(){
 const account=$('rule-account').value,level=$('rule-level').value;
 const list=$('rule-picker-list'),fb=$('rule-picker-feedback');
 if(!account){list.innerHTML='';fb.textContent='Escolha a conta primeiro.';return [];}
 const key=account+':'+level;
 if(objectsCache.has(key))return objectsCache.get(key);
 fb.textContent='Carregando '+(LEVEL_PLURAL[level]||'itens')+' da conta…';list.innerHTML='';
 try{const q=new URLSearchParams({level:EXPLORER_LEVEL[level],account,since:todayFortaleza(),until:todayFortaleza()});
  const r=await fetch('/api/meta/explorer?'+q,{cache:'no-store'});const d=await r.json();
  if(!r.ok)throw Error(d.message||'erro '+r.status);
  const rows=(d.rows||[]).filter(x=>x&&x.id).map(x=>({id:String(x.id),name:x.name||String(x.id),
   status:x.effective_status||x.status||''}));
  objectsCache.set(key,rows);fb.textContent=rows.length?'':'Nenhum item encontrado nesta conta hoje.';
  return rows;
 }catch(e){fb.textContent='Não foi possível carregar a lista: '+e.message;return [];}
}
function renderPicker(rows){
 const list=$('rule-picker-list');list.replaceChildren();
 const q=$('rule-picker-search').value.trim().toLocaleLowerCase('pt-BR');
 const visible=rows.filter(o=>!q||o.name.toLocaleLowerCase('pt-BR').includes(q));
 if(!visible.length){list.innerHTML='<p class="fine">Nenhum resultado para a busca.</p>';}
 for(const o of visible){
  const label=document.createElement('label');label.className='rule-picker-item';
  const input=document.createElement('input');input.type='checkbox';input.checked=chosen.has(o.id);
  const text=document.createElement('span');
  text.innerHTML='<strong>'+esc(o.name)+'</strong>'+(o.status?'<small>'+esc(({ACTIVE:'Ativo',PAUSED:'Pausado',CAMPAIGN_PAUSED:'Campanha pausada',ADSET_PAUSED:'Conjunto pausado'})[o.status]||o.status)+'</small>':'');
  input.onchange=()=>{if(input.checked)chosen.set(o.id,o.name);else chosen.delete(o.id);renderTags();updateAutoName();};
  label.append(input,text);list.append(label);
 }
 renderTags();
}
let tagsExpanded=false;
function renderTags(){
 const box=$('rule-tags');box.replaceChildren();
 if(!chosen.size){box.innerHTML='<small class="fine">Nenhum escolhido ainda.</small>';}
 const entries=[...chosen];
 const visible=tagsExpanded?entries:entries.slice(0,3);
 for(const [id,name] of visible){
  const tag=document.createElement('span');tag.className='rule-tag';
  tag.innerHTML=esc(name)+' <button type="button" aria-label="Remover '+esc(name)+'">×</button>';
  tag.querySelector('button').onclick=()=>{chosen.delete(id);renderTags();refreshPicker();updateAutoName();};
  box.append(tag);
 }
 if(entries.length>3){
  const more=document.createElement('button');more.type='button';more.className='rule-tag rule-tag-more';
  more.textContent=tagsExpanded?'mostrar menos':'+'+(entries.length-3)+' escolhido(s)';
  more.onclick=()=>{tagsExpanded=!tagsExpanded;renderTags();};
  box.append(more);
 }
 $('rule-picker-summary').textContent=chosen.size
  ?chosen.size+' '+(LEVEL_PLURAL[$('rule-level').value]||'item(ns)')+' escolhido(s)'
  :'Escolher '+(LEVEL_PLURAL[$('rule-level').value]||'itens');
}
async function refreshPicker(){renderPicker(await loadObjects());}

function conditionRow(c={metric:'spend',op:'>',value:'',value2:''}){
 const row=document.createElement('div');row.className='rule-condition';
 const metric=document.createElement('select');metric.className='rule-cond-metric';
 metric.setAttribute('aria-label','Métrica');
 for(const g of METRICS){const og=document.createElement('optgroup');og.label=g.group;
  for(const [id,label] of g.items)og.append(new Option(label,id));metric.append(og);}
 metric.value=METRIC.has(c.metric)?c.metric:'spend';
 const op=document.createElement('select');op.className='rule-cond-op';op.setAttribute('aria-label','Operador');
 for(const [v,label] of OPS)op.append(new Option(label,v));
 op.value=OP_LABEL[c.op]?c.op:'>';
 const value=document.createElement('input');value.className='rule-cond-value';
 value.inputMode='decimal';value.placeholder='Ex.: 10,50';value.setAttribute('aria-label','Valor');
 value.value=c.value===''||c.value==null?'':formatDecimalBR(c.value);
 const value2=document.createElement('input');value2.className='rule-cond-value2';
 value2.inputMode='decimal';value2.placeholder='Até ex.: 20';value2.setAttribute('aria-label','Valor final');
 value2.value=c.value2===''||c.value2==null?'':formatDecimalBR(c.value2);
 const curTag=document.createElement('span');curTag.className='rule-cond-cur';
 const hint=document.createElement('small');hint.className='rule-cond-hint';
 const remove=document.createElement('button');remove.type='button';remove.className='secondary rule-cond-remove';
 remove.textContent='✕';remove.title='Remover condição';remove.setAttribute('aria-label','Remover condição');
 const syncCurrency=()=>{
  const cur=accountCurrency(),isMoney=METRIC.get(metric.value)?.fmt==='money';
  const shown=isMoney?(MONEY_META.has(metric.value)?cur:'BRL'):null;
  curTag.textContent=shown?currencySymbol(shown):'';
  curTag.hidden=!shown;
  const v=parseDecimalBR(value.value);
  hint.textContent=(shown==='USD'&&Number.isFinite(v))
   ?'≈ '+(v*USD_BRL_APPROX).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' (aprox.)':'';
  hint.hidden=!hint.textContent;
 };
 const sync=()=>{value2.hidden=op.value!=='between';
  remove.disabled=$('rule-conditions').children.length<=1;syncCurrency();updateAutoName();};
 op.onchange=sync;metric.onchange=updateAutoName;
 value.oninput=updateAutoName;value2.oninput=updateAutoName;
 remove.onclick=()=>{row.remove();
  for(const b of document.querySelectorAll('.rule-cond-remove'))
   b.disabled=$('rule-conditions').children.length<=1;updateAutoName();};
 row.append(metric,op,value,value2,curTag,remove,hint);row._syncCurrency=syncCurrency;
 return {row,sync};
}
function readConditions(){
 return [...$('rule-conditions').children].map(row=>({
  metric:row.querySelector('.rule-cond-metric').value,
  op:row.querySelector('.rule-cond-op').value,
  value:parseDecimalBR(row.querySelector('.rule-cond-value').value),
  value2:parseDecimalBR(row.querySelector('.rule-cond-value2').value),
  _valueEl:row.querySelector('.rule-cond-value'),_value2El:row.querySelector('.rule-cond-value2')}));
}
function syncActionFields(){
 const type=$('rule-action').value;
 const budget=type.startsWith('budget_'),set=type.endsWith('_set');
 $('rule-action-fields').hidden=!budget;
 $('rule-amount-type-wrap').hidden=set;
 $('rule-cap-wrap').hidden=!type.includes('_inc');
 $('rule-floor-wrap').hidden=!type.includes('_dec');
 const sym=currencySymbol(accountCurrency());
 $('rule-amount-wrap').firstChild.textContent=set?'Novo orçamento ('+sym+')':'Quantidade';
 const typeSel=$('rule-amount-type');if(typeSel.options[1])typeSel.options[1].textContent='Valor ('+sym+')';
 $('rule-cap-wrap').firstChild.textContent='Teto ('+sym+', opcional)';
 $('rule-floor-wrap').firstChild.textContent='Piso ('+sym+', opcional)';
 updateAutoName();
}
function buildSchedule(slots={}){
 const grid=$('rule-schedule');grid.replaceChildren();
 const corner=document.createElement('span');corner.className='rule-schedule-corner';corner.textContent='Dia \\ hora';
 grid.append(corner);
 for(let h=0;h<24;h++){const s=document.createElement('span');s.className='rule-schedule-hour';s.textContent=h;grid.append(s);}
 for(let d=0;d<7;d++){
  const day=document.createElement('span');day.className='rule-schedule-day';day.textContent=DAYS[d];grid.append(day);
  const marked=new Set(slots[String(d)]||[]);
  for(let h=0;h<24;h++){
   const b=document.createElement('button');b.type='button';b.className='rule-slot';
   b.dataset.day=d;b.dataset.hour=h;b.textContent=h;
   const paint=()=>{b.classList.toggle('is-on',marked.has(h));
    b.setAttribute('aria-pressed',String(marked.has(h)));
    b.setAttribute('aria-label',DAYS[d]+' às '+h+'h '+(marked.has(h)?'(marcado)':'(desmarcado)'));};
   b.onclick=()=>{marked.has(h)?marked.delete(h):marked.add(h);paint();};
   paint();grid.append(b);
  }
 }
}
function readSchedule(){
 if(document.querySelector('input[name="rule-schedule-mode"]:checked')?.value!=='custom')
  return {mode:'always',slots:{}};
 const slots={};
 for(const b of document.querySelectorAll('.rule-slot.is-on'))
  (slots[b.dataset.day]??=[]).push(Number(b.dataset.hour));
 for(const k of Object.keys(slots))slots[k].sort((a,b)=>a-b);
 return {mode:'custom',slots};
}
function syncSchedule(){
 const custom=document.querySelector('input[name="rule-schedule-mode"]:checked')?.value==='custom';
 $('rule-schedule-wrap').hidden=!custom;
 const sum=$('rule-options-summary');
 if(sum)sum.textContent=(custom?'dias/horas marcados':'continuamente')
  +($('rule-notify').checked?' · avisa no celular':' · sem aviso');
}
function draftRule(){
 const type=$('rule-action').value;
 return {level:$('rule-level').value,scope:$('rule-scope').value,window:$('rule-window').value,
  conditions:readConditions().map(({metric,op,value,value2})=>({metric,op,
   value:Number.isFinite(value)?value:0,value2:Number.isFinite(value2)?value2:null})),
  action:{type,amount:parseDecimalBR($('rule-amount').value)||0,
   amountType:type.endsWith('_set')?'value':$('rule-amount-type').value,
   cap:$('rule-cap-wrap').hidden?null:(parseDecimalBR($('rule-cap').value)||null),
   floor:$('rule-floor-wrap').hidden?null:(parseDecimalBR($('rule-floor').value)||null)}};
}
function autoName(){
 const r=draftRule();
 const cur=accountCurrency();
 const conds=r.conditions.map(c=>conditionText(c,r.window,cur)).join(' e ');
 return (actionText(r.action,cur)+' · '+(LEVEL_PLURAL[r.level]||'')
  +(conds?' quando '+conds:'')).slice(0,120);
}
function updateAutoName(){if(!nameTouched)$('rule-name').value=autoName();updateSummary();}

async function openForm(rule=null,{duplicate=false}={}){
 editing=duplicate?null:rule;nameTouched=!!rule;
 $('rule-dialog-title').textContent=duplicate?'Duplicar regra':rule?'Editar regra':'Nova regra';
 $('rule-save').textContent=rule&&!duplicate?'Salvar regra':'Salvar (desligada)';
 $('rule-off-note').hidden=!!rule&&!duplicate;
 $('rule-sim-result').hidden=true;$('rule-sim-result').textContent='';tagsExpanded=false;
 $('rule-error').textContent='';
 await loadAccounts();
 const account=$('rule-account');
 if(rule?.accountId&&![...account.options].some(o=>o.value===rule.accountId))
  account.append(new Option(rule.accountName||rule.accountId,rule.accountId));
 account.value=rule?.accountId||account.options[0]?.value||'';
 $('rule-level').value=rule?.level||'campaign';
 $('rule-scope').value=rule?.scope||'all_active';
 $('rule-window').value=rule?.window||'today';
 $('rule-cooldown').value=String(rule?.cooldownHours??12);
 $('rule-notify').checked=rule?rule.notify!==false:true;
 chosen=new Map(Object.entries(rule?.objectNames||{}));
 for(const id of rule?.objectIds||[])if(!chosen.has(String(id)))chosen.set(String(id),String(id));
 $('rule-picker').open=false;$('rule-picker-search').value='';
 $('rule-picker-wrap').hidden=$('rule-scope').value!=='specific';
 renderTags();if($('rule-scope').value==='specific')refreshPicker();
 const box=$('rule-conditions');box.replaceChildren();
 const conds=rule?.conditions?.length?rule.conditions:[{metric:'spend',op:'>',value:'',value2:''}];
 const rows=conds.map(c=>conditionRow(c));
 for(const {row} of rows)box.append(row);
 for(const {sync} of rows)sync();
 $('rule-action').value=rule?.action?.type||'pause';
 $('rule-amount').value=rule?.action?.amount==null?'':formatDecimalBR(rule.action.amount);
 $('rule-amount-type').value=rule?.action?.amountType||'percent';
 $('rule-cap').value=rule?.action?.cap==null?'':formatDecimalBR(rule.action.cap);
 $('rule-floor').value=rule?.action?.floor==null?'':formatDecimalBR(rule.action.floor);
 syncActionFields();
 const mode=rule?.schedule?.mode==='custom'?'custom':'always';
 for(const radio of document.querySelectorAll('input[name="rule-schedule-mode"]'))
  radio.checked=radio.value===mode;
 buildSchedule(rule?.schedule?.slots||{});syncSchedule();
 $('rule-options').open=mode==='custom'||$('rule-notify').checked===false;
 $('rule-name').value=rule?(duplicate?(rule.name||'')+' (cópia)':rule.name||''):'';
 updateSummary();
 if(!rule)updateAutoName();
 $('rule-dialog').showModal();
 $('rule-account').focus();
}
function fail(msg,el){$('rule-error').textContent=msg;el?.focus();el?.scrollIntoView({block:'center'});return null;}
function collectRule(){
 const accountId=$('rule-account').value;
 if(!accountId)return fail('Escolha a conta de anúncios.',$('rule-account'));
 const scope=$('rule-scope').value;
 if(scope==='specific'&&!chosen.size){
  $('rule-picker').open=true;
  return fail('Escolha pelo menos um item na lista, ou mude para “Todos os ativos da conta”.',$('rule-picker-search'));}
 const conditions=[];
 for(const c of readConditions()){
  if(!Number.isFinite(c.value))
   return fail('Informe o valor da condição “'+(METRIC.get(c.metric)?.label||c.metric)+'” — pode usar vírgula (ex.: 10,50).',c._valueEl);
  if(c.op==='between'){
   if(!Number.isFinite(c.value2))
    return fail('Informe o valor final do “entre” em “'+(METRIC.get(c.metric)?.label||c.metric)+'”.',c._value2El);
   if(c.value2<c.value)
    return fail('No “entre”, o valor final precisa ser maior ou igual ao inicial.',c._value2El);
  }
  conditions.push({metric:c.metric,op:c.op,value:c.value,value2:c.op==='between'?c.value2:null});
 }
 if(!conditions.length)return fail('Adicione pelo menos uma condição.',$('rule-condition-add'));
 const type=$('rule-action').value;let amount=null,amountType='percent',cap=null,floor=null;
 if(type.startsWith('budget_')){
  amount=parseDecimalBR($('rule-amount').value);
  amountType=type.endsWith('_set')?'value':$('rule-amount-type').value;
  if(!Number.isFinite(amount)||amount<=0)
   return fail(type.endsWith('_set')?'Informe o novo orçamento (ex.: 50 ou 50,00, na moeda da conta).'
    :'Informe a quantidade do ajuste — pode usar vírgula (ex.: 20 ou 10,50).',$('rule-amount'));
  if(amountType==='percent'&&type.includes('_dec')&&amount>=100)
   return fail('Redução de 100% zeraria o orçamento; para parar, use a ação Pausar.',$('rule-amount'));
  if($('rule-level').value==='ad')
   return fail('Anúncio não tem orçamento próprio; regra de orçamento deve ser de campanha ou conjunto.',$('rule-level'));
  if(amountType==='percent'&&amount>1000)
   return fail('Porcentagem muito alta: confira o valor (máximo 1000%).',$('rule-amount'));
  if(type.includes('_inc')&&$('rule-cap').value.trim()){
   cap=parseDecimalBR($('rule-cap').value);
   if(!Number.isFinite(cap)||cap<=0)return fail('Teto inválido: informe um valor ou deixe vazio.',$('rule-cap'));}
  if(type.includes('_dec')&&$('rule-floor').value.trim()){
   floor=parseDecimalBR($('rule-floor').value);
   if(!Number.isFinite(floor)||floor<=0)return fail('Piso inválido: informe um valor maior que zero ou deixe vazio.',$('rule-floor'));}
 }
 const schedule=readSchedule();
 if(schedule.mode==='custom'&&!Object.keys(schedule.slots).length)
  return fail('Marque pelo menos um dia e hora na grade, ou escolha “Continuamente”.',
   document.querySelector('.rule-slot'));
 const name=$('rule-name').value.trim()||autoName();
 return {name,enabled:editing?!!editing.enabled:false,accountId,
  accountName:accounts.find(a=>a.id===accountId)?.name||editing?.accountName||accountId,
  level:$('rule-level').value,scope,
  objectIds:scope==='specific'?[...chosen.keys()]:[],
  objectNames:scope==='specific'?Object.fromEntries(chosen):{},
  window:$('rule-window').value,conditions,
  action:{type,amount,amountType,cap,floor},
  cooldownHours:Number($('rule-cooldown').value),schedule,
  notify:$('rule-notify').checked};
}


// ---------- simulação (somente leitura) ----------
function simResultText(d){
 const names=(d.matched||[]).map(m=>m.name);
 return 'Simulação (nada foi alterado): '+d.evaluatedCount+' avaliado(s), '
  +names.length+' seria(m) pego(s)'+(names.length?': '+names.join(', '):'')
  +'.'+(d.missing?.length?' Não encontrado(s) na conta: '+d.missing.length+'.':'')
  +(d.scheduleAllowsNow===false?' Fora do horário marcado agora — no motor, ela nem avaliaria neste momento.':'')
  +(d.note?' '+d.note:'');
}
async function simulateSaved(r,btn){
 btn.disabled=true;$('rules-feedback').textContent='Simulando “'+(r.name||'')+'”…';
 try{const d=await api('/ad-rules/simulate','POST',{rule:r});
  $('rules-feedback').textContent=simResultText(d);
 }catch(e){$('rules-feedback').textContent='Simulação falhou: '+e.message;}
 finally{btn.disabled=false;}
}
async function simulateForm(){
 const rule=collectRule();if(!rule)return;
 const btn=$('rule-simulate'),box=$('rule-sim-result');
 btn.disabled=true;box.hidden=false;box.textContent='Simulando com os dados atuais…';
 try{const d=await api('/ad-rules/simulate','POST',{rule});
  box.textContent=simResultText(d);
 }catch(e){box.textContent='Simulação falhou: '+e.message;}
 finally{btn.disabled=false;}
}

// ---------- ligação ----------
function init(){
 if(!$('rules'))return;
 const actionSel=$('rule-action');
 for(const [v,label] of ACTIONS)actionSel.append(new Option(label,v));
 $('rules-refresh').onclick=loadRules;
 $('rules-new').onclick=()=>openForm();
 $('rules-runs-refresh').onclick=loadRuns;
 $('rules-hide-nochange').onchange=loadRuns;
 $('rules-runs-box').addEventListener('toggle',e=>{if(e.target.open&&!runsLoaded)loadRuns();});
 for(const id of ['rule-close','rule-cancel'])
  $(id).onclick=()=>$('rule-dialog').close();
 $('rule-name').addEventListener('input',()=>{nameTouched=true;});
 $('rule-name-auto').onclick=()=>{nameTouched=false;updateAutoName();$('rule-name').focus();};
 $('rule-account').onchange=()=>{chosen.clear();renderTags();updateAutoName();updateSummary();
  if($('rule-scope').value==='specific')refreshPicker();};
 $('rule-level').onchange=()=>{chosen.clear();renderTags();updateAutoName();
  if($('rule-scope').value==='specific')refreshPicker();};
 $('rule-scope').onchange=()=>{$('rule-picker-wrap').hidden=$('rule-scope').value!=='specific';
  if($('rule-scope').value==='specific')refreshPicker();updateAutoName();};
 $('rule-picker-search').addEventListener('input',async()=>renderPicker(await loadObjects()));
 $('rule-window').onchange=updateAutoName;
 $('rule-simulate').onclick=simulateForm;
 $('rule-action').onchange=syncActionFields;
 $('rule-amount').addEventListener('input',updateAutoName);
 $('rule-amount-type').onchange=updateAutoName;
 $('rule-cap').addEventListener('input',updateAutoName);
 $('rule-floor').addEventListener('input',updateAutoName);
 $('rule-condition-add').onclick=()=>{
  const {row,sync}=conditionRow();$('rule-conditions').append(row);sync();
  for(const b of document.querySelectorAll('.rule-cond-remove'))b.disabled=false;
  row.querySelector('.rule-cond-metric').focus();};
 for(const radio of document.querySelectorAll('input[name="rule-schedule-mode"]'))
  radio.onchange=syncSchedule;
 $('rule-notify').onchange=syncSchedule;
 $('rule-schedule-all').onclick=()=>{for(const b of document.querySelectorAll('.rule-slot'))
  if(!b.classList.contains('is-on'))b.click();};
 $('rule-schedule-clear').onclick=()=>{for(const b of document.querySelectorAll('.rule-slot'))
  if(b.classList.contains('is-on'))b.click();};
 // Enter na busca do picker (ou num campo) não pode salvar a regra sem querer.
 $('rule-form').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.tagName!=='TEXTAREA'&&e.target.id!=='rule-save')e.preventDefault();});
 $('rule-form').onsubmit=async e=>{
  e.preventDefault();$('rule-error').textContent='';
  const rule=collectRule();if(!rule)return;
  const save=$('rule-save');save.disabled=true;
  try{const d=editing
    ?await api('/ad-rules/'+encodeURIComponent(editing.id),'PUT',{rule})
    :await api('/ad-rules','POST',{rule});
   $('rule-dialog').close();await loadRules();
   $('rules-feedback').textContent=editing?'Regra salva.'
    :'Regra criada e desligada. Ligue na lista quando estiver pronta.';
   void d;
  }catch(err){$('rule-error').textContent=err.message;}
  finally{save.disabled=false;}
 };
 let loaded=false;
 const enter=()=>{if(loaded)loadRules();else{loaded=true;loadRules();}};
 document.addEventListener('verdefy:view',e=>{if(e.detail==='rules')enter();});
 // Se a tela restaurada já era Regras, o evento pode ter passado antes deste módulo carregar.
 if(!$('rules').hidden||document.querySelector('[data-view="rules"]')?.classList.contains('active'))enter();
}
init();
