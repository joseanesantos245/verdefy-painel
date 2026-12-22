import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {validateRuleInput,evaluateConditions,compareCondition,budgetTarget,scheduleAllows,windowRange,
  computeMetaMetrics,computeRealMetrics,adRulesApi,runAdRules,initAdRules} from '../services/meta/src/ad-rules.js';
import {executeCampaignUpdate} from '../services/meta/src/central-campaigns.js';
import entry from '../services/meta/entry.js';
import {centralMeta} from '../services/meta/src/central-meta.js';

// Segunda-feira 2026-12-21 12:00 em America/Sao_Paulo (UTC-3).
const NOW=Date.parse('2026-12-21T15:00:00Z');

class FakeD1{
  constructor(){this.db=new DatabaseSync(':memory:');}
  prepare(sql){
    const db=this.db;
    return {args:[],bind(...args){this.args=args;return this;},
      async run(){const r=db.prepare(sql).run(...this.args);return {meta:{changes:Number(r.changes)}};},
      async first(){return db.prepare(sql).get(...this.args);},
      async all(){return {results:db.prepare(sql).all(...this.args)};}};
  }
  async batch(statements){const out=[];for(const s of statements)out.push(await s.run());return out;}
}

function setup({manage=true,currency='BRL',timezone='America/Sao_Paulo'}={}){
  const central=new FakeD1(),meta=new FakeD1();
  const state={
    account:{id:'act_987654',name:'Conta Teste',currency,timezone_name:timezone,account_status:1},
    campaigns:[
      {id:'123456',name:'Campanha A',account_id:'987654',status:'ACTIVE',effective_status:'ACTIVE',daily_budget:'5000',objective:'OUTCOME_SALES'},
      {id:'123457',name:'Campanha Pausada',account_id:'987654',status:'PAUSED',effective_status:'PAUSED',daily_budget:'5000',objective:'OUTCOME_SALES'},
    ],
    adsets:[{id:'234567',name:'Conjunto A',account_id:'987654',campaign_id:'123456',status:'ACTIVE',effective_status:'ACTIVE',daily_budget:'3000'}],
    ads:[{id:'345678',name:'Anúncio A',account_id:'987654',campaign_id:'123456',adset_id:'234567',status:'ACTIVE',effective_status:'ACTIVE'}],
    insights:{
      campaign:[{campaign_id:'123456',spend:'80.00',impressions:'10000',reach:'8000',frequency:'1.25',clicks:'200',inline_link_clicks:'100',
        actions:[{action_type:'offsite_conversion.fb_pixel_purchase',value:'2'}],
        action_values:[{action_type:'offsite_conversion.fb_pixel_purchase',value:'160'}]}],
      adset:[{adset_id:'234567',spend:'80.00',impressions:'10000',reach:'8000',clicks:'200',inline_link_clicks:'100',actions:[],action_values:[]}],
      ad:[{ad_id:'345678',spend:'80.00',impressions:'10000',reach:'8000',clicks:'200',inline_link_clicks:'100',actions:[],action_values:[]}],
    },
  };
  const writes=[];
  const fetchImpl=async(url,options={})=>{
    const parts=new URL(url).pathname.split('/').filter(Boolean); // [v26.0, ...]
    const path=parts.slice(1).join('/');
    if(path==='me/permissions')return Response.json({data:manage?[{permission:'ads_management',status:'granted'}]:[{permission:'ads_read',status:'granted'}]});
    if(path==='act_987654')return Response.json(state.account);
    const listMatch=path.match(/^act_987654\/(campaigns|adsets|ads|insights)$/);
    if(listMatch){
      if(listMatch[1]==='insights'){
        const level=new URL(url).searchParams.get('level');
        return Response.json({data:state.insights[level]||[]});
      }
      return Response.json({data:state[listMatch[1]]});
    }
    const object=[...state.campaigns,...state.adsets,...state.ads].find(o=>o.id===path);
    if(object){
      if(options.method==='POST'){const body=Object.fromEntries(options.body);writes.push({id:path,...body});Object.assign(object,body);return Response.json({success:true});}
      return Response.json(object);
    }
    return Response.json({error:{code:100,message:'unknown path '+path}},{status:400});
  };
  const env={CENTRAL_DB:central,DB:meta,CENTRAL_ADMIN_EMAIL:'admin@example.invalid',WEB_PUSH_VAPID:'fake-vapid'};
  const connection=async()=>({token:'fake-token',source:'general'});
  return {central,meta,state,writes,fetchImpl,env,connection};
}
const ruleInput=(over={})=>({
  name:'Pausar gastão',accountId:'987654',accountName:'Conta Teste',level:'campaign',scope:'all_active',
  objectIds:[],objectNames:{},window:'today',
  conditions:[{metric:'spend',op:'>',value:50,value2:null}],
  action:{type:'pause',amount:null,amountType:null,cap:null,floor:null},
  cooldownHours:24,schedule:{mode:'always',slots:{}},notify:false,...over,
});
async function createRule(s,input=ruleInput(),{enable=true}={}){
  const created=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rule:input})}),s.env,s.connection,{fetchImpl:s.fetchImpl,now:NOW});
  assert.equal(created.status,200,await created.clone().text());
  const {rule}=await created.json();
  if(enable){
    const toggled=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/'+rule.id+'/toggle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:true})}),s.env,s.connection,{fetchImpl:s.fetchImpl,now:NOW});
    assert.equal(toggled.status,200);
    return (await toggled.json()).rule;
  }
  return rule;
}
const runsOf=s=>s.central.db.prepare('SELECT * FROM ad_rule_runs ORDER BY checked_at,id').all();
const runEngine=(s,now=NOW)=>runAdRules(s.env,s.connection,{now,fetchImpl:s.fetchImpl});

test('validação completa do RuleInput',()=>{
  assert.equal(validateRuleInput(ruleInput()).name,'Pausar gastão');
  for(const bad of [
    ruleInput({name:' '}),ruleInput({accountId:'abc'}),ruleInput({level:'account'}),
    ruleInput({scope:'specific',objectIds:[]}),ruleInput({window:'last_90d'}),
    ruleInput({conditions:[]}),ruleInput({conditions:[{metric:'lucro',op:'>',value:1}]}),
    ruleInput({conditions:[{metric:'spend',op:'~',value:1}]}),
    ruleInput({conditions:[{metric:'spend',op:'>',value:'abc'}]}),
    ruleInput({conditions:[{metric:'spend',op:'between',value:10,value2:5}]}),
    ruleInput({action:{type:'delete'}}),
    ruleInput({action:{type:'budget_daily_inc',amount:0,amountType:'percent'}}),
    ruleInput({action:{type:'budget_daily_inc',amount:10,amountType:'percent',cap:40,floor:50}}),
    ruleInput({action:{type:'budget_daily_dec',amount:150,amountType:'percent'}}),
    ruleInput({cooldownHours:2}),
    ruleInput({schedule:{mode:'custom',slots:{}}}),
    ruleInput({schedule:{mode:'custom',slots:{'1':[24]}}}),
    ruleInput({schedule:{mode:'custom',slots:{'7':[10]}}}),
  ])assert.throws(()=>validateRuleInput(bad));
  const ok=validateRuleInput(ruleInput({accountId:'act_987654',scope:'specific',objectIds:['123456','123456'],objectNames:{'123456':'Campanha A','999999':'fora'}}));
  assert.equal(ok.accountId,'987654');assert.deepEqual(ok.objectIds,['123456']);assert.deepEqual(ok.objectNames,{'123456':'Campanha A'});
});

test('condições: todos os operadores, between e sem dado',()=>{
  for(const [actual,op,value,value2,expected] of [
    [10,'>',5,null,true],[10,'>',10,null,false],[10,'<',20,null,true],[10,'>=',10,null,true],
    [10,'<=',9,null,false],[10,'=',10,null,true],[10,'!=',10,null,false],
    [10,'between',10,20,true],[10,'between',11,20,false],[null,'>',0,null,false],[null,'=',0,null,false],
  ])assert.equal(compareCondition(actual,op,value,value2),expected,`${actual} ${op} ${value}`);
  const {matched,conditionValues}=evaluateConditions(
    [{metric:'spend',op:'>',value:50,value2:null},{metric:'real_profit',op:'<',value:0,value2:null}],
    {spend:80,real_profit:null},{real_profit:'Sem venda real atribuída.'});
  assert.equal(matched,false);
  assert.equal(conditionValues[0].passed,true);
  assert.equal(conditionValues[1].actual,null);
  assert.match(conditionValues[1].note,/Sem venda real/);
});

test('orçamento: percentual, valor, teto/piso e já no teto',()=>{
  assert.deepEqual(budgetTarget({type:'budget_daily_inc',amount:20,amountType:'percent',cap:null,floor:null},5000),{valueMinor:6000,unchanged:false,note:null});
  const clamped=budgetTarget({type:'budget_daily_inc',amount:20,amountType:'percent',cap:55,floor:null},5000);
  assert.equal(clamped.valueMinor,5500);assert.match(clamped.note,/teto/);
  assert.equal(budgetTarget({type:'budget_daily_inc',amount:20,amountType:'percent',cap:55,floor:null},5500).unchanged,true);
  assert.equal(budgetTarget({type:'budget_daily_dec',amount:10,amountType:'value',cap:null,floor:45},5000).valueMinor,4500);
  assert.equal(budgetTarget({type:'budget_daily_dec',amount:10,amountType:'value',cap:null,floor:50},5000).unchanged,true);
  assert.equal(budgetTarget({type:'budget_daily_set',amount:70,amountType:'value',cap:60,floor:null},5000).valueMinor,6000);
  assert.ok(budgetTarget({type:'budget_daily_inc',amount:10,amountType:'percent'},0).error);
});

test('schedule e janela no fuso da conta',()=>{
  assert.equal(scheduleAllows({mode:'always',slots:{}},NOW,'America/Sao_Paulo'),true);
  assert.equal(scheduleAllows({mode:'custom',slots:{'1':[12]}},NOW,'America/Sao_Paulo'),true); // segunda 12h
  assert.equal(scheduleAllows({mode:'custom',slots:{'1':[13]}},NOW,'America/Sao_Paulo'),false);
  assert.equal(scheduleAllows({mode:'custom',slots:{'0':[12]}},NOW,'America/Sao_Paulo'),false);
  assert.equal(scheduleAllows({mode:'custom',slots:{'1':[15]}},NOW,'UTC'),true); // 15h UTC
  assert.deepEqual(windowRange('today',NOW,'America/Sao_Paulo'),{since:'2026-12-21',until:'2026-12-21',startMs:Date.parse('2026-12-21T03:00:00Z'),endMs:Date.parse('2026-12-22T03:00:00Z'),lifetime:false});
  assert.equal(windowRange('yesterday',NOW,'America/Sao_Paulo').since,'2026-12-20');
  assert.equal(windowRange('day_before',NOW,'America/Sao_Paulo').since,'2026-12-19');
  assert.equal(windowRange('last_7d',NOW,'America/Sao_Paulo').since,'2026-12-15');
  assert.equal(windowRange('lifetime',NOW,'America/Sao_Paulo').startMs,0);
});

test('métricas Meta derivadas e reais com taxa/imposto',()=>{
  const {metrics}=computeMetaMetrics({spend:'80',impressions:'10000',reach:'8000',clicks:'200',inline_link_clicks:'100',
    actions:[{action_type:'purchase',value:'2'}],action_values:[{action_type:'purchase',value:'160'}]},'OUTCOME_SALES');
  assert.equal(metrics.ctr_link,1);assert.equal(metrics.cpc,0.8);assert.equal(metrics.cpm,8);
  assert.equal(metrics.purchases,2);assert.equal(metrics.cost_per_purchase,40);
  assert.equal(metrics.purchase_roas,2);assert.equal(metrics.results,2);assert.equal(metrics.cost_per_result,40);
  const real=computeRealMetrics(
    [{amount:10000,netAmount:null,gateway:'codefy',paidAt:'2026-12-21T13:00:00Z',items:[]}],
    {spend:80,taxPercent:12,gatewayFees:[{gateway:'codefy',percent:10,fixed_cents:350}]});
  // líquido 10000-1000-350=8650; lucro 8650-8000-960=-310
  assert.equal(real.metrics.real_sales,1);
  assert.equal(real.metrics.real_revenue_gross,100);
  assert.equal(real.metrics.real_revenue_net,86.5);
  assert.equal(real.metrics.real_profit,-3.1);
  assert.equal(real.metrics.real_roi,1.25);
  assert.equal(computeRealMetrics([],{spend:80}).metrics.real_profit,null);
});

test('CRUD: nasce desligada, update não muda enabled, toggle, delete, canManage',async()=>{
  const s=setup();
  const rule=await createRule(s,{...ruleInput(),enabled:true},{enable:false});
  assert.equal(rule.enabled,false);
  let list=await (await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules'),s.env,s.connection,{fetchImpl:s.fetchImpl})).json();
  assert.equal(list.ok,true);assert.equal(list.canManage,true);assert.equal(list.permissionNote,null);assert.equal(list.rules.length,1);
  const put=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/'+rule.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rule:{...ruleInput({name:'Renomeada'}),enabled:true}})}),s.env,s.connection,{fetchImpl:s.fetchImpl,now:NOW});
  const updated=(await put.json()).rule;
  assert.equal(updated.name,'Renomeada');assert.equal(updated.enabled,false);
  const bad=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rule:ruleInput({cooldownHours:3})})}),s.env,s.connection,{fetchImpl:s.fetchImpl});
  assert.equal(bad.status,400);
  const del=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/'+rule.id,{method:'DELETE'}),s.env,s.connection,{fetchImpl:s.fetchImpl});
  assert.deepEqual(await del.json(),{ok:true});
  const missing=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/'+rule.id,{method:'DELETE'}),s.env,s.connection,{fetchImpl:s.fetchImpl});
  assert.equal(missing.status,404);
  const noPerm=setup({manage:false});
  list=await (await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules'),noPerm.env,noPerm.connection,{fetchImpl:noPerm.fetchImpl})).json();
  assert.equal(list.canManage,false);assert.match(list.permissionNote,/ads_management/);
});

test('motor pausa campanha ativa que atende, ignora pausada, registra e notifica',async()=>{
  const s=setup();
  await initAdRules(s.central);
  s.central.db.exec("CREATE TABLE IF NOT EXISTS push_devices(id TEXT PRIMARY KEY,body TEXT NOT NULL,created_at INTEGER NOT NULL);INSERT INTO push_devices VALUES('dev-1','{}',0)");
  const rule=await createRule(s,ruleInput({notify:true}));
  const summary=await runEngine(s);
  assert.equal(summary.changed,1);
  assert.deepEqual(s.writes,[{id:'123456',status:'PAUSED'}]);
  const runs=runsOf(s);
  assert.equal(runs.length,1); // campanha pausada fora do escopo all_active
  assert.equal(runs[0].matched,1);assert.equal(runs[0].changed,1);
  assert.equal(runs[0].before_value,'ACTIVE');assert.equal(runs[0].after_value,'PAUSED');
  assert.match(runs[0].note,/Push enfileirado/);
  const outbox=s.central.db.prepare('SELECT * FROM push_outbox').all();
  assert.equal(outbox.length,1);assert.match(JSON.parse(outbox[0].body).title,/Pausar gastão/);
  const stored=s.central.db.prepare('SELECT * FROM ad_rules WHERE id=?').get(rule.id);
  assert.equal(stored.run_count,1);assert.equal(stored.action_count,1);assert.equal(stored.last_run_at,NOW);assert.equal(stored.last_action_at,NOW);
});

test('regra desligada não age nem registra; schedule fora do horário pula',async()=>{
  const s=setup();
  await createRule(s,ruleInput(),{enable:false});
  let summary=await runEngine(s);
  assert.equal(summary.rules,0);assert.equal(s.writes.length,0);assert.equal(runsOf(s).length,0);
  const s2=setup();
  await createRule(s2,ruleInput({schedule:{mode:'custom',slots:{'2':[12]}}})); // terça; hoje é segunda
  summary=await runEngine(s2);
  assert.equal(summary.skippedSchedule,1);assert.equal(s2.writes.length,0);assert.equal(runsOf(s2).length,0);
});

test('cooldown impede repetir ação e dedupe limita run sem alteração',async()=>{
  const s=setup();
  await createRule(s);
  await runEngine(s);
  assert.equal(s.writes.length,1);
  s.state.campaigns[0].status='ACTIVE'; // reativada manualmente
  let summary=await runEngine(s,NOW+3600000);
  assert.equal(summary.changed,0);assert.equal(s.writes.length,1);
  let runs=runsOf(s);
  assert.equal(runs.length,2);assert.match(runs[1].note,/cooldown/);
  summary=await runEngine(s,NOW+2*3600000); // mesmo objeto, sem alteração, <1h do último run sem alteração? último foi há 1h exata
  runs=runsOf(s);
  assert.equal(s.writes.length,1);
  summary=await runEngine(s,NOW+25*3600000); // cooldown de 24h vencido
  assert.equal(summary.changed,1);assert.equal(s.writes.length,2);
});

test('sem ads_management não escreve, registra erro; notify age sem permissão',async()=>{
  const s=setup({manage:false});
  s.central.db.exec("CREATE TABLE IF NOT EXISTS push_devices(id TEXT PRIMARY KEY,body TEXT NOT NULL,created_at INTEGER NOT NULL);INSERT INTO push_devices VALUES('dev-1','{}',0)");
  await createRule(s);
  await createRule(s,ruleInput({name:'Só avisar',action:{type:'notify',amount:null,amountType:null,cap:null,floor:null}}));
  const summary=await runEngine(s);
  assert.equal(s.writes.length,0);
  assert.equal(summary.changed,1); // só o notify
  const runs=runsOf(s);
  const pauseRun=runs.find(r=>r.rule_name==='Pausar gastão');
  assert.equal(pauseRun.matched,1);assert.equal(pauseRun.changed,0);assert.match(pauseRun.error,/ads_management/);
  const notifyRun=runs.find(r=>r.rule_name==='Só avisar');
  assert.equal(notifyRun.changed,1);
  assert.equal(s.central.db.prepare('SELECT COUNT(*) AS n FROM push_outbox').get().n,1);
});

test('orçamento de conjunto específico com teto; já no teto não age',async()=>{
  const s=setup();
  delete s.state.campaigns[0].daily_budget; // orçamento no conjunto
  await createRule(s,ruleInput({
    name:'Escalar conjunto',level:'adset',scope:'specific',objectIds:['234567'],objectNames:{'234567':'Conjunto A'},
    conditions:[{metric:'spend',op:'>',value:50,value2:null}],
    action:{type:'budget_daily_inc',amount:50,amountType:'percent',cap:40,floor:null},
  }));
  let summary=await runEngine(s);
  assert.equal(summary.changed,1);
  assert.deepEqual(s.writes,[{id:'234567',daily_budget:'4000'}]); // 30 +50% = 45, teto 40
  let runs=runsOf(s);
  assert.equal(runs[0].before_value,'30.00 BRL');assert.equal(runs[0].after_value,'40.00 BRL');assert.match(runs[0].note,/teto/);
  summary=await runEngine(s,NOW+25*3600000);
  assert.equal(summary.changed,0);assert.equal(s.writes.length,1);
  runs=runsOf(s);
  assert.match(runs[runs.length-1].note,/Já está no teto/);
});

test('métrica real sem venda atribuída não dispara; com venda exata dispara',async()=>{
  const s=setup();
  s.central.db.exec('CREATE TABLE verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))');
  const insertSale=(orderId,tracking,amount=5000)=>{
    s.central.db.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?)')
      .run('loja',orderId,Date.parse('2026-12-21T13:00:00Z'),JSON.stringify({source:'loja',orderId,status:'paid',currency:'BRL',amount,netAmount:amount,gateway:'codefy',paidAt:'2026-12-21T13:00:00Z',items:[],tracking}));
  };
  insertSale('sem-id',{utm_campaign:'Campanha A'}); // só nome: nunca casa
  insertSale('outra',{utm_id:'999999'});
  await createRule(s,ruleInput({
    name:'Lucro real negativo',
    conditions:[{metric:'spend',op:'>',value:10,value2:null},{metric:'real_profit',op:'<',value:0,value2:null}],
  }));
  let summary=await runEngine(s);
  assert.equal(summary.changed,0);assert.equal(s.writes.length,0);
  let runs=runsOf(s);
  assert.equal(runs.length,1);assert.equal(runs[0].matched,0);
  const values=JSON.parse(runs[0].condition_values);
  assert.equal(values[1].actual,null);assert.match(values[1].note,/Sem venda real atribuída/);
  insertSale('certa',{utm_id:'123456',utm_campaign:'Campanha A|123456'});
  summary=await runEngine(s,NOW+3600000);
  assert.equal(summary.changed,1);
  assert.deepEqual(s.writes,[{id:'123456',status:'PAUSED'}]);
  runs=runsOf(s);
  const last=JSON.parse(runs[runs.length-1].condition_values);
  // lucro = 50 - 80 - 12% de 80 = -39.60
  assert.equal(last[1].actual,-39.6);assert.equal(last[1].passed,true);
});

test('idempotência: mesma operação não repete mutação',async()=>{
  const s=setup();
  const input={accountId:'987654',campaignId:'123456',targetId:'123456',level:'campaign',field:'daily_budget',value:6000,expected:'5000',confirmed:true,operationId:'rule-teste-idempotente-1'};
  const first=await executeCampaignUpdate(s.env,s.connection,input,{fetchImpl:s.fetchImpl});
  assert.equal(first.ok,true);
  const second=await executeCampaignUpdate(s.env,s.connection,{...input,expected:'6000',value:7000},{fetchImpl:s.fetchImpl});
  assert.equal(second.ok,false);assert.equal(second.status,409);assert.equal(second.code,'META_OPERATION_DUPLICATE');
  assert.equal(s.writes.length,1);
  const conflict=await executeCampaignUpdate(s.env,s.connection,{...input,operationId:'rule-teste-conflito-123',expected:'5000',value:7000},{fetchImpl:s.fetchImpl});
  assert.equal(conflict.status,409);assert.equal(conflict.code,'META_VALUE_CHANGED');
  assert.equal(s.writes.length,1);
});

test('runs: hideNoChange filtra sem alteração, mantém erro e mudança',async()=>{
  const s=setup({manage:false});
  await createRule(s,ruleInput({name:'Não atende',conditions:[{metric:'spend',op:'>',value:9999,value2:null}]}));
  await createRule(s); // atende, mas sem permissão -> erro
  await runEngine(s);
  const all=await (await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/runs?limit=100'),s.env,s.connection,{fetchImpl:s.fetchImpl})).json();
  assert.equal(all.runs.length,2);
  const filtered=await (await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/runs?limit=100&hideNoChange=1'),s.env,s.connection,{fetchImpl:s.fetchImpl})).json();
  assert.equal(filtered.runs.length,1);
  assert.equal(filtered.runs[0].ruleName,'Pausar gastão');
  assert.ok(filtered.runs[0].error);
  assert.equal(typeof filtered.runs[0].matched,'boolean');
  assert.ok(Array.isArray(filtered.runs[0].conditionValues));
});

test('entrada interna aceita métodos das regras e central exige autenticação',async()=>{
  const s=setup();
  // Sem sessão: PUT não é barrado como método (405), cai na autenticação (401).
  const put=await entry.fetch(new Request('https://meta.internal/api/central-meta/ad-rules/abc',{method:'PUT',headers:{'Content-Type':'application/json'},body:'{}'}),{...s.env,CENTRAL_ACCESS_AUD:'aud',CENTRAL_TEAM_DOMAIN:'fake.cloudflareaccess.com',CENTRAL_ADMIN_EMAIL:'admin@example.invalid'},{});
  assert.equal(put.status,401);
  const del=await entry.fetch(new Request('https://meta.internal/api/central-meta/ad-rules/abc',{method:'DELETE'}),{...s.env,CENTRAL_ACCESS_AUD:'aud',CENTRAL_TEAM_DOMAIN:'fake.cloudflareaccess.com',CENTRAL_ADMIN_EMAIL:'admin@example.invalid'},{});
  assert.equal(del.status,401);
  const other=await entry.fetch(new Request('https://meta.internal/api/central-meta/ads',{method:'PUT',headers:{'Content-Type':'application/json'},body:'{}'}),{},{});
  assert.equal(other.status,405);
  const direct=await centralMeta(new Request('https://meta.internal/api/central-meta/ad-rules'),{...s.env,CENTRAL_ACCESS_AUD:'aud',CENTRAL_TEAM_DOMAIN:'fake.cloudflareaccess.com',CENTRAL_ADMIN_EMAIL:'admin@example.invalid'},s.connection);
  assert.equal(direct.status,401);
});

test('simulação avalia sem agir, sem gravar run e sem escrever na Meta',async()=>{
  const s=setup();
  const res=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/simulate',
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rule:ruleInput()})}),
    s.env,s.connection,{fetchImpl:s.fetchImpl,now:NOW});
  assert.equal(res.status,200,await res.clone().text());
  const d=await res.json();
  assert.equal(d.simulated,true);
  assert.equal(d.evaluatedCount,1); // só a campanha ativa (all_active)
  assert.equal(d.matched.length,1);
  assert.equal(d.matched[0].name,'Campanha A');
  assert.equal(s.writes.length,0);
  assert.equal(runsOf(s).length,0);
  assert.equal(s.state.campaigns[0].status,'ACTIVE');
  // regra inválida na simulação devolve erro claro, sem agir
  const bad=await adRulesApi(new Request('https://meta.internal/api/central-meta/ad-rules/simulate',
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rule:ruleInput({level:'account'})})}),
    s.env,s.connection,{fetchImpl:s.fetchImpl,now:NOW});
  assert.equal(bad.status,400);
});

test('REGRESSÃO Wellington: anúncio USD gasto 6,00 e vendas reais = 0 pausa; com venda não; ROI sem venda não escala',async()=>{
  const mk=async()=>{
    const s=setup({currency:'USD'});
    s.state.insights.ad=[{ad_id:'345678',spend:'6.00',impressions:'1000',reach:'900',clicks:'20',inline_link_clicks:'10',actions:[],action_values:[]}];
    s.central.db.exec('CREATE TABLE verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))');
    return s;
  };
  const input=ruleInput({name:'Pausar sem venda',level:'ad',conditions:[
    {metric:'spend',op:'>',value:5.2,value2:null},
    {metric:'real_sales',op:'=',value:0,value2:null}]});
  // 0 vendas: pausa
  let s=await mk();await createRule(s,input);
  let summary=await runEngine(s);
  assert.equal(summary.changed,1);assert.deepEqual(s.writes,[{id:'345678',status:'PAUSED'}]);
  let values=JSON.parse(runsOf(s).at(-1).condition_values);
  assert.equal(values[0].actual,6);assert.equal(values[0].currency,'USD');
  assert.equal(values[1].actual,0);assert.equal(values[1].passed,true);
  // 1 venda atribuída ao anúncio: não pausa
  s=await mk();
  s.central.db.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?)').run('loja','v1',Date.parse('2026-12-21T13:00:00Z'),
    JSON.stringify({source:'loja',orderId:'v1',status:'paid',currency:'BRL',amount:4290,netAmount:4290,gateway:'codefy',items:[],tracking:{utm_id:'123456',utm_content:'Anúncio A|345678'}}));
  await createRule(s,input);
  summary=await runEngine(s);
  assert.equal(summary.changed,0);assert.equal(s.writes.length,0);
  values=JSON.parse(runsOf(s).at(-1).condition_values);
  assert.equal(values[1].actual,1);assert.equal(values[1].passed,false);
  // ROI real > 2 sem venda: nunca escala
  s=await mk();
  await createRule(s,ruleInput({name:'Escalar',level:'ad',conditions:[{metric:'real_roi',op:'>',value:2,value2:null}],
    action:{type:'notify',amount:null,amountType:null,cap:null,floor:null}}));
  summary=await runEngine(s);
  assert.equal(summary.changed,0);
  values=JSON.parse(runsOf(s).at(-1).condition_values);
  assert.equal(values[0].actual,null);assert.equal(values[0].passed,false);
  // unidade: zero de verdade
  const zero=computeRealMetrics([],{spend:6});
  assert.equal(zero.metrics.real_sales,0);assert.equal(zero.metrics.real_revenue_gross,0);
  assert.equal(zero.metrics.real_roi,null);assert.equal(zero.metrics.real_profit,null);
});

test('AUDITORIA: funil Meta zero de verdade (checkout=0 bate), CPA sem compra não dispara',()=>{
  const {metrics,notes}=computeMetaMetrics({spend:'42',impressions:'1000',reach:'800',clicks:'50',inline_link_clicks:'30',actions:[],action_values:[]},'OUTCOME_SALES');
  assert.equal(metrics.initiate_checkout,0);
  assert.equal(metrics.view_content,0);
  assert.equal(metrics.add_to_cart,0);
  assert.equal(metrics.page_views,0);
  assert.equal(metrics.purchases,0);
  assert.equal(metrics.cost_per_purchase,null);
  assert.match(notes.cost_per_purchase,/Compras \(Meta\) = 0/);
  const ev=evaluateConditions(
    [{metric:'spend',op:'>',value:30},{metric:'initiate_checkout',op:'=',value:0}],
    metrics,notes,'BRL');
  assert.equal(ev.matched,true);
  const withCheckout=computeMetaMetrics({spend:'42',actions:[{action_type:'offsite_conversion.fb_pixel_initiate_checkout',value:'3'}]},'OUTCOME_SALES');
  assert.equal(withCheckout.metrics.initiate_checkout,3);
});

test('AUDITORIA: ativar com escopo todos-ativos enxerga pausado e ativa',async()=>{
  const s=setup();
  await createRule(s,ruleInput({name:'Reativar',conditions:[{metric:'spend',op:'>=',value:0}],
    action:{type:'activate',amount:null,amountType:null,cap:null,floor:null}}));
  const summary=await runEngine(s);
  assert.equal(summary.changed,1);
  assert.equal(s.state.campaigns[1].status,'ACTIVE');
  assert.ok(s.writes.some(w=>w.id==='123457'&&w.status==='ACTIVE'));
});

test('AUDITORIA: validação orçamento em anúncio e redução de 100% rejeitados',()=>{
  assert.throws(()=>validateRuleInput(ruleInput({level:'ad',
    action:{type:'budget_daily_inc',amount:20,amountType:'percent',cap:null,floor:null}})),/Anúncio não tem orçamento/);
  assert.throws(()=>validateRuleInput(ruleInput(
    {action:{type:'budget_daily_dec',amount:100,amountType:'percent',cap:null,floor:null}})),/Pausar/);
});
