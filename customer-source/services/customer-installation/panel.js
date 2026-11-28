import {restoreDevice} from '../../dist/modules/remember-device.js';
import {columnSales} from '../../dist/modules/column-sales.js';
import {integrationTests} from '../../dist/modules/integration-tests.js';
import {readFinance,metaRate} from '../../dist/modules/finance-rules.js';
import {hourlyRange,hourlyProfit} from '../../dist/modules/hourly-profit.js';import {siteFunnel} from '../../dist/modules/site-funnel.js';import {breakdownReport} from '../../dist/modules/breakdown-report.js';import {expensesApi,readExpenses,withExpenses} from '../../dist/modules/expenses.js';
import {exchangeQuote,convertInsights} from '../../dist/modules/exchange.js';
import {pushSettings} from '../../dist/modules/push-settings.js';
import {sessionToken} from '../../dist/modules/app-session.js';
import {integrationSettings,initIntegrations} from '../../dist/modules/integration-settings.js';
import {loginGate} from '../../dist/modules/login.js';
import {storedSales} from '../../dist/modules/stored-sales.js';
import {feeSettings} from '../../dist/modules/fee-settings.js';
import {campaignReport} from '../../dist/modules/campaigns.js';
import {verifyAccess,accessToken} from '../../dist/modules/auth.js';
import {projects,period,selectData,summarize,campaignFor,matchesSelection} from '../../dist/modules/model.js';

export async function customerPanel(request,env){
const panelProjects=env.CUSTOMER_STORES.map(s=>({id:s.source,name:s.name,salesOnly:true}));
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function init(db){await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS campaign_projects(account_id TEXT NOT NULL,campaign_id TEXT NOT NULL,project_id TEXT NOT NULL,PRIMARY KEY(account_id,campaign_id))'),db.prepare('CREATE TABLE IF NOT EXISTS mapping_audit(id TEXT PRIMARY KEY,at INTEGER NOT NULL,actor TEXT NOT NULL,account_id TEXT NOT NULL,campaign_id TEXT NOT NULL,project_id TEXT)')]);}
const missingTable=e=>/no such table/i.test(String(e?.message||e));
async function readMappings(db){try{return await db.prepare('SELECT * FROM campaign_projects').all();}catch(e){if(!missingTable(e))throw e;await init(db);return db.prepare('SELECT * FROM campaign_projects').all();}}
async function source(request,project,path){const token=request.headers.get('Cf-Access-Jwt-Assertion');const r=await fetch(project.base+'/api/internal/central/'+path,{headers:{'Cf-Access-Jwt-Assertion':token},signal:AbortSignal.timeout(30000)});const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.message||'Não foi possível consultar '+project.name+'.');return data;}
async function productCatalogue(request){
 const result=await env.CENTRAL_DB.prepare("SELECT source,json_extract(i.value,'$.productId') AS id,json_extract(i.value,'$.title') AS name FROM verdefy_sales,json_each(body,'$.items') i WHERE length(json_extract(i.value,'$.productId'))>0 GROUP BY source,2,3 LIMIT 1000").all();
 const products=new Map();for(const row of result.results){const item=products.get(row.id)||{id:row.id,name:row.name||row.id,projects:[]};if(!item.projects.includes(row.source))item.projects.push(row.source);products.set(row.id,item);}return [...products.values()];
}
async function customerStoredSales(db,p){
 try{return await storedSales(db,p);}catch(error){if(error.message==='NO_SALES_SOURCE')return {orders:[],fees:[],allTimeRevenue:0,allTimePaid:0};throw error;}
}
async function metaSource(request,env,path){const r=await env.META_CONNECTOR.fetch(new Request('https://meta.internal/api/central-meta/'+path,{headers:{'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion'),...(new URL(request.url).searchParams.get('fresh')==='true'&&(!new URL(request.url).searchParams.get('phase')||new URL(request.url).searchParams.get('phase')==='summary'||path.split('?')[0]==='hourly')?{'X-Verdefy-Fresh':'1'}:{})}}));const d=await r.json();if(!r.ok){const e=Error('META_CONNECTOR_ERROR');e.metaStatus=r.status;e.publicMessage=d.message||'O conector Meta está indisponível (HTTP '+r.status+').';throw e;}return d;}
async function accounts(request,env){let prefs;try{prefs=await env.CENTRAL_DB.prepare('SELECT account_id FROM meta_account_preferences WHERE enabled=0').all();}catch(e){if(!missingTable(e))throw e;await initIntegrations(env.CENTRAL_DB);prefs=await env.CENTRAL_DB.prepare('SELECT account_id FROM meta_account_preferences WHERE enabled=0').all();}const disabled=new Set(prefs.results.map(r=>r.account_id));const data=await metaSource(request,env,'accounts');const rules=await readFinance(env.CENTRAL_DB);return data.data.map(a=>({...a,taxPercent:metaRate(rules,a.id.replace(/^act_/,'')),id:a.id.replace(/^act_/,''),enabled:!disabled.has(a.id.replace(/^act_/,'')),supported:['BRL','USD'].includes(a.currency)}));}
// Uma única leitura em lote para todas as contas: consultas por conta estouravam o limite de subrequests do Worker.
function batchAccount(row,list){const id=String(row.account_id||'').replace(/^act_/,'');return id||(list.length===1?list[0].id:'');}
async function campaignsFor(request,env,list){if(!list.length)return [];const data=await metaSource(request,env,'campaigns?'+new URLSearchParams({accounts:list.map(a=>a.id).join(',')}));return data.data.map(c=>({...c,account_id:batchAccount(c,list)}));}
async function getOrders(request,p){const data=await Promise.all(projects.map(async project=>{const orders=[],fees=[];let offset=0;for(let page=0;page<40;page++){const data=await source(request,project,'orders?'+new URLSearchParams({start:p.start,end:p.end,offset}));orders.push(...data.orders.map(o=>({...o,project:project.id})));fees.push(...data.redeliveries.map(r=>({...r,project:project.id})));if(data.next===null)return {orders,fees};offset=data.next;}throw Error('Mais de 10 mil pedidos por loja; reduza o período.');}));return {orders:data.flatMap(x=>x.orders),fees:data.flatMap(x=>x.fees)};}
function selectedFees(store,data,campaigns,filters){const eligibleIds=new Set(data.campaigns.map(c=>c.account_id+':'+c.id));return store.fees.filter(f=>{if(!matchesSelection(filters.project,f.project))return false;if(filters.products!=='all'&&!matchesSelection(filters.products,f.productId)&&!(f.parentProductIds||[]).some(id=>matchesSelection(filters.products,id)))return false;if(filters.account==='all'&&filters.campaign==='all'&&filters.business==='all')return true;const c=campaignFor(f,campaigns);return c&&eligibleIds.has(c.account_id+':'+c.id);});}
function salesPacket(p,filters,store,campaigns,mappings){
 const data=selectData(store.orders,[],campaigns,mappings,filters),fees=selectedFees(store,data,campaigns,filters);
 const stats=summarize(data.orders,[],false,fees);
 stats.allTimeRevenue=store.allTimeRevenue;stats.allTimePaid=store.allTimePaid;
 return {phase:'sales',period:p,filters,stats,orders:data.orders,projectResults:[],campaignReports:[],campaignCatalog:campaigns,metricInsights:[],unattributed:null,unmappedCampaigns:null,projects:panelProjects,salesUpdatedAt:Date.now(),meta:{available:false,pending:true,conversionAvailable:false,updatedAt:null,message:''}};
}
async function loadHourly(request,env,p,selected,campaigns,store,mappings,filters,exchange){
 hourlyRange(p,'America/Fortaleza');if(selected.some(a=>!['BRL','USD'].includes(a.currency)))throw Error('Conversão indisponível para a moeda da conta.');const times=[];
 let rows=[];if(selected.length){const ranges=selected.map(a=>{const range=hourlyRange(p,a.timezone_name);return a.id+':'+range.since+':'+range.until;}).join(','),d=await metaSource(request,env,'hourly?'+new URLSearchParams({ranges}));times.push(d.cache?.fetchedAt||Date.now());rows=d.data.map(r=>({...r,account_id:batchAccount(r,selected)}));}
 for(const r of rows)if(!campaigns.some(c=>c.account_id===r.account_id&&c.id===r.campaign_id))campaigns.push({id:r.campaign_id,account_id:r.account_id,name:r.campaign_id,status:'HISTORICAL'});
 const scoped=selectData(store.orders,rows,campaigns,mappings,filters);
 return {...hourlyProfit(scoped.orders,scoped.insights,selected,exchange,p),providerRows:rows.length,updatedAt:times.length?Math.min(...times):Date.now()};
}
async function handle(request,env){
 const restored=await restoreDevice(request,env);
 const result=await handleRequest(restored?.request||request,env);
 if(!restored)return result;
 const headers=new Headers(result.headers);headers.append('Set-Cookie',restored.cookie);headers.set('Cache-Control','no-store');
 return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
}
async function handleRequest(request,env){
  const url=new URL(request.url);
  if(!env.CENTRAL_DB)return response({message:'Banco central não configurado.'},503);
  if(request.method!=='GET'&&(request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json')))return response({message:'Origem inválida.'},403);
  if(url.pathname==='/api/push')return Response.json({publicKey:null},{headers:{'Cache-Control':'no-store'}});
  if(url.pathname==='/api/integrations'){
 if(request.method==='POST'){
  const action=await request.clone().json().catch(()=>null);
  if(action?.action==='credential'&&!env.CUSTOMER_STORES.some(s=>s.source===action.source))
    return response({message:'Cadastre a loja e gere sua credencial em Conectar loja.'},400);
 }
 return integrationSettings(request,env.CENTRAL_DB,()=>accounts(request,env),async id=>(await metaSource(request,env,'pixels?account='+id)).data,env.PUBLIC_RECEIVER);
}
  if(url.pathname==='/api/integration-tests'){await initIntegrations(env.CENTRAL_DB);return integrationTests(request,env.CENTRAL_DB);}
  if(url.pathname==='/api/fees')return feeSettings(request,env.CENTRAL_DB);
  if(url.pathname==='/api/expenses')return expensesApi(request,env.CENTRAL_DB);
  if(['/api/campaign-detail','/api/campaign-update','/api/permissions'].includes(url.pathname)){if(url.pathname==='/api/campaign-update'&&request.method!=='POST'||url.pathname!=='/api/campaign-update'&&request.method!=='GET')return response({message:'Método inválido.'},405);const body=request.method==='POST'?await request.text():undefined;if(body?.length>3000)return response({message:'Solicitação grande demais.'},413);return env.META_CONNECTOR.fetch(new Request('https://meta.internal/api/central-meta/'+url.pathname.slice(5)+url.search,{method:request.method,headers:{'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion'),'Content-Type':'application/json',Origin:env.PORTAL_ORIGIN},body}));}
  if(url.pathname==='/api/meta/pixels'&&request.method==='GET'){const id=url.searchParams.get('account');const list=await accounts(request,env);if(!list.some(a=>a.id===id))return response({message:'Conta nao autorizada.'},403);return response(await metaSource(request,env,'pixels?account='+encodeURIComponent(id)));}
  if(url.pathname==='/api/meta/accounts'&&request.method==='GET')return response({accounts:await accounts(request,env)});
  if(url.pathname==='/api/meta/explorer'&&request.method==='GET'){
    let p;try{p=period(new URLSearchParams({preset:'custom',since:url.searchParams.get('since')||'',until:url.searchParams.get('until')||'',explorer:'true'}));}catch(e){return response({message:e.message},400);}
    const list=await accounts(request,env);if(!list.some(a=>a.id===url.searchParams.get('account')&&a.enabled!==false))return response({message:'Conta nao selecionada em Integracoes ou nao autorizada.'},403);
    const report=await metaSource(request,env,'explorer'+url.search);let sales=[];let salesAvailable=true;try{sales=(await customerStoredSales(env.CENTRAL_DB,p)).orders;}catch{salesAvailable=false;}
    let exchange=null,conversionAvailable=true,conversionMessage='';try{if(report.account.currency!=='BRL')exchange=await exchangeQuote();}catch{conversionAvailable=false;conversionMessage='Cotação BCB indisponível; valores convertidos não foram estimados.';}
    const rate=report.account.currency==='BRL'?1:report.account.currency==='USD'?exchange?.rate:null;if(!rate)conversionAvailable=false;
    for(const row of report.rows){row.nativeCurrency=report.account.currency;row.budgetBRL=rate?(Number(row.daily_budget||row.lifetime_budget)||0)*rate:null;if(row.insights){try{row.insights=convertInsights([{...row.insights,account_id:url.searchParams.get('account')}],[{...report.account,taxPercent:list.find(a=>a.id===url.searchParams.get('account'))?.taxPercent,id:url.searchParams.get('account')}],exchange)[0];}catch{conversionAvailable=false;row.insights={...row.insights,spend:null};}}}
    const trackingId=v=>/^\d{5,30}$/.test(v||'')?v:String(v||'').match(/^.+\|(\d{5,30})$/)?.[1]||'';
    for(const row of report.rows){const selected=sales.filter(o=>{const t=o.attribution?.last||{};const campaign=t.utm_id?String(t.utm_id):trackingId(t.utm_campaign);if(report.level==='accounts')return row.campaignIds.includes(campaign);if(report.level==='campaigns')return campaign===row.id;if(report.level==='adsets')return (trackingId(t.utm_medium)===row.id||trackingId(t.utm_term)===row.id||(Array.isArray(row.adIds)&&row.adIds.includes(trackingId(t.utm_content))))&&(!campaign||campaign===row.campaign_id);return trackingId(t.utm_content)===row.id&&(!campaign||campaign===row.campaign_id);});Object.assign(row,salesAvailable?columnSales(selected):{units:null,productCosts:null});row.sales=salesAvailable?summarize(selected,conversionAvailable&&row.insights?[row.insights]:[],conversionAvailable&&report.insightsAvailable):null;}
    return response({...report,exchange,displayCurrency:'BRL',conversionAvailable,message:[report.message,conversionMessage].filter(Boolean).join(' '),salesAvailable,salesCurrency:'BRL'});
  }
  if(url.pathname==='/api/meta/status'&&request.method==='GET')return response(await metaSource(request,env,'status'));
  if(url.pathname==='/api/products'&&request.method==='GET')return response({products:await productCatalogue(request)});
  if(url.pathname==='/api/session')return response({email:env.ADMIN_EMAIL,projects:panelProjects,name:env.CUSTOMER_NAME});
  if(url.pathname==='/api/catalog'){
    const businessTask=metaSource(request,env,'businesses').then(d=>({data:d.data}),()=>({data:[],warning:'Exibindo as BMs identificadas nas contas autorizadas; a Meta não liberou a listagem completa de negócios.'}));
    const productTask=productCatalogue(request).then(products=>({products}),()=>({products:[],warning:'Catálogo indisponível. Não é possível escolher produtos neste momento.'}));
    const mappingTask=readMappings(env.CENTRAL_DB);
    let list=[];
    try{list=await accounts(request,env);}catch{list=[];}
    const enabledAccounts=list.filter(a=>a.enabled!==false);
    const campaignsTask=enabledAccounts.length?campaignsFor(request,env,enabledAccounts).catch(()=>[]):Promise.resolve([]);
    const [campaigns,mapping,businessResult,productResult]=await Promise.all([campaignsTask,mappingTask,businessTask,productTask]);
    const businesses=businessResult.data;for(const a of list)if(a.business&&!businesses.some(b=>b.id===a.business.id))businesses.push(a.business);
    return response({accounts:list,businesses,businessWarning:businessResult.warning||'',campaigns,mappings:mapping.results,projects:panelProjects,connection:{connected:Boolean(env.CUSTOMER_META_CONNECTED&&list.length)},products:productResult.products,productWarning:productResult.warning||''});
  }
  if(url.pathname==='/api/mapping'&&request.method==='POST'){
    await init(env.CENTRAL_DB);
    const raw=await request.text();if(raw.length>1000)return response({message:'Solicitação grande demais.'},413);const data=JSON.parse(raw),{accountId,campaignId,projectId}=data;
    if(!/^\d{5,30}$/.test(accountId||'')||!/^\d{5,30}$/.test(campaignId||'')||projectId!==''&&!panelProjects.some(p=>p.id===projectId))return response({message:'Vínculo inválido.'},400);
    const list=(await accounts(request,env).catch(()=>[])).filter(a=>a.id===accountId&&a.supported);if(!list.length||!(await campaignsFor(request,env,list).catch(()=>[])).some(c=>c.id===campaignId))return response({message:'Campanha não acessível nesta conta.'},403);
    const statement=projectId?env.CENTRAL_DB.prepare('INSERT INTO campaign_projects VALUES(?,?,?) ON CONFLICT(account_id,campaign_id) DO UPDATE SET project_id=excluded.project_id').bind(accountId,campaignId,projectId):env.CENTRAL_DB.prepare('DELETE FROM campaign_projects WHERE account_id=? AND campaign_id=?').bind(accountId,campaignId);
    await env.CENTRAL_DB.batch([statement,env.CENTRAL_DB.prepare('INSERT INTO mapping_audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),Date.now(),env.ADMIN_EMAIL,accountId,campaignId,projectId)]);return response({ok:true});
  }
  const operation=url.pathname.match(/^\/api\/store\/(001|002)\/orders\/([\w-]{1,80})(\/(route|attempt|email))?$/);
  if(operation){const project=projects.find(p=>p.id===operation[1]),suffix='actions/orders/'+operation[2]+(operation[3]||'');if(!['GET','POST'].includes(request.method))return response({message:'Método inválido.'},405);const body=request.method==='POST'?await request.text():undefined;if(body&&body.length>10000)return response({message:'Solicitação grande demais.'},413);const r=await fetch(project.base+'/api/internal/central/'+suffix,{method:request.method,headers:{'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion'),'Content-Type':'application/json'},body,signal:AbortSignal.timeout(30000)});return response(await r.json(),r.status);}
  if(url.pathname==='/api/dashboard'&&request.method==='GET'){

    let p;try{p=period(url.searchParams);}catch(e){return response({message:e.message},400);}
    const filters={business:url.searchParams.get('business')||'all',account:url.searchParams.get('account')||'all',campaign:url.searchParams.has('campaign')?url.searchParams.get('campaign'):'all',project:url.searchParams.has('project')?url.searchParams.get('project'):'all',products:url.searchParams.has('products')?url.searchParams.get('products'):'all'};
    if(filters.account!=='all'&&!/^\d{5,30}$/.test(filters.account)||filters.campaign!=='all'&&filters.campaign!==''&&(filters.campaign.split(',').length>100||filters.campaign.split(',').some(id=>!/^\d{5,30}$/.test(id)))||filters.project!=='all'&&filters.project!==''&&filters.project.split(',').some(id=>!panelProjects.some(p=>p.id===id)))return response({message:'Filtro inválido.'},400);
    if(filters.products!=='all'&&filters.products!==''&&(filters.products.split(',').length>100||filters.products.split(',').some(id=>!/^[-a-zA-Z0-9]{1,80}$/.test(id))))return response({message:'Produto inválido.'},400);
    const phase=url.searchParams.get('phase')||'summary';if(!['sales','summary','hourly','breakdown'].includes(phase))return response({message:'Etapa inválida.'},400);
    if(phase==='sales'&&filters.account==='all'&&filters.business==='all'&&filters.campaign==='all'){
      const store=await(projects.length?getOrders(request,p):customerStoredSales(env.CENTRAL_DB,p));
      return response(salesPacket(p,filters,store,[],[]));
    }
    let list=[];let metaFetchError=null;
    try{list=await accounts(request,env);}catch(e){metaFetchError=e;list=[];}
    const selected=list.filter(a=>a.enabled!==false&&(filters.account==='all'||a.id===filters.account)&&(filters.business==='all'||(a.business?.id||'none')===filters.business));
    if(filters.account!=='all'&&!selected.length)return response({message:'Conta não autorizada ou desativada em Integrações.'},400);
    const insightTimes=[],insightHits=[];
    const insightTask=(phase==='summary'&&selected.length&&!metaFetchError)?(async()=>{const q=new URLSearchParams({accounts:selected.map(a=>a.id).join(','),...(p.preset==='maximum'?{maximum:'true'}:{since:p.since,until:p.until})}),d=await metaSource(request,env,'insights?'+q);insightTimes.push(d.cache?.fetchedAt||Date.now());insightHits.push(Boolean(d.cache?.hit));return d.data.map(r=>({...r,account_id:batchAccount(r,selected)}));})().then(rows=>({rows}),error=>({rows:[],error})):Promise.resolve({rows:[],error:metaFetchError});
    const exchangeTask=phase!=='sales'&&selected.some(a=>a.currency==='USD')?exchangeQuote().then(quote=>({quote}),()=>({failed:true})):Promise.resolve({quote:null});
    const campaignsTask=selected.length?campaignsFor(request,env,selected).catch(()=>[]):Promise.resolve([]);
    let [campaigns,store,mapping,insightResult,exchangeResult]=await Promise.all([campaignsTask,projects.length?getOrders(request,p):customerStoredSales(env.CENTRAL_DB,p),readMappings(env.CENTRAL_DB),insightTask,exchangeTask]);
    if(phase==='sales')return response(salesPacket(p,filters,store,campaigns,mapping.results));
    if(phase==='breakdown'){
      const by=url.searchParams.get('by');if(!['ad','placement'].includes(by))return response({message:'Agrupamento inválido.'},400);
      try{
        if(p.preset==='maximum'||!p.since||!p.until)throw Error('Escolha um período com datas (ex.: Hoje, 7 dias, 30 dias) para o relatório por criativo/posicionamento.');
        if(exchangeResult.failed)throw Error('Cotação indisponível: o gasto em reais não foi estimado.');
        const parts=await Promise.all(selected.map(a=>metaSource(request,env,'breakdown?'+new URLSearchParams({account:a.id,by,since:p.since,until:p.until})).then(d=>d.data.map(r=>({...r,account_id:a.id})))));
        const rows=parts.flat();for(const r of rows)if(r.campaign_id&&!campaigns.some(c=>c.account_id===r.account_id&&c.id===r.campaign_id))campaigns.push({id:r.campaign_id,account_id:r.account_id,name:r.campaign_id,status:'HISTORICAL'});
        const scoped=selectData(store.orders,rows,campaigns,mapping.results,filters);
        const converted=convertInsights(scoped.insights,selected,exchangeResult.quote);
        return response({phase,by,period:p,filters,rows:breakdownReport(by,scoped.orders,converted,true)});
      }catch(e){return response({phase,by,period:p,filters,rows:[],message:e.publicMessage||e.message},200);}
    }
    if(phase==='hourly'){try{if(exchangeResult.failed)throw Error('Cotação indisponível para o lucro por hora.');const hourly=await loadHourly(request,env,p,selected,campaigns,store,mapping.results,filters,exchangeResult.quote);return response({phase,period:p,filters,hourly});}catch(e){return response({phase,period:p,filters,hourly:{available:false,message:e.publicMessage||e.message}});}}
    let available=Boolean(env.CUSTOMER_META_CONNECTED&&!insightResult.error&&selected.length),metaMessage=insightResult.error?.publicMessage||insightResult.error?.message||(available?'':'Facebook desconectado ou em atualização.'),insights=insightResult.rows||[];
    for(const r of insights)if(!campaigns.some(c=>c.account_id===r.account_id&&c.id===r.campaign_id))campaigns.push({id:r.campaign_id,account_id:r.account_id,name:r.campaign_name||r.campaign_id,status:'HISTORICAL'});
    const data=selectData(store.orders,insights,campaigns,mapping.results,filters);
    const eligibleIds=new Set(data.campaigns.map(c=>c.account_id+':'+c.id));
    const fees=selectedFees(store,data,campaigns,filters);
    const spendByCurrency={};for(const r of data.insights){const currency=selected.find(a=>a.id===r.account_id)?.currency;if(currency)spendByCurrency[currency]=(spendByCurrency[currency]||0)+Number(r.spend||0);}
    let exchange=null,conversionAvailable=true,conversionMessage='';
    try{if(exchangeResult.failed)throw Error('Cotação indisponível.');exchange=exchangeResult.quote;data.insights=convertInsights(data.insights,selected,exchange);}catch{conversionAvailable=false;conversionMessage='Cotação indisponível: gasto em reais, lucro e retorno aguardam conversão. Nenhum câmbio foi inventado.';}
    const financialAvailable=available&&conversionAvailable;
    let hourly;
    if(url.searchParams.get('hourly')==='true'){
      try{if(!financialAvailable)throw Error(conversionMessage||metaMessage||'Gasto indisponível.');hourly=await loadHourly(request,env,p,selected,campaigns,store,mapping.results,filters,exchange);if(!hourly.providerRows&&Object.values(spendByCurrency).some(v=>v>0))throw Error('A Meta ainda não retornou o detalhamento horário deste gasto.');}
      catch(e){hourly={available:false,message:e.publicMessage||e.message};}
    }


    const site=await siteFunnel(env.CENTRAL_DB,p,filters,data.campaigns);
    const stats=summarize(data.orders,data.insights,financialAvailable,fees,available);
    stats.allTimeRevenue=store.allTimeRevenue;stats.allTimePaid=store.allTimePaid;
    const projectResults=panelProjects.filter(p=>matchesSelection(filters.project,p.id)).map(project=>({project:project.id,name:project.name,stats:summarize(data.orders.filter(o=>o.project===project.id),data.insights.filter(r=>mapping.results.some(m=>m.project_id===project.id&&m.account_id===r.account_id&&m.campaign_id===r.campaign_id)),financialAvailable,fees.filter(f=>f.project===project.id))}));
    Object.assign(stats,withExpenses(stats,await readExpenses(env.CENTRAL_DB).catch(()=>[]),p,filters));
    const reports=campaignReport(data.campaigns,data.orders,data.insights,financialAvailable,fees.map(f=>({...f,campaign:campaignFor(f,campaigns)})));
    for(const r of reports){const native=selected.find(a=>a.id===r.account_id)?.currency;r.metaAccount=selected.find(a=>a.id===r.account_id);r.currency='BRL';r.nativeCurrency=native;r.budgetRate=native==='BRL'?1:native==='USD'?exchange?.rate:null;}
    const unmapped=campaigns.filter(c=>!mapping.results.some(m=>m.account_id===c.account_id&&m.campaign_id===c.id));
    return response({phase:'summary',salesUpdatedAt:Date.now(),period:p,filters,stats,site,...(hourly?{hourly}:{}),projectResults,campaignReports:reports,orders:data.orders.sort((a,b)=>b.created_at-a.created_at),unattributed:data.unattributed,unmappedCampaigns:unmapped.length,campaignCatalog:campaigns,metricInsights:data.insights.map(r=>({actions:r.actions||[]})),meta:{available,retryable:!insightResult.error?.metaStatus||insightResult.error.metaStatus===429||insightResult.error.metaStatus>=500,conversionAvailable,exchange,conversionMessage,displayCurrency:'BRL',message:metaMessage,spendByCurrency:available?spendByCurrency:null,accounts:selected.map(a=>({id:a.id,currency:a.currency,timezone:a.timezone_name})),updatedAt:available?(insightTimes.length?Math.min(...insightTimes):Date.now()):null,reused:insightHits.some(Boolean),maxAgeSeconds:60},projects:panelProjects,salesCoverage:'pix-generated-paid-refunded'});
  }
  return response({message:'Rota não encontrada.'},404);
}

return handleRequest(request,env);
}
