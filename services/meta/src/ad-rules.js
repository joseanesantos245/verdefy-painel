// Regras automatizadas de anúncios (estilo "Automated Rules" da Meta), com métricas
// reais do Verdefy. Tabelas no CENTRAL_DB; leitura/escrita Meta pela conexão geral;
// escrita somente pela função segura executeCampaignUpdate (expected/conflito,
// operationId idempotente, auditoria, reler, nunca repetir mutação incerta).
// Regra nasce desligada; só o toggle liga. Sem ads_management nenhuma escrita é
// tentada (ação notify continua funcionando). Push reaproveita push_outbox, que o
// scheduled de vendas drena a cada minuto.
import {createGraph,executeCampaignUpdate,metaConnectionState,cleanMetaError,isMetaId} from './central-campaigns.js';
import {readFinance,orderCosts,metaRate} from '../../../dist/modules/finance-rules.js';
import {initPush} from '../../../dist/modules/push-settings.js';
import {exchangeQuote} from '../../../dist/modules/exchange.js';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export const LEVELS=['campaign','adset','ad'];
export const SCOPES=['all_active','specific'];
export const WINDOWS=['today','yesterday','day_before','last_3d','last_7d','last_14d','last_30d','lifetime'];
export const OPS=['>','<','>=','<=','=','!=','between'];
export const ACTION_TYPES=['pause','activate','notify','budget_daily_inc','budget_daily_dec','budget_lifetime_inc','budget_lifetime_dec','budget_daily_set','budget_lifetime_set'];
export const COOLDOWNS=[1,12,24,168,336];
export const METRIC_LABELS={
  spend:'Gasto',impressions:'Impressões',reach:'Alcance',frequency:'Frequência',
  clicks:'Cliques (todos)',link_clicks:'Cliques no link',ctr_link:'CTR do link (%)',
  cpc:'CPC do link',cpm:'CPM',results:'Resultados',cost_per_result:'Custo por resultado',
  purchases:'Compras (Meta)',cost_per_purchase:'Custo por compra (Meta)',
  page_views:'Visitas à página (Meta)',view_content:'ViewContent (Meta)',
  add_to_cart:'AddToCart (Meta)',initiate_checkout:'Iniciou checkout (Meta)',
  add_payment_info:'AddPaymentInfo (Meta)',
  conversion_value:'Valor de conversão (Meta)',purchase_roas:'ROAS de compras (Meta)',
  real_sales:'Vendas reais (Verdefy)',real_revenue_gross:'Faturamento bruto real (R$)',
  real_revenue_net:'Faturamento líquido real (R$)',real_profit:'Lucro real (R$)',
  real_roi:'ROI real (bruto ÷ gasto)',real_profit_roi:'ROI de lucro real (lucro ÷ gasto)',
};
export const METRICS=Object.keys(METRIC_LABELS);
const REAL_METRICS=new Set(METRICS.filter(m=>m.startsWith('real_')));
const isBudgetAction=t=>t.startsWith('budget_');
const num=v=>{const n=typeof v==='string'&&v.trim()!==''?Number(v.replace(',','.')):v;return typeof n==='number'&&Number.isFinite(n)?n:null;};
const cleanText=(v,max)=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max);

// ---------- Validação do RuleInput (server-side, completa) ----------
export function validateRuleInput(input){
  const b=input&&typeof input==='object'&&!Array.isArray(input)?input:null;
  if(!b)throw Error('Regra inválida.');
  const name=cleanText(b.name,120);
  if(!name)throw Error('Dê um nome para a regra.');
  const accountId=String(b.accountId??'').replace(/^act_/,'');
  if(!isMetaId(accountId))throw Error('Selecione a conta de anúncios.');
  if(!LEVELS.includes(b.level))throw Error('Nível inválido (campanha, conjunto ou anúncio).');
  if(!SCOPES.includes(b.scope))throw Error('Escopo inválido.');
  const objectIds=[...new Set((Array.isArray(b.objectIds)?b.objectIds:[]).map(v=>String(v??'').trim()))];
  if(objectIds.length>200||objectIds.some(v=>!isMetaId(v)))throw Error('Objetos selecionados inválidos (máx. 200).');
  if(b.scope==='specific'&&!objectIds.length)throw Error('Selecione ao menos um objeto para o escopo específico.');
  const objectNames={};
  if(b.objectNames&&typeof b.objectNames==='object'&&!Array.isArray(b.objectNames))
    for(const id of objectIds)if(b.objectNames[id]!=null)objectNames[id]=cleanText(b.objectNames[id],200);
  if(!WINDOWS.includes(b.window))throw Error('Janela de avaliação inválida.');
  if(!Array.isArray(b.conditions)||!b.conditions.length||b.conditions.length>20)throw Error('Informe de 1 a 20 condições.');
  const conditions=b.conditions.map(c=>{
    if(!c||typeof c!=='object'||!METRICS.includes(c.metric))throw Error('Métrica inválida em uma condição.');
    if(!OPS.includes(c.op))throw Error('Operador inválido em uma condição.');
    const value=num(c.value);
    if(value===null)throw Error('Informe um valor numérico válido em cada condição.');
    let value2=null;
    if(c.op==='between'){value2=num(c.value2);if(value2===null||value2<value)throw Error('Na condição "entre", o segundo valor deve ser maior ou igual ao primeiro.');}
    return {metric:c.metric,op:c.op,value,value2};
  });
  const a=b.action&&typeof b.action==='object'?b.action:{};
  if(!ACTION_TYPES.includes(a.type))throw Error('Ação inválida.');
  let action;
  if(isBudgetAction(a.type)){
    const amount=num(a.amount);
    if(amount===null||amount<=0)throw Error('Informe um valor de orçamento maior que zero.');
    if(!['percent','value'].includes(a.amountType))throw Error('Informe se o ajuste é em % ou em valor.');
    if(a.amountType==='percent'&&amount>1000)throw Error('Percentual de ajuste muito alto (máx. 1000%).');
    if(a.amountType==='percent'&&a.type.endsWith('_dec')&&amount>=100)throw Error('Redução de 100% zeraria o orçamento; para parar, use a ação Pausar.');
    if(b.level==='ad')throw Error('Anúncio não tem orçamento próprio; regra de orçamento deve ser de campanha ou conjunto.');
    const cap=a.cap==null||a.cap===''?null:num(a.cap);
    const floor=a.floor==null||a.floor===''?null:num(a.floor);
    if(a.cap!=null&&a.cap!==''&&(cap===null||cap<=0))throw Error('Teto de orçamento inválido.');
    if(a.floor!=null&&a.floor!==''&&(floor===null||floor<=0))throw Error('Piso de orçamento inválido.');
    if(cap!==null&&floor!==null&&cap<floor)throw Error('O teto não pode ser menor que o piso.');
    action={type:a.type,amount,amountType:a.amountType,cap,floor};
  }else{
    action={type:a.type,amount:null,amountType:null,cap:null,floor:null};
  }
  if(!COOLDOWNS.includes(b.cooldownHours))throw Error('Cooldown inválido (1h, 12h, 24h, 7 dias ou 14 dias).');
  const s=b.schedule&&typeof b.schedule==='object'?b.schedule:{mode:'always',slots:{}};
  if(!['always','custom'].includes(s.mode))throw Error('Agendamento inválido.');
  const slots={};
  if(s.slots!=null){
    if(typeof s.slots!=='object'||Array.isArray(s.slots))throw Error('Agendamento inválido.');
    for(const [day,hours] of Object.entries(s.slots)){
      if(!/^[0-6]$/.test(day)||!Array.isArray(hours))throw Error('Agendamento inválido (dias 0=domingo a 6=sábado).');
      const clean=[...new Set(hours.map(h=>Number(h)))].sort((x,y)=>x-y);
      if(clean.some(h=>!Number.isInteger(h)||h<0||h>23))throw Error('Horários do agendamento devem ser horas inteiras de 0 a 23.');
      if(clean.length)slots[day]=clean;
    }
  }
  if(s.mode==='custom'&&!Object.keys(slots).length)throw Error('No agendamento personalizado, escolha ao menos um dia e horário.');
  if(b.notify!==undefined&&typeof b.notify!=='boolean')throw Error('Opção de notificação inválida.');
  return {
    name,accountId,accountName:cleanText(b.accountName,200),level:b.level,scope:b.scope,
    objectIds,objectNames,window:b.window,conditions,action,
    cooldownHours:b.cooldownHours,schedule:{mode:s.mode,slots},notify:b.notify===true,
  };
}

// ---------- Schema (CENTRAL_DB, idempotente, padrão do projeto) ----------
export async function initAdRules(db){
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS ad_rules(
      id TEXT PRIMARY KEY,name TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,
      account_id TEXT NOT NULL,account_name TEXT NOT NULL DEFAULT '',level TEXT NOT NULL,
      scope TEXT NOT NULL,object_ids TEXT NOT NULL DEFAULT '[]',object_names TEXT NOT NULL DEFAULT '{}',
      window TEXT NOT NULL,conditions TEXT NOT NULL,action TEXT NOT NULL,
      cooldown_hours INTEGER NOT NULL,schedule TEXT NOT NULL,notify INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,last_run_at INTEGER,
      last_action_at INTEGER,run_count INTEGER NOT NULL DEFAULT 0,action_count INTEGER NOT NULL DEFAULT 0)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS ad_rule_runs(
      id TEXT PRIMARY KEY,rule_id TEXT NOT NULL,rule_name TEXT NOT NULL,object_id TEXT NOT NULL DEFAULT '',
      object_name TEXT NOT NULL DEFAULT '',level TEXT NOT NULL,account_id TEXT NOT NULL,
      checked_at INTEGER NOT NULL,matched INTEGER NOT NULL,changed INTEGER NOT NULL,
      condition_values TEXT NOT NULL DEFAULT '[]',action_type TEXT,before_value TEXT,after_value TEXT,
      error TEXT,note TEXT)`),
    db.prepare('CREATE INDEX IF NOT EXISTS ad_rule_runs_rule_object ON ad_rule_runs(rule_id,object_id,checked_at DESC)'),
    db.prepare('CREATE INDEX IF NOT EXISTS ad_rule_runs_checked ON ad_rule_runs(checked_at DESC)'),
    db.prepare('CREATE TABLE IF NOT EXISTS ad_rule_engine_lock(id INTEGER PRIMARY KEY CHECK(id=1),locked_until INTEGER NOT NULL DEFAULT 0,token TEXT NOT NULL DEFAULT \'\')'),
  ]);
}
const parseJson=(v,fallback)=>{try{const d=JSON.parse(v);return d??fallback;}catch{return fallback;}};
export function ruleFromRow(r){
  return {
    id:r.id,name:r.name,enabled:Boolean(r.enabled),accountId:r.account_id,accountName:r.account_name||'',
    level:r.level,scope:r.scope,objectIds:parseJson(r.object_ids,[]),objectNames:parseJson(r.object_names,{}),
    window:r.window,conditions:parseJson(r.conditions,[]),action:parseJson(r.action,{}),
    cooldownHours:r.cooldown_hours,schedule:parseJson(r.schedule,{mode:'always',slots:{}}),notify:Boolean(r.notify),
    createdAt:r.created_at,updatedAt:r.updated_at,lastRunAt:r.last_run_at??null,lastActionAt:r.last_action_at??null,
    runCount:r.run_count||0,actionCount:r.action_count||0,
  };
}
export function runFromRow(r){
  return {
    id:r.id,ruleId:r.rule_id,ruleName:r.rule_name,objectId:r.object_id,objectName:r.object_name,
    level:r.level,accountId:r.account_id,checkedAt:r.checked_at,matched:Boolean(r.matched),changed:Boolean(r.changed),
    conditionValues:parseJson(r.condition_values,[]),actionType:r.action_type??null,
    before:r.before_value??null,after:r.after_value??null,error:r.error??null,note:r.note??null,
  };
}

// ---------- Tempo no fuso da conta ----------
const FALLBACK_TZ='America/Sao_Paulo';
export function validTimezone(tz){
  try{new Intl.DateTimeFormat('en-US',{timeZone:tz});return tz;}catch{return FALLBACK_TZ;}
}
export function zonedParts(now,tz){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:validTimezone(tz),weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now));
  const get=t=>parts.find(p=>p.type===t)?.value;
  const weekday={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[get('weekday')]??0;
  return {weekday,hour:Number(get('hour'))%24,date:`${get('year')}-${get('month')}-${get('day')}`};
}
const shiftDate=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
// Epoch de meia-noite (00:00) de `date` no fuso `tz`.
export function zonedMidnight(date,tz){
  const zone=validTimezone(tz);
  let guess=Date.parse(date+'T00:00:00Z');
  for(let i=0;i<3;i++){
    const p=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess));
    const get=t=>Number(p.find(x=>x.type===t)?.value);
    const asUtc=Date.UTC(get('year'),get('month')-1,get('day'),get('hour')%24,get('minute'),get('second'));
    const diff=Date.parse(date+'T00:00:00Z')-asUtc;
    if(!diff)break;
    guess+=diff;
  }
  return guess;
}
// Janela de avaliação: datas no fuso da conta. last_Nd = N dias incluindo hoje.
export function windowRange(window,now,tz){
  const today=zonedParts(now,tz).date;
  const span={today:[0,0],yesterday:[-1,-1],day_before:[-2,-2],last_3d:[-2,0],last_7d:[-6,0],last_14d:[-13,0],last_30d:[-29,0]}[window];
  if(!span)return {since:null,until:today,startMs:0,endMs:zonedMidnight(shiftDate(today,1),tz),lifetime:true};
  const since=shiftDate(today,span[0]),until=shiftDate(today,span[1]);
  return {since,until,startMs:zonedMidnight(since,tz),endMs:zonedMidnight(shiftDate(until,1),tz),lifetime:false};
}
export function scheduleAllows(schedule,now,tz){
  if(!schedule||schedule.mode!=='custom')return true;
  const {weekday,hour}=zonedParts(now,tz);
  return (schedule.slots?.[String(weekday)]||[]).includes(hour);
}

// ---------- Métricas Meta ----------
const n0=v=>{const n=Number(v);return Number.isFinite(n)&&n>=0?n:0;};
const div=(a,b)=>b>0&&Number.isFinite(a)?a/b:null;
function actionValue(list,names){
  for(const name of names){const a=(list||[]).find(x=>x.action_type===name);if(a)return n0(a.value);}
  return 0;
}
const PURCHASE_ACTIONS=['offsite_conversion.fb_pixel_purchase','purchase','omni_purchase'];
const RESULT_ACTIONS={
  OUTCOME_SALES:PURCHASE_ACTIONS,CONVERSIONS:PURCHASE_ACTIONS,PRODUCT_CATALOG_SALES:PURCHASE_ACTIONS,
  OUTCOME_LEADS:['lead','offsite_conversion.fb_pixel_lead','onsite_conversion.lead_grouped'],LEAD_GENERATION:['lead','offsite_conversion.fb_pixel_lead'],
  OUTCOME_TRAFFIC:['link_click'],LINK_CLICKS:['link_click'],
  OUTCOME_ENGAGEMENT:['post_engagement'],POST_ENGAGEMENT:['post_engagement'],MESSAGES:['onsite_conversion.messaging_conversation_started_7d'],
  OUTCOME_APP_PROMOTION:['omni_app_install','mobile_app_install'],APP_INSTALLS:['omni_app_install','mobile_app_install'],
  OUTCOME_AWARENESS:[],REACH:[],BRAND_AWARENESS:[],VIDEO_VIEWS:['video_view'],
};
// insight: linha crua da Meta (ou null = sem gasto no período, zeros como no explorer).
export function computeMetaMetrics(insight,objective){
  const r=insight||{};
  const spend=n0(r.spend),impressions=n0(r.impressions),reach=n0(r.reach);
  const clicks=n0(r.clicks),linkClicks=n0(r.inline_link_clicks);
  const purchases=actionValue(r.actions,PURCHASE_ACTIONS);
  // Funil Meta: contagem, zero de verdade quando não houve evento (ex.:
  // "gastou X e iniciou checkout = 0 → pausar" precisa bater).
  const pageViews=actionValue(r.actions,['landing_page_view']);
  const viewContent=actionValue(r.actions,['offsite_conversion.fb_pixel_view_content','omni_view_content','view_content']);
  const addToCart=actionValue(r.actions,['offsite_conversion.fb_pixel_add_to_cart','omni_add_to_cart','add_to_cart']);
  const initiateCheckout=actionValue(r.actions,['offsite_conversion.fb_pixel_initiate_checkout','omni_initiated_checkout','initiate_checkout']);
  const addPaymentInfo=actionValue(r.actions,['offsite_conversion.fb_pixel_add_payment_info','omni_add_payment_info','add_payment_info']);
  const conversionValue=actionValue(r.action_values,PURCHASE_ACTIONS);
  let results=null,resultsNote=null;
  const rawResults=Array.isArray(r.results)?r.results[0]:null;
  const rawResultValue=rawResults?.values?.[0]?.value??rawResults?.value;
  if(rawResultValue!=null&&Number.isFinite(Number(rawResultValue))){results=n0(rawResultValue);resultsNote='Resultados informados pela Meta.';}
  else if(objective&&RESULT_ACTIONS[objective]){
    const names=RESULT_ACTIONS[objective];
    results=names.length?actionValue(r.actions,names):reach;
    resultsNote='Resultados derivados do objetivo da campanha ('+objective+').';
  }else{
    results=purchases;
    resultsNote='Objetivo desconhecido: resultados = compras informadas pela Meta.';
  }
  const rawCostPerResult=Array.isArray(r.cost_per_result)?r.cost_per_result[0]:null;
  const rawCpr=rawCostPerResult?.values?.[0]?.value??rawCostPerResult?.value;
  return {
    metrics:{
      spend,impressions,reach,
      frequency:r.frequency!=null&&Number.isFinite(Number(r.frequency))?Number(r.frequency):div(impressions,reach),
      clicks,link_clicks:linkClicks,
      ctr_link:impressions>0?linkClicks/impressions*100:null,
      cpc:div(spend,linkClicks),cpm:impressions>0?spend/impressions*1000:null,
      results,cost_per_result:rawCpr!=null&&Number.isFinite(Number(rawCpr))?Number(rawCpr):div(spend,results),
      purchases,cost_per_purchase:div(spend,purchases),
      conversion_value:conversionValue,purchase_roas:div(conversionValue,spend),
      page_views:pageViews,view_content:viewContent,add_to_cart:addToCart,
      initiate_checkout:initiateCheckout,add_payment_info:addPaymentInfo,
    },
    notes:{results:resultsNote,cost_per_result:resultsNote,
      ...(purchases===0?{cost_per_purchase:'Sem compra (Meta) na janela: custo por compra sem dado e não dispara. Para pausar sem venda, use Compras (Meta) = 0 ou Vendas reais = 0.'}:{}),
      ...(linkClicks===0?{cpc:'Sem clique no link na janela: CPC sem dado e não dispara.'}:{}),
      ...(impressions===0?{ctr_link:'Sem impressão na janela: CTR sem dado e não dispara.',cpm:'Sem impressão na janela: CPM sem dado e não dispara.'}:{})},
  };
}

// ---------- Métricas reais (vendas atribuídas, ID exato) ----------
export const trackingIdOf=v=>/^\d{5,30}$/.test(v||'')?String(v):String(v||'').match(/^.+\|(\d{5,30})$/)?.[1]||'';
export function saleCampaignId(tracking){
  const t=tracking||{};
  return /^\d{5,30}$/.test(String(t.utm_id||''))?String(t.utm_id):trackingIdOf(t.utm_campaign);
}
// A venda pertence ao objeto? Só igualdade exata de ID (utm_id/nome|ID, utm_medium/
// utm_term = conjunto, utm_content = anúncio; conjunto também pelo anúncio filho).
export function saleBelongsTo(sale,level,object,adsetByAd){
  const t=sale?.tracking||{};
  const campaign=saleCampaignId(t);
  if(level==='campaign')return campaign===object.id;
  if(campaign&&object.campaign_id&&campaign!==object.campaign_id)return false;
  if(level==='ad')return trackingIdOf(t.utm_content)===object.id;
  if(trackingIdOf(t.utm_medium)===object.id||trackingIdOf(t.utm_term)===object.id)return true;
  const adId=trackingIdOf(t.utm_content);
  return Boolean(adId&&adsetByAd&&adsetByAd.get(adId)===object.id);
}
// sales: corpos já filtrados do objeto, valores em centavos BRL (amount/netAmount).
// spend: gasto Meta na moeda da conta (número, como a Meta devolve).
export function computeRealMetrics(sales,{spend,taxPercent=0,financeRules=[],gatewayFees=[]}={}){
  // Sem venda atribuída é ZERO de verdade em contagem e faturamento (regra
  // "gastou X e vendas reais = 0 → pausar" precisa bater antes da 1ª venda).
  // Lucro/ROI ficam null: sem venda não há lucro/ROI medido, e ROI>2 (escala)
  // nunca pode bater sem venda. Dado indisponível/truncado continua null (≠ 0).
  if(!sales.length)return {metrics:{real_sales:0,real_revenue_gross:0,real_revenue_net:0,
    real_profit:null,real_roi:null,real_profit_roi:null},
    note:'Sem venda real atribuída a este objeto na janela: vendas reais e faturamento real = 0; lucro/ROI reais sem dado (não disparam).'};
  let gross=0,net=0,costs=0,feeUnknown=0,costUnknown=0;
  for(const d of sales){
    const amount=Number.isSafeInteger(d.amount)?d.amount:0;
    gross+=amount;
    const fee=gatewayFees.find(f=>f.gateway===d.gateway);
    const financialNet=Number.isSafeInteger(d.netAmount)?d.netAmount
      :fee?Math.max(0,amount-Math.round(amount*fee.percent/100)-fee.fixed_cents):amount;
    if(!Number.isSafeInteger(d.netAmount)&&!fee)feeUnknown++;
    net+=financialNet;
    const extra=orderCosts(financeRules,{...d,financialNet});
    if(extra===null)costUnknown++;else costs+=extra;
  }
  const spendCents=Math.round((Number(spend)||0)*100);
  const tax=Math.round(spendCents*(Number(taxPercent)||0)/100);
  const profit=net-costs-spendCents-tax;
  const notes=[];
  if(feeUnknown)notes.push(feeUnknown+' venda(s) sem líquido nem taxa de gateway cadastrada: líquido estimado pelo bruto.');
  if(costUnknown)notes.push('Custo adicional desconhecido em '+costUnknown+' venda(s): lucro sem esse desconto.');
  return {
    metrics:{
      real_sales:sales.length,
      real_revenue_gross:gross/100,real_revenue_net:net/100,real_profit:profit/100,
      real_roi:spend>0?gross/100/spend:null,
      real_profit_roi:spend>0?profit/100/spend:null,
    },
    note:notes.join(' ')||null,
  };
}

// ---------- Avaliação de condições (E entre todas) ----------
export function compareCondition(actual,op,value,value2){
  if(actual===null||actual===undefined||!Number.isFinite(actual))return false;
  switch(op){
    case '>':return actual>value;
    case '<':return actual<value;
    case '>=':return actual>=value;
    case '<=':return actual<=value;
    case '=':return actual===value;
    case '!=':return actual!==value;
    case 'between':return actual>=value&&actual<=value2;
    default:return false;
  }
}
const META_MONEY=new Set(['spend','cpc','cpm','cost_per_result','cost_per_purchase','conversion_value']);
export function evaluateConditions(conditions,metrics,notes={},accountCurrency='BRL'){
  const conditionValues=conditions.map(c=>{
    const actual=metrics[c.metric]??null;
    const passed=compareCondition(actual,c.op,c.value,c.value2);
    let note=notes[c.metric]||null;
    if(actual===null&&!note)note='Sem dado para esta métrica na janela (ex.: divisão por zero); condição não passa.';
    return {metric:c.metric,label:METRIC_LABELS[c.metric]||c.metric,actual,op:c.op,value:c.value,value2:c.value2??null,passed,note,currency:REAL_METRICS.has(c.metric)?'BRL':META_MONEY.has(c.metric)?accountCurrency:null};
  });
  return {matched:conditionValues.every(c=>c.passed),conditionValues};
}

// ---------- Orçamento: alvo com teto/piso ----------
// currentMinor: orçamento atual em unidades menores (centavos). amount/cap/floor em
// moeda da conta (value) ou % do atual (percent, só amount). set+percent = % do atual.
export function budgetTarget(action,currentMinor,divisor=100){
  if(!Number.isSafeInteger(currentMinor)||currentMinor<=0)return {error:'Objeto sem este orçamento (pode estar no nível pai, ex.: CBO na campanha).'};
  const kind=action.type.endsWith('_inc')?'inc':action.type.endsWith('_dec')?'dec':'set';
  const amountMinor=action.amountType==='percent'?currentMinor*action.amount/100:action.amount*divisor;
  let target=kind==='inc'?currentMinor+amountMinor:kind==='dec'?currentMinor-amountMinor:amountMinor;
  const capMinor=action.cap!=null?action.cap*divisor:null;
  const floorMinor=action.floor!=null?action.floor*divisor:null;
  let clamped=null;
  if(kind!=='dec'&&capMinor!==null&&target>capMinor){target=capMinor;clamped='teto';}
  if(kind!=='inc'&&floorMinor!==null&&target<floorMinor){target=floorMinor;clamped='piso';}
  target=Math.round(target);
  if(target===currentMinor)return {valueMinor:target,unchanged:true,note:clamped?('Já está no '+clamped+' definido na regra.'):'O ajuste resulta no mesmo orçamento atual.'};
  if(kind==='inc'&&target<currentMinor)return {valueMinor:currentMinor,unchanged:true,note:'Teto abaixo do orçamento atual: regra de aumento não reduz.'};
  if(kind==='dec'&&target>currentMinor)return {valueMinor:currentMinor,unchanged:true,note:'Piso acima do orçamento atual: regra de redução não aumenta.'};
  if(target<divisor)return {error:'Orçamento resultante abaixo de 1 na moeda da conta.'};
  return {valueMinor:target,unchanged:false,note:clamped?('Limitado pelo '+clamped+' da regra.'):null};
}

// ---------- Push (mesma fila do profit-alerts; drenada pelo scheduled de vendas) ----------
export async function queueRulePush(db,notice,eventId,now=Date.now()){
  await initPush(db);
  const devices=(await db.prepare('SELECT id FROM push_devices').all()).results;
  let queued=0;
  for(const device of devices){
    const r=await db.prepare("INSERT INTO push_outbox(event_id,device_id,body,state,at) VALUES(?,?,?,'pending',?) ON CONFLICT(event_id,device_id) DO NOTHING")
      .bind(eventId,device.id,JSON.stringify({title:notice.title,body:notice.body,tag:'verdefy-ad-rule'}),now).run();
    queued+=Number(r.meta?.changes)||0;
  }
  return queued;
}
const ACTION_LABELS={pause:'pausou',activate:'ativou',notify:'avisou',
  budget_daily_inc:'aumentou o orçamento diário de',budget_daily_dec:'reduziu o orçamento diário de',
  budget_lifetime_inc:'aumentou o orçamento vitalício de',budget_lifetime_dec:'reduziu o orçamento vitalício de',
  budget_daily_set:'ajustou o orçamento diário de',budget_lifetime_set:'ajustou o orçamento vitalício de'};


// ---------- Simulação (somente leitura: não age, não grava run, não notifica) ----------
// Avalia uma regra (salva ou ainda em edição) contra os dados atuais e devolve
// quais objetos seriam pegos. Reaproveita as mesmas métricas/avaliação do motor.
export async function simulateRule(env,connection,input,opts={}){
  const db=env.CENTRAL_DB;
  if(!db)throw Error('Banco central não configurado.');
  const rule=validateRuleInput(input);
  const now=opts.now??Date.now();
  const state=await metaConnectionState(env,connection,opts);
  if(!state?.token)throw Error(state?.reason||'Reconecte o Facebook em Integrações.');
  const graph=state.graph||createGraph(env,state.token,opts.fetchImpl);
  const account=await graph('act_'+rule.accountId,{fields:'id,name,currency,timezone_name,account_status'});
  const currency=account.currency||'BRL';
  const tz=validTimezone(account.timezone_name);
  const range=windowRange(rule.window,now,tz);
  const idField=INSIGHT_ID_FIELD[rule.level];
  const base={level:rule.level,fields:idField+',spend,impressions,reach,frequency,clicks,inline_link_clicks,actions,action_values',use_unified_attribution_setting:'true'};
  if(range.lifetime)base.date_preset='maximum';
  else base.time_range=JSON.stringify({since:range.since,until:range.until});
  if(rule.scope==='specific'&&rule.objectIds.length<=50)
    base.filtering=JSON.stringify([{field:{campaign:'campaign.id',adset:'adset.id',ad:'ad.id'}[rule.level],operator:'IN',value:rule.objectIds}]);
  const insightsCall=async()=>{
    try{return await graphAll(graph,'act_'+rule.accountId+'/insights',{...base,fields:base.fields+',results,cost_per_result'});}
    catch(e){if(!/Meta \((100|200)\)/.test(String(e.message)))throw e;
      return graphAll(graph,'act_'+rule.accountId+'/insights',base);}
  };
  const [objResult,insResult,campaignResult]=await Promise.all([
    graphAll(graph,'act_'+rule.accountId+'/'+{campaign:'campaigns',adset:'adsets',ad:'ads'}[rule.level],{fields:OBJECT_FIELDS[rule.level]}),
    insightsCall(),
    rule.level==='campaign'?Promise.resolve(null)
      :graphAll(graph,'act_'+rule.accountId+'/campaigns',{fields:OBJECT_FIELDS.campaign}),
  ]);
  const objects=objResult.rows.filter(o=>String(o.account_id)===rule.accountId);
  const objectives=new Map((campaignResult?.rows||[]).map(c=>[String(c.id),c.objective]));
  const insightsById=new Map(insResult.rows.map(r=>[String(r[idField]),r]));
  let scoped=rule.scope==='all_active'
    ?objects.filter(o=>o.status==='ACTIVE'||(rule.action.type==='activate'&&o.status==='PAUSED'))
    :objects.filter(o=>rule.objectIds.includes(String(o.id)));
  const missing=rule.scope==='specific'
    ?rule.objectIds.filter(id=>!scoped.some(o=>String(o.id)===id)):[];
  let truncatedNote=null;
  if(objResult.truncated||insResult.truncated)truncatedNote='Leitura truncada pelo limite de páginas; objetos além do limite não foram avaliados.';
  if(scoped.length>500){truncatedNote=[truncatedNote,'Escopo com '+scoped.length+' objetos: avaliados os primeiros 500.'].filter(Boolean).join(' ');scoped=scoped.slice(0,500);}
  const needsReal=rule.conditions.some(c=>REAL_METRICS.has(c.metric));
  let salesData=null,adsetByAd=null,finance=null;
  if(needsReal){
    let rows=[];
    try{rows=(await db.prepare('SELECT body FROM verdefy_sales WHERE paid_at>=? AND paid_at<? ORDER BY paid_at DESC LIMIT 10001').bind(range.startMs,range.endMs).all()).results;}
    catch(e){if(!/no such table/i.test(String(e.message)))throw e;salesData={sales:[],unavailable:true};}
    if(!salesData){
      if(rows.length>10000)salesData={sales:[],truncated:true};
      else{
        const bodies=rows.map(r=>{try{return JSON.parse(r.body);}catch{return null;}}).filter(d=>d&&d.status==='paid');
        const currencies=[...new Set(bodies.map(d=>d.currency).filter(c=>c&&c!=='BRL'))];
        const rates={};
        for(const cur of currencies){
          try{const q=opts.exchangeQuote?await opts.exchangeQuote(cur):await exchangeQuote(opts.fetchImpl||fetch,now,cur);
            if(Number.isFinite(q?.rate)&&q.rate>0)rates[cur]=q.rate;}catch{/* sem cotação: fora abaixo */}
        }
        let unconverted=0;const sales=[];
        for(const d of bodies){
          if(!d.currency||d.currency==='BRL'){sales.push(d);continue;}
          const rate=rates[d.currency];
          if(!rate){unconverted++;continue;}
          const k=x=>Number.isSafeInteger(x)?Math.round(x*rate):x;
          sales.push({...d,amount:k(d.amount),netAmount:k(d.netAmount),currency:'BRL'});
        }
        salesData={sales,unconverted};
      }
    }
    finance={rules:await readFinance(db).catch(()=>[]),
      fees:await db.prepare('SELECT gateway,percent,fixed_cents FROM gateway_fees').all().then(r=>r.results).catch(()=>[])};
    if(rule.level==='adset'){
      try{const {rows:ads}=await graphAll(graph,'act_'+rule.accountId+'/ads',{fields:'id,adset_id'});
        adsetByAd=new Map(ads.map(a=>[String(a.id),String(a.adset_id)]));}catch{adsetByAd=null;}
    }
  }
  const matched=[],evaluated=[];
  for(const object of scoped){
    const objective=rule.level==='campaign'?object.objective:objectives.get(String(object.campaign_id));
    const meta=computeMetaMetrics(insightsById.get(String(object.id))||null,objective);
    const metrics={...meta.metrics};const notes={...meta.notes};
    if(needsReal){
      let real;
      if(salesData.unavailable)real={metrics:Object.fromEntries([...REAL_METRICS].map(m=>[m,null])),note:'Vendas reais ainda não recebidas no Verdefy; condição real não dispara.'};
      else if(salesData.truncated)real={metrics:Object.fromEntries([...REAL_METRICS].map(m=>[m,null])),note:'Vendas demais na janela para atribuir com segurança; condição real não dispara.'};
      else{
        const own=salesData.sales.filter(s2=>saleBelongsTo(s2,rule.level,object,adsetByAd));
        real=computeRealMetrics(own,{spend:meta.metrics.spend,taxPercent:metaRate(finance.rules,rule.accountId),financeRules:finance.rules,gatewayFees:finance.fees});
        const extra=[];
        if(salesData.unconverted)extra.push(salesData.unconverted+' venda(s) em outra moeda sem cotação ficaram fora das métricas reais.');
        if(rule.level==='adset'&&!adsetByAd)extra.push('Lista de anúncios indisponível: venda de conjunto só pelo ID do conjunto (utm_medium/utm_term).');
        if(extra.length)real.note=[real.note,...extra].filter(Boolean).join(' ');
      }
      Object.assign(metrics,real.metrics);
      const currencyNote=currency!=='BRL'?'Valores reais em BRL; gasto da conta em '+currency+' entrou pelo número, sem conversão de moeda.':null;
      for(const m of REAL_METRICS)notes[m]=[real.note,currencyNote].filter(Boolean).join(' ')||null;
    }
    const res=evaluateConditions(rule.conditions,metrics,notes,currency);
    const item={id:String(object.id),name:object.name||rule.objectNames[object.id]||String(object.id),
      status:object.status||'',matched:res.matched,conditionValues:res.conditionValues};
    evaluated.push(item);
    if(res.matched)matched.push(item);
  }
  return {simulated:true,currency,accountName:account.name||rule.accountName,level:rule.level,
    window:rule.window,evaluatedCount:evaluated.length,matched,missing,note:truncatedNote,
    scheduleAllowsNow:scheduleAllows(rule.schedule,now,tz)};
}

// ---------- API /api/ad-rules (delegada pelo worker central) ----------
async function readRule(db,id){
  const row=await db.prepare('SELECT * FROM ad_rules WHERE id=?').bind(id).first();
  return row?ruleFromRow(row):null;
}
async function permissionState(env,connection,opts){
  try{
    const st=await metaConnectionState(env,connection,opts);
    return {canManage:st.canManage,permissionNote:st.canManage?null:st.reason,state:st};
  }catch(e){
    return {canManage:false,permissionNote:'Não foi possível conferir a permissão ads_management agora ('+cleanMetaError(e)+'). Regras de escrita não agem até conferir.',state:null};
  }
}
export async function adRulesApi(request,env,connection,opts={}){
  const db=env.CENTRAL_DB;
  if(!db)return json({ok:false,message:'Banco central não configurado.'},503);
  const url=new URL(request.url);
  const sub=url.pathname.replace(/^.*\/ad-rules/,''); // '', '/runs', '/:id', '/:id/toggle'
  try{
    await initAdRules(db);
    if(sub===''&&request.method==='GET'){
      const rows=(await db.prepare('SELECT * FROM ad_rules ORDER BY created_at ASC').all()).results;
      const perm=await permissionState(env,connection,opts);
      return json({ok:true,rules:rows.map(ruleFromRow),canManage:perm.canManage,permissionNote:perm.permissionNote});
    }
    if(sub==='/runs'&&request.method==='GET'){
      const limit=Math.max(1,Math.min(500,Number(url.searchParams.get('limit'))||100));
      const hide=url.searchParams.get('hideNoChange')==='1';
      const ruleId=url.searchParams.get('ruleId')||'';
      const where=[],binds=[];
      if(hide)where.push('(changed=1 OR error IS NOT NULL)');
      if(ruleId){where.push('rule_id=?');binds.push(ruleId);}
      const sql='SELECT * FROM ad_rule_runs'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY checked_at DESC,id DESC LIMIT ?';
      const rows=(await db.prepare(sql).bind(...binds,limit).all()).results;
      return json({ok:true,runs:rows.map(runFromRow)});
    }
    if(sub==='/simulate'&&request.method==='POST'){
      const raw=await request.text();
      if(raw.length>20000)return json({ok:false,message:'Solicitação grande demais.'},413);
      let body;try{body=JSON.parse(raw);}catch{return json({ok:false,message:'JSON inválido.'},400);}
      try{
        const result=await simulateRule(env,connection,body?.rule,{...opts,now:opts.now??Date.now()});
        return json({ok:true,...result});
      }catch(e){return json({ok:false,message:cleanMetaError(e)},400);}
    }
    const match=sub.match(/^\/([-\w]{1,80})(\/toggle)?$/);
    if(sub===''&&request.method==='POST'||match&&(request.method==='PUT'&&!match[2]||request.method==='POST'&&match[2])){
      const raw=await request.text();
      if(raw.length>20000)return json({ok:false,message:'Solicitação grande demais.'},413);
      let body;try{body=JSON.parse(raw);}catch{return json({ok:false,message:'JSON inválido.'},400);}
      const now=opts.now??Date.now();
      if(sub===''&&request.method==='POST'){
        let input;try{input=validateRuleInput(body?.rule);}catch(e){return json({ok:false,message:e.message},400);}
        const id=crypto.randomUUID();
        // Nasce desligada sempre: enabled do cliente é ignorado.
        await db.prepare(`INSERT INTO ad_rules(id,name,enabled,account_id,account_name,level,scope,object_ids,object_names,window,conditions,action,cooldown_hours,schedule,notify,created_at,updated_at,last_run_at,last_action_at,run_count,action_count)
          VALUES(?,?,0,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,NULL,0,0)`)
          .bind(id,input.name,input.accountId,input.accountName,input.level,input.scope,JSON.stringify(input.objectIds),JSON.stringify(input.objectNames),input.window,JSON.stringify(input.conditions),JSON.stringify(input.action),input.cooldownHours,JSON.stringify(input.schedule),input.notify?1:0,now,now).run();
        return json({ok:true,rule:await readRule(db,id)});
      }
      const existing=await readRule(db,match[1]);
      if(!existing)return json({ok:false,message:'Regra não encontrada.'},404);
      if(match[2]){ // toggle
        if(typeof body?.enabled!=='boolean')return json({ok:false,message:'Informe enabled como verdadeiro ou falso.'},400);
        await db.prepare('UPDATE ad_rules SET enabled=?,updated_at=? WHERE id=?').bind(body.enabled?1:0,now,existing.id).run();
        return json({ok:true,rule:await readRule(db,existing.id)});
      }
      let input;try{input=validateRuleInput(body?.rule);}catch(e){return json({ok:false,message:e.message},400);}
      // Update nunca muda enabled (nem contadores/criação).
      await db.prepare(`UPDATE ad_rules SET name=?,account_id=?,account_name=?,level=?,scope=?,object_ids=?,object_names=?,window=?,conditions=?,action=?,cooldown_hours=?,schedule=?,notify=?,updated_at=? WHERE id=?`)
        .bind(input.name,input.accountId,input.accountName,input.level,input.scope,JSON.stringify(input.objectIds),JSON.stringify(input.objectNames),input.window,JSON.stringify(input.conditions),JSON.stringify(input.action),input.cooldownHours,JSON.stringify(input.schedule),input.notify?1:0,now,existing.id).run();
      return json({ok:true,rule:await readRule(db,existing.id)});
    }
    if(match&&!match[2]&&request.method==='DELETE'){
      const existing=await readRule(db,match[1]);
      if(!existing)return json({ok:false,message:'Regra não encontrada.'},404);
      await db.prepare('DELETE FROM ad_rules WHERE id=?').bind(existing.id).run(); // histórico de runs é mantido
      return json({ok:true});
    }
    return json({ok:false,message:'Método ou rota inválida.'},405);
  }catch(e){
    return json({ok:false,message:cleanMetaError(e)},502);
  }
}

// ---------- Motor (cron de 1 minuto) ----------
async function sha256Hex(s){
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function graphAll(graph,path,params={},maxPages=20){
  const rows=[];let after;
  for(let page=0;page<maxPages;page++){
    const d=await graph(path,{...params,limit:'100',...(after?{after}:{})});
    rows.push(...(d.data||[]));
    if(!d.paging?.next)return {rows,truncated:false};
    after=d.paging?.cursors?.after;
    if(!after)break;
  }
  return {rows,truncated:true};
}
const OBJECT_FIELDS={
  campaign:'id,name,account_id,status,effective_status,daily_budget,lifetime_budget,objective',
  adset:'id,name,account_id,campaign_id,status,effective_status,daily_budget,lifetime_budget',
  ad:'id,name,account_id,campaign_id,adset_id,status,effective_status',
};
const INSIGHT_ID_FIELD={campaign:'campaign_id',adset:'adset_id',ad:'ad_id'};

export async function runAdRules(env,connection,opts={}){
  const db=env.CENTRAL_DB;
  const now=opts.now??Date.now();
  const summary={rules:0,evaluated:0,matched:0,changed:0,errors:0,skippedSchedule:0,skippedLocked:false,notes:[]};
  if(!db)return {...summary,notes:['CENTRAL_DB ausente.']};
  await initAdRules(db);
  // Lock simples: cron é de 1 min e uma avaliação lenta não pode sobrepor a próxima.
  const lockToken=crypto.randomUUID();
  await db.prepare("INSERT INTO ad_rule_engine_lock(id,locked_until,token) VALUES(1,0,'') ON CONFLICT(id) DO NOTHING").run();
  const lock=await db.prepare('UPDATE ad_rule_engine_lock SET locked_until=?,token=? WHERE id=1 AND locked_until<=?').bind(now+10*60000,lockToken,now).run();
  if(!lock.meta?.changes){summary.skippedLocked=true;return summary;}
  try{
    await db.prepare('DELETE FROM ad_rule_runs WHERE checked_at<?').bind(now-90*86400000).run().catch(()=>{});
    const ruleRows=(await db.prepare('SELECT * FROM ad_rules WHERE enabled=1 ORDER BY COALESCE(last_run_at,0) ASC,created_at ASC').all()).results;
    summary.rules=ruleRows.length;
    if(!ruleRows.length)return summary;
    const rules=ruleRows.map(ruleFromRow);

    const recordRun=async(rule,object,fields,{dedupeHourly=false}={})=>{
      if(dedupeHourly){
        const recent=await db.prepare('SELECT id FROM ad_rule_runs WHERE rule_id=? AND object_id=? AND changed=0 AND checked_at>? ORDER BY checked_at DESC LIMIT 1')
          .bind(rule.id,object?.id||'',now-3600000).first();
        if(recent)return null;
      }
      const run={
        id:crypto.randomUUID(),ruleId:rule.id,ruleName:rule.name,objectId:object?.id||'',
        objectName:object?.name||rule.objectNames[object?.id]||object?.id||'',
        level:rule.level,accountId:rule.accountId,checkedAt:now,
        matched:Boolean(fields.matched),changed:Boolean(fields.changed),
        conditionValues:fields.conditionValues||[],actionType:rule.action.type,
        before:fields.before??null,after:fields.after??null,error:fields.error??null,note:fields.note??null,
      };
      await db.prepare(`INSERT INTO ad_rule_runs(id,rule_id,rule_name,object_id,object_name,level,account_id,checked_at,matched,changed,condition_values,action_type,before_value,after_value,error,note)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(run.id,run.ruleId,run.ruleName,run.objectId,run.objectName,run.level,run.accountId,run.checkedAt,run.matched?1:0,run.changed?1:0,JSON.stringify(run.conditionValues),run.actionType,run.before,run.after,run.error,run.note).run();
      return run;
    };
    const touchRule=async(rule,changedCount,accountName)=>{
      await db.prepare('UPDATE ad_rules SET last_run_at=?,run_count=run_count+1,action_count=action_count+?,last_action_at=CASE WHEN ?>0 THEN ? ELSE last_action_at END,account_name=CASE WHEN account_name=\'\' AND ?<>\'\' THEN ? ELSE account_name END WHERE id=?')
        .bind(now,changedCount,changedCount,now,accountName||'',accountName||'',rule.id).run();
    };

    let state=null,stateError=null;
    try{state=await metaConnectionState(env,connection,opts);}
    catch(e){stateError=cleanMetaError(e);}
    if(!state?.token){
      const message=stateError||state?.reason||'Reconecte o Facebook em Integrações.';
      for(const rule of rules){
        await recordRun(rule,null,{matched:false,error:message,note:'Regra não avaliada: sem conexão Meta.'},{dedupeHourly:true});
        await touchRule(rule,0,'');
        summary.errors++;
      }
      return summary;
    }
    const graph=state.graph||createGraph(env,state.token,opts.fetchImpl);
    const execute=opts.executeUpdate||executeCampaignUpdate;
    const queuePush=opts.queuePush||queueRulePush;

    // Caches por execução do cron (regras da mesma conta compartilham leitura).
    const accountCache=new Map(),objectsCache=new Map(),insightsCache=new Map(),salesCache=new Map(),adMapCache=new Map();
    let financeCache=null;
    const getAccount=accountId=>{
      if(!accountCache.has(accountId))accountCache.set(accountId,graph('act_'+accountId,{fields:'id,name,currency,timezone_name,account_status'}));
      return accountCache.get(accountId);
    };
    const getObjects=(accountId,level)=>{
      const key=accountId+':'+level;
      if(!objectsCache.has(key))objectsCache.set(key,graphAll(graph,'act_'+accountId+'/'+{campaign:'campaigns',adset:'adsets',ad:'ads'}[level],{fields:OBJECT_FIELDS[level]}));
      return objectsCache.get(key);
    };
    const getInsights=(rule,range)=>{
      const key=[rule.accountId,rule.level,rule.window,rule.scope==='specific'?rule.objectIds.join(','):'all'].join(':');
      if(!insightsCache.has(key))insightsCache.set(key,(async()=>{
        const idField=INSIGHT_ID_FIELD[rule.level];
        const base={level:rule.level,fields:idField+',spend,impressions,reach,frequency,clicks,inline_link_clicks,actions,action_values',use_unified_attribution_setting:'true'};
        if(range.lifetime)base.date_preset='maximum';
        else base.time_range=JSON.stringify({since:range.since,until:range.until});
        if(rule.scope==='specific'&&rule.objectIds.length<=50)
          base.filtering=JSON.stringify([{field:{campaign:'campaign.id',adset:'adset.id',ad:'ad.id'}[rule.level],operator:'IN',value:rule.objectIds}]);
        try{
          return await graphAll(graph,'act_'+rule.accountId+'/insights',{...base,fields:base.fields+',results,cost_per_result'});
        }catch(e){
          if(!/Meta \((100|200)\)/.test(String(e.message)))throw e;
          return graphAll(graph,'act_'+rule.accountId+'/insights',base);
        }
      })());
      return insightsCache.get(key);
    };
    const getSales=range=>{
      const key=range.startMs+':'+range.endMs;
      if(!salesCache.has(key))salesCache.set(key,(async()=>{
        let rows;
        try{
          rows=(await db.prepare('SELECT body FROM verdefy_sales WHERE paid_at>=? AND paid_at<? ORDER BY paid_at DESC LIMIT 10001').bind(range.startMs,range.endMs).all()).results;
        }catch(e){
          if(/no such table/i.test(String(e.message)))return {sales:[],truncated:false,unavailable:true};
          throw e;
        }
        if(rows.length>10000)return {sales:[],truncated:true,unavailable:false};
        const bodies=rows.map(r=>{try{return JSON.parse(r.body);}catch{return null;}}).filter(d=>d&&d.status==='paid');
        // Venda em outra moeda vira BRL pela cotação (como no Resumo); sem cotação, fica fora e é contada.
        const currencies=[...new Set(bodies.map(d=>d.currency).filter(c=>c&&c!=='BRL'))];
        const rates={};
        for(const currency of currencies){
          try{
            const quote=opts.exchangeQuote?await opts.exchangeQuote(currency):await exchangeQuote(opts.fetchImpl||fetch,now,currency);
            if(Number.isFinite(quote?.rate)&&quote.rate>0)rates[currency]=quote.rate;
          }catch{/* sem cotação: excluída abaixo */}
        }
        let unconverted=0;
        const sales=[];
        for(const d of bodies){
          if(!d.currency||d.currency==='BRL'){sales.push(d);continue;}
          const rate=rates[d.currency];
          if(!rate){unconverted++;continue;}
          const k=x=>Number.isSafeInteger(x)?Math.round(x*rate):x;
          sales.push({...d,amount:k(d.amount),netAmount:k(d.netAmount),currency:'BRL'});
        }
        return {sales,truncated:false,unavailable:false,unconverted};
      })());
      return salesCache.get(key);
    };
    const getAdsetByAd=accountId=>{
      if(!adMapCache.has(accountId))adMapCache.set(accountId,(async()=>{
        try{
          const {rows}=await graphAll(graph,'act_'+accountId+'/ads',{fields:'id,adset_id'});
          return new Map(rows.map(a=>[String(a.id),String(a.adset_id)]));
        }catch{return null;}
      })());
      return adMapCache.get(accountId);
    };
    const getFinance=async()=>{
      if(!financeCache){
        const [rules,fees]=await Promise.all([
          readFinance(db).catch(()=>[]),
          db.prepare('SELECT gateway,percent,fixed_cents FROM gateway_fees').all().then(r=>r.results).catch(()=>[]),
        ]);
        financeCache={rules,fees};
      }
      return financeCache;
    };

    const startedAt=Date.now(),deadlineMs=opts.deadlineMs??50000;
    for(const rule of rules){
      if(summary.evaluated>0&&Date.now()-startedAt>deadlineMs){summary.notes.push('Prazo do cron atingido; regras restantes na próxima rodada.');break;}
      let account;
      try{account=await getAccount(rule.accountId);}
      catch(e){
        await recordRun(rule,null,{matched:false,error:cleanMetaError(e),note:'Não foi possível ler a conta na Meta.'},{dedupeHourly:true});
        await touchRule(rule,0,'');summary.evaluated++;summary.errors++;continue;
      }
      const tz=validTimezone(account.timezone_name);
      if(!scheduleAllows(rule.schedule,now,tz)){summary.skippedSchedule++;continue;}
      summary.evaluated++;
      const currency=account.currency||'BRL';
      const divisor=10**new Intl.NumberFormat('pt-BR',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
      const range=windowRange(rule.window,now,tz);
      let objects,insightsById,objectives=new Map(),truncatedNote=null;
      try{
        const [objResult,insResult,campaignResult]=await Promise.all([
          getObjects(rule.accountId,rule.level),
          getInsights(rule,range),
          rule.level==='campaign'?Promise.resolve(null):getObjects(rule.accountId,'campaign'),
        ]);
        objects=objResult.rows.filter(o=>String(o.account_id)===rule.accountId);
        if(campaignResult)for(const c of campaignResult.rows)objectives.set(String(c.id),c.objective);
        insightsById=new Map(insResult.rows.map(r=>[String(r[INSIGHT_ID_FIELD[rule.level]]),r]));
        if(objResult.truncated||insResult.truncated)truncatedNote='Leitura truncada pelo limite de páginas; objetos além do limite não foram avaliados.';
      }catch(e){
        await recordRun(rule,null,{matched:false,error:cleanMetaError(e),note:'Métricas Meta indisponíveis; nenhuma ação foi tentada.'},{dedupeHourly:true});
        await touchRule(rule,0,account.name);summary.errors++;continue;
      }
      let scoped;
      // "Todos os ativos" + ação Ativar precisa enxergar os pausados, senão nunca ativa nada.
      if(rule.scope==='all_active')scoped=objects.filter(o=>o.status==='ACTIVE'||(rule.action.type==='activate'&&o.status==='PAUSED'));
      else{
        scoped=objects.filter(o=>rule.objectIds.includes(String(o.id)));
        for(const missingId of rule.objectIds.filter(id=>!scoped.some(o=>String(o.id)===id))){
          await recordRun(rule,{id:missingId,name:rule.objectNames[missingId]||missingId},
            {matched:false,error:'Objeto não encontrado nesta conta da Meta (pode ter sido excluído).',note:'Confira a seleção da regra.'},{dedupeHourly:true});
          summary.errors++;
        }
      }
      if(scoped.length>500){truncatedNote=[truncatedNote,'Escopo com '+scoped.length+' objetos: avaliados os primeiros 500 nesta rodada.'].filter(Boolean).join(' ');scoped=scoped.slice(0,500);}
      const needsReal=rule.conditions.some(c=>REAL_METRICS.has(c.metric));
      let salesData=null,adsetByAd=null,finance=null;
      if(needsReal){
        [salesData,finance]=await Promise.all([getSales(range),getFinance()]);
        if(rule.level==='adset')adsetByAd=await getAdsetByAd(rule.accountId);
      }
      let changedCount=0;
      for(const object of scoped){
        const objective=rule.level==='campaign'?object.objective:objectives.get(String(object.campaign_id));
        const meta=computeMetaMetrics(insightsById.get(String(object.id))||null,objective);
        const metrics={...meta.metrics};
        const notes={...meta.notes};
        if(needsReal){
          let real;
          if(salesData.unavailable)real={metrics:Object.fromEntries([...REAL_METRICS].map(m=>[m,null])),note:'Vendas reais ainda não recebidas no Verdefy; condição real não dispara.'};
          else if(salesData.truncated)real={metrics:Object.fromEntries([...REAL_METRICS].map(m=>[m,null])),note:'Vendas demais na janela para atribuir com segurança; condição real não dispara.'};
          else{
            const own=salesData.sales.filter(s=>saleBelongsTo(s,rule.level,object,adsetByAd));
            real=computeRealMetrics(own,{spend:meta.metrics.spend,taxPercent:metaRate(finance.rules,rule.accountId),financeRules:finance.rules,gatewayFees:finance.fees});
            const extra=[];
            if(salesData.unconverted)extra.push(salesData.unconverted+' venda(s) em outra moeda sem cotação ficaram fora das métricas reais.');
            if(rule.level==='adset'&&!adsetByAd)extra.push('Lista de anúncios indisponível: venda de conjunto só pelo ID do conjunto (utm_medium/utm_term).');
            if(extra.length)real.note=[real.note,...extra].filter(Boolean).join(' ');
          }
          Object.assign(metrics,real.metrics);
          const currencyNote=currency!=='BRL'?'Valores reais em BRL; gasto da conta em '+currency+' entrou pelo número, sem conversão de moeda.':null;
          for(const m of REAL_METRICS)notes[m]=[real.note,currencyNote].filter(Boolean).join(' ')||null;
        }
        const {matched,conditionValues}=evaluateConditions(rule.conditions,metrics,notes,currency);
        if(!matched){
          await recordRun(rule,object,{matched:false,conditionValues,note:truncatedNote},{dedupeHourly:true});
          continue;
        }
        summary.matched++;
        const lastChanged=await db.prepare('SELECT checked_at FROM ad_rule_runs WHERE rule_id=? AND object_id=? AND changed=1 ORDER BY checked_at DESC LIMIT 1').bind(rule.id,object.id).first();
        if(lastChanged&&now-lastChanged.checked_at<rule.cooldownHours*3600000){
          await recordRun(rule,object,{matched:true,conditionValues,note:'Condições atendidas, mas em cooldown até '+new Date(lastChanged.checked_at+rule.cooldownHours*3600000).toISOString()+'.'},{dedupeHourly:true});
          continue;
        }
        const action=rule.action;
        const pushNotice=async(detail)=>{
          if(!env.WEB_PUSH_VAPID)return 'Push não configurado (WEB_PUSH_VAPID ausente).';
          try{
            const queued=await queuePush(db,{title:'Regra "'+rule.name+'" agiu',body:'A regra '+(ACTION_LABELS[action.type]||'agiu em')+' '+(object.name||object.id)+(detail?' ('+detail+')':'')+'.'},'ad-rule:'+crypto.randomUUID(),now);
            return queued?'Push enfileirado para '+queued+' aparelho(s).':'Nenhum aparelho com push ativado.';
          }catch(e){return 'Push falhou: '+cleanMetaError(e);}
        };
        if(action.type==='notify'){
          const note=await pushNotice(null);
          const failed=note.startsWith('Push falhou');
          await recordRun(rule,object,{matched:true,changed:!failed,conditionValues,error:failed?note:null,note:failed?null:note});
          if(failed)summary.errors++;else{changedCount++;summary.changed++;}
          continue;
        }
        if(action.type==='pause'||action.type==='activate'){
          const wanted=action.type==='pause'?'PAUSED':'ACTIVE';
          if(object.status===wanted){
            await recordRun(rule,object,{matched:true,conditionValues,before:object.status,after:object.status,note:'Objeto já está '+(wanted==='PAUSED'?'pausado':'ativo')+'; nada a fazer.'},{dedupeHourly:true});
            continue;
          }
          if(!state.canManage){
            await recordRun(rule,object,{matched:true,conditionValues,before:object.status,error:state.reason||'Sem permissão ads_management.',note:'Ação de escrita não tentada sem ads_management.'});
            summary.errors++;continue;
          }
          const bucket=Math.floor(now/(rule.cooldownHours*3600000));
          const operationId='rule-'+(await sha256Hex([rule.id,object.id,'status',object.status,wanted,bucket].join('|'))).slice(0,48);
          const result=await execute(env,async()=>state,{accountId:rule.accountId,campaignId:object.campaign_id||object.id,targetId:object.id,level:rule.level,field:'status',value:wanted,expected:object.status,confirmed:true,operationId},{fetchImpl:opts.fetchImpl,actor:'ad-rule:'+rule.id,state});
          if(result.ok){
            let note='Status confirmado na Meta.';
            if(rule.notify)note+=' '+await pushNotice(wanted);
            await recordRun(rule,object,{matched:true,changed:true,conditionValues,before:object.status,after:wanted,note});
            changedCount++;summary.changed++;
          }else{
            await recordRun(rule,object,{matched:true,conditionValues,before:object.status,error:result.message,note:'Escrita não confirmada; a regra não repete mutação incerta.'});
            summary.errors++;
          }
          continue;
        }
        // Ações de orçamento
        if(rule.level==='ad'){
          await recordRun(rule,object,{matched:true,conditionValues,error:'Anúncio não tem orçamento próprio; use uma regra de campanha ou conjunto.',note:'Erro de configuração da regra.'},{dedupeHourly:true});
          summary.errors++;continue;
        }
        const field=action.type.includes('_daily_')?'daily_budget':'lifetime_budget';
        const currentMinor=Number(object[field]);
        const target=budgetTarget(action,Number.isSafeInteger(currentMinor)?currentMinor:0,divisor);
        const fmt=minor=>(minor/divisor).toFixed(2)+' '+currency;
        if(target.error){
          await recordRun(rule,object,{matched:true,conditionValues,error:target.error,note:'Erro de configuração/orçamento do objeto.'},{dedupeHourly:true});
          summary.errors++;continue;
        }
        if(target.unchanged){
          await recordRun(rule,object,{matched:true,conditionValues,before:fmt(currentMinor),after:fmt(currentMinor),note:target.note},{dedupeHourly:true});
          continue;
        }
        if(!state.canManage){
          await recordRun(rule,object,{matched:true,conditionValues,before:fmt(currentMinor),error:state.reason||'Sem permissão ads_management.',note:'Ação de escrita não tentada sem ads_management.'});
          summary.errors++;continue;
        }
        const bucket=Math.floor(now/(rule.cooldownHours*3600000));
        const operationId='rule-'+(await sha256Hex([rule.id,object.id,field,currentMinor,target.valueMinor,bucket].join('|'))).slice(0,48);
        const result=await execute(env,async()=>state,{accountId:rule.accountId,campaignId:object.campaign_id||object.id,targetId:object.id,level:rule.level,field,value:target.valueMinor,expected:String(currentMinor),confirmed:true,operationId},{fetchImpl:opts.fetchImpl,actor:'ad-rule:'+rule.id,state});
        if(result.ok){
          let note=['Orçamento confirmado na Meta.',target.note].filter(Boolean).join(' ');
          if(rule.notify)note+=' '+await pushNotice(fmt(currentMinor)+' → '+fmt(target.valueMinor)+' '+currency);
          await recordRun(rule,object,{matched:true,changed:true,conditionValues,before:fmt(currentMinor),after:fmt(target.valueMinor),note});
          changedCount++;summary.changed++;
        }else{
          await recordRun(rule,object,{matched:true,conditionValues,before:fmt(currentMinor),error:result.message,note:'Escrita não confirmada; a regra não repete mutação incerta.'});
          summary.errors++;
        }
      }
      await touchRule(rule,changedCount,account.name);
    }
    return summary;
  }finally{
    await db.prepare('UPDATE ad_rule_engine_lock SET locked_until=0 WHERE id=1 AND token=?').bind(lockToken).run().catch(()=>{});
  }
}
