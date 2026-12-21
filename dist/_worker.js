import {restoreDevice} from './modules/remember-device.js';
import {columnSales} from './modules/column-sales.js';
import {integrationTests} from './modules/integration-tests.js';
import {readFinance,metaRate} from './modules/finance-rules.js';
import {hourlyRange,hourlyProfit} from './modules/hourly-profit.js';import {siteFunnel} from './modules/site-funnel.js';import {breakdownReport} from './modules/breakdown-report.js';import {expensesApi,readExpenses,withExpenses} from './modules/expenses.js';
import {exchangeQuote,convertInsights} from './modules/exchange.js';
import {pushSettings} from './modules/push-settings.js';
import {sessionToken} from './modules/app-session.js';
import {integrationSettings,initIntegrations} from './modules/integration-settings.js';
import {loginGate} from './modules/login.js';
import {storedSales} from './modules/stored-sales.js';
import {untrackedSales,parseManual,verifyChoice,saveManual} from './modules/manual-attribution.js';
import {boardsApi,readBoards,boardScope} from './modules/boards.js';
import {feeSettings} from './modules/fee-settings.js';
import {campaignReport} from './modules/campaigns.js';
import {verifyAccess,accessToken} from './modules/auth.js';
import {projects,period,selectData,summarize,campaignFor,matchesSelection} from './modules/model.js';
import {readSoldProducts,productCampaignKeys,productPixels} from './modules/product-links.js';
const panelProjects=[...projects,{id:'gokoco',name:'GOKOCO',admin:'https://gokoco-tiktok.loja-oficial.workers.dev/admin',salesOnly:true}];
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function init(db){await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS campaign_projects(account_id TEXT NOT NULL,campaign_id TEXT NOT NULL,project_id TEXT NOT NULL,PRIMARY KEY(account_id,campaign_id))'),db.prepare('CREATE TABLE IF NOT EXISTS mapping_audit(id TEXT PRIMARY KEY,at INTEGER NOT NULL,actor TEXT NOT NULL,account_id TEXT NOT NULL,campaign_id TEXT NOT NULL,project_id TEXT)')]);}
const missingTable=e=>/no such table/i.test(String(e?.message||e));
async function readMappings(db){try{return await db.prepare('SELECT * FROM campaign_projects').all();}catch(e){if(!missingTable(e))throw e;await init(db);return db.prepare('SELECT * FROM campaign_projects').all();}}
async function source(request,project,path){const token=request.headers.get('Cf-Access-Jwt-Assertion');const r=await fetch(project.base+'/api/internal/central/'+path,{headers:{'Cf-Access-Jwt-Assertion':token},signal:AbortSignal.timeout(30000)});const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.message||'Não foi possível consultar '+project.name+'.');return data;}
async function productCatalogue(request){if(!projects.length)return [];const [catalogue,...registered]=await Promise.all([source(request,projects.find(p=>p.id==='002'),'umbrella-products'),...projects.map(p=>source(request,p,'products'))]);return catalogue.products.map(item=>{const owners=projects.filter((p,i)=>registered[i].products.some(v=>v.id===item.id)),kind=registered.flatMap(r=>r.products).find(v=>v.id===item.id)?.kind||'unconnected';return {...item,providerName:item.name,name:kind==='redelivery'?'Taxa de reentrega — '+owners.map(p=>p.name).join(' / '):item.name+(kind==='bump'?' · adicional de '+owners.map(p=>p.name).join(' / '):''),kind,projects:owners.map(p=>p.id)};});}
async function metaSource(request,env,path){const r=await env.META_CONNECTOR.fetch(new Request('https://meta.internal/api/central-meta/'+path,{headers:{'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion'),...(new URL(request.url).searchParams.get('fresh')==='true'&&(!new URL(request.url).searchParams.get('phase')||new URL(request.url).searchParams.get('phase')==='summary'||path.split('?')[0]==='hourly')?{'X-Verdefy-Fresh':'1'}:{})}}));const d=await r.json();if(!r.ok){const e=Error('META_CONNECTOR_ERROR');e.metaStatus=r.status;e.publicMessage=d.message||'O conector Meta está indisponível (HTTP '+r.status+').';throw e;}return d;}
async function accounts(request,env){let prefs;try{prefs=await env.CENTRAL_DB.prepare('SELECT account_id FROM meta_account_preferences WHERE enabled=0').all();}catch(e){if(!missingTable(e))throw e;await initIntegrations(env.CENTRAL_DB);prefs=await env.CENTRAL_DB.prepare('SELECT account_id FROM meta_account_preferences WHERE enabled=0').all();}const disabled=new Set(prefs.results.map(r=>r.account_id));const data=await metaSource(request,env,'accounts');const rules=await readFinance(env.CENTRAL_DB);return data.data.map(a=>({...a,taxPercent:metaRate(rules,a.id.replace(/^act_/,'')),id:a.id.replace(/^act_/,''),enabled:!disabled.has(a.id.replace(/^act_/,'')),supported:['BRL','USD'].includes(a.currency)}));}
// Uma única leitura em lote para todas as contas: consultas por conta estouravam o limite de subrequests do Worker.
function batchAccount(row,list){const id=String(row.account_id||'').replace(/^act_/,'');return id||(list.length===1?list[0].id:'');}
async function campaignsFor(request,env,list){if(!list.length)return [];const data=await metaSource(request,env,'campaigns?'+new URLSearchParams({accounts:list.map(a=>a.id).join(',')}));return data.data.map(c=>({...c,account_id:batchAccount(c,list)}));}
async function getOrders(request,p){const data=await Promise.all(projects.map(async project=>{const orders=[],fees=[];let offset=0;for(let page=0;page<40;page++){const data=await source(request,project,'orders?'+new URLSearchParams({start:p.start,end:p.end,offset}));orders.push(...data.orders.map(o=>({...o,project:project.id})));fees.push(...data.redeliveries.map(r=>({...r,project:project.id})));if(data.next===null)return {orders,fees};offset=data.next;}throw Error('Mais de 10 mil pedidos por loja; reduza o período.');}));return {orders:data.flatMap(x=>x.orders),fees:data.flatMap(x=>x.fees)};}
function selectedFees(store,data,campaigns,filters){const eligibleIds=new Set(data.campaigns.map(c=>c.account_id+':'+c.id));return store.fees.filter(f=>{if(!matchesSelection(filters.project,f.project))return false;if(filters.products!=='all'&&!matchesSelection(filters.products,f.productId)&&!(f.parentProductIds||[]).some(id=>matchesSelection(filters.products,id)))return false;if(filters.account==='all'&&filters.campaign==='all'&&filters.business==='all')return true;const c=campaignFor(f,campaigns);return c&&eligibleIds.has(c.account_id+':'+c.id);});}
// Recorte da dashboard (?board=): vendas só das lojas dela e convertidas para reais pela PTAX do dia.
async function boardFor(env,url){const scope=boardScope(await readBoards(env.CENTRAL_DB),url.searchParams.get('board')||'main');if(!scope)throw Object.assign(Error('Dashboard não encontrada.'),{status:400});return scope;}
const quoteFor=c=>exchangeQuote(fetch,Date.now(),c);
const boardSales=(env,p,scope)=>storedSales(env.CENTRAL_DB,p,{scope:scope.source,rate:quoteFor});
function salesPacket(p,filters,store,campaigns,mappings){
 const data=selectData(store.orders,[],campaigns,mappings,filters),fees=selectedFees(store,data,campaigns,filters);
 return {phase:'sales',period:p,filters,stats:{...summarize(data.orders,[],false,fees),allTimeRevenue:store.allTimeRevenue||0,allTimePaid:store.allTimePaid||0},orders:data.orders,projectResults:[],campaignReports:[],campaignCatalog:campaigns,metricInsights:[],unattributed:null,unmappedCampaigns:null,projects:panelProjects,salesUpdatedAt:Date.now(),meta:{available:false,pending:true,conversionAvailable:false,updatedAt:null,message:''}};
}
async function loadHourly(request,env,p,selected,campaigns,store,mappings,filters,exchange){
 hourlyRange(p,'America/Fortaleza');if(selected.some(a=>a.currency!=='BRL'&&!(exchange?.[a.currency]?.rate||a.currency==='USD'&&exchange?.rate)))throw Error('Conversão indisponível para a moeda da conta.');const times=[];
 let rows=[];if(selected.length){const ranges=selected.map(a=>{const range=hourlyRange(p,a.timezone_name);return a.id+':'+range.since+':'+range.until;}).join(','),d=await metaSource(request,env,'hourly?'+new URLSearchParams({ranges}));times.push(d.cache?.fetchedAt||Date.now());rows=d.data.map(r=>({...r,account_id:batchAccount(r,selected)}));}
 for(const r of rows)if(!campaigns.some(c=>c.account_id===r.account_id&&c.id===r.campaign_id))campaigns.push({id:r.campaign_id,account_id:r.account_id,name:r.campaign_id,status:'HISTORICAL'});
 const scoped=selectData(store.orders,rows,campaigns,mappings,filters);
 return {...hourlyProfit(scoped.orders,scoped.insights,selected,exchange,p),providerRows:rows.length,updatedAt:times.length?Math.min(...times):Date.now()};
}
export async function handle(request,env){
 const restored=await restoreDevice(request,env);
 const result=await handleRequest(restored?.request||request,env);
 if(!restored)return result;
 const headers=new Headers(result.headers);headers.append('Set-Cookie',restored.cookie);headers.set('Cache-Control','no-store');
 return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
}
async function handleRequest(request,env){
  const url=new URL(request.url);
  const canonical=env.CANONICAL_ORIGIN||'https://verdefy-painel.pages.dev';
  if(url.hostname==='gestao-antiga.example.com'&&!url.pathname.startsWith('/api/'))return Response.redirect(canonical+url.pathname+url.search,302);
  if(['/manifest.webmanifest','/sw.js','/offline.html','/icons/app-192.png','/icons/app-512.png','/favicon.ico','/icons/favicon.svg','/login-fx.js'].includes(url.pathname)&&request.method==='GET')return env.ASSETS.fetch(request);
  // All assets and APIs require a cryptographically valid Access token.
  if(!(env.ADMIN_PASSWORD&&env.SESSION_SIGNING_KEY)&&!await verifyAccess(request,env)){if(url.pathname.startsWith('/api/'))return response({message:'Entre com a conta autorizada na Cloudflare.'},401);if(url.origin!==canonical)return Response.redirect(canonical,302);return new Response('Não foi possível validar a sessão Cloudflare. Saia em /cdn-cgi/access/logout e entre novamente com a conta administrativa.',{status:401,headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}});}
  const gate=await loginGate(request,env);if(gate)return gate;
  const signedHeaders=new Headers(request.headers);signedHeaders.set('Cf-Access-Jwt-Assertion',env.ADMIN_PASSWORD&&env.SESSION_SIGNING_KEY?sessionToken(request):accessToken(request));request=new Request(request,{headers:signedHeaders});
  if(!url.pathname.startsWith('/api/')){const path=['/','/pedidos','/campanhas','/entregas','/configuracoes'].includes(url.pathname)?'/':url.pathname;return env.ASSETS.fetch(new Request(new URL(path,url),request));}
  if(['/api/meta/connect','/api/meta/callback'].includes(url.pathname)&&request.method==='GET'){const target=new URL('https://meta.internal/api/central-meta/'+(url.pathname.endsWith('/connect')?'connect':'callback'));target.search=url.search;const headers=new Headers({'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion')});if(request.headers.has('Cookie'))headers.set('Cookie',request.headers.get('Cookie'));return env.META_CONNECTOR.fetch(new Request(target,{headers,redirect:'manual'}));}
  if(!env.CENTRAL_DB)return response({message:'Banco central não configurado.'},503);
  // Regras automatizadas: mesma autenticação (acima) e origem das demais rotas;
  // a execução mora no serviço Meta (conexão geral + escrita segura), tabelas no CENTRAL_DB.
  if(url.pathname==='/api/ad-rules'||url.pathname.startsWith('/api/ad-rules/')){
    if(!['GET','POST','PUT','DELETE'].includes(request.method))return response({message:'Método inválido.'},405);
    if(request.method!=='GET'&&request.headers.get('Origin')!==url.origin)return response({message:'Origem inválida.'},403);
    const body=['POST','PUT'].includes(request.method)?await request.text():undefined;
    if(body&&body.length>20000)return response({message:'Solicitação grande demais.'},413);
    if(body&&!request.headers.get('Content-Type')?.startsWith('application/json'))return response({message:'Origem inválida.'},403);
    return env.META_CONNECTOR.fetch(new Request('https://meta.internal/api/central-meta'+url.pathname.slice(4)+url.search,{method:request.method,headers:{'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion'),'Content-Type':'application/json',Origin:url.origin},body}));
  }
  if(request.method!=='GET'&&(request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json')))return response({message:'Origem inválida.'},403);
  if(url.pathname==='/api/push')return pushSettings(request,env);
  if(url.pathname==='/api/integrations')return integrationSettings(request,env.CENTRAL_DB,()=>accounts(request,env),async id=>(await metaSource(request,env,'pixels?account='+id)).data,env);
  if(url.pathname==='/api/integration-tests'){await initIntegrations(env.CENTRAL_DB);return integrationTests(request,env.CENTRAL_DB);}
  if(url.pathname==='/api/boards')return boardsApi(request,env.CENTRAL_DB,()=>accounts(request,env));
  if(url.pathname==='/api/fees')return feeSettings(request,env.CENTRAL_DB);
  if(url.pathname==='/api/expenses')return expensesApi(request,env.CENTRAL_DB);
  if(['/api/campaign-detail','/api/campaign-update','/api/permissions'].includes(url.pathname)){if(url.pathname==='/api/campaign-update'&&request.method!=='POST'||url.pathname!=='/api/campaign-update'&&request.method!=='GET')return response({message:'Método inválido.'},405);const body=request.method==='POST'?await request.text():undefined;if(body?.length>3000)return response({message:'Solicitação grande demais.'},413);return env.META_CONNECTOR.fetch(new Request('https://meta.internal/api/central-meta/'+url.pathname.slice(5)+url.search,{method:request.method,headers:{'Cf-Access-Jwt-Assertion':request.headers.get('Cf-Access-Jwt-Assertion'),'Content-Type':'application/json',Origin:url.origin},body}));}
  if(url.pathname==='/api/meta/pixels'&&request.method==='GET'){const id=url.searchParams.get('account');const list=await accounts(request,env);if(!list.some(a=>a.id===id))return response({message:'Conta nao autorizada.'},403);return response(await metaSource(request,env,'pixels?account='+encodeURIComponent(id)));}
  if(url.pathname==='/api/meta/accounts'&&request.method==='GET')return response({accounts:await accounts(request,env)});
  if(url.pathname==='/api/meta/explorer'&&request.method==='GET'){
    let p;try{p=period(new URLSearchParams({preset:'custom',since:url.searchParams.get('since')||'',until:url.searchParams.get('until')||'',explorer:'true'}));}catch(e){return response({message:e.message},400);}
    const list=await accounts(request,env);if(!list.some(a=>a.id===url.searchParams.get('account')&&a.enabled!==false))return response({message:'Conta nao selecionada em Integracoes ou nao autorizada.'},403);
    const report=await metaSource(request,env,'explorer'+url.search);let sales=[];let salesAvailable=true;try{const all=await readBoards(env.CENTRAL_DB),acct=url.searchParams.get('account'),own=all.find(b=>b.accounts.includes(acct));sales=(await boardSales(env,p,boardScope(all,own?own.id:'main'))).orders;}catch{salesAvailable=false;}
    let exchange=null,conversionAvailable=true,conversionMessage='';try{if(report.account.currency!=='BRL')exchange=await quoteFor(report.account.currency);}catch{conversionAvailable=false;conversionMessage='Cotação BCB indisponível; valores convertidos não foram estimados.';}
    const rate=report.account.currency==='BRL'?1:exchange?.rate;if(!rate)conversionAvailable=false;
    for(const row of report.rows){row.nativeCurrency=report.account.currency;row.budgetBRL=rate?(Number(row.daily_budget||row.lifetime_budget)||0)*rate:null;if(row.insights){try{row.insights=convertInsights([{...row.insights,account_id:url.searchParams.get('account')}],[{...report.account,taxPercent:list.find(a=>a.id===url.searchParams.get('account'))?.taxPercent,id:url.searchParams.get('account')}],exchange&&{[report.account.currency]:exchange})[0];}catch{conversionAvailable=false;row.insights={...row.insights,spend:null};}}}
    const trackingId=v=>/^\d{5,30}$/.test(v||'')?v:String(v||'').match(/^.+\|(\d{5,30})$/)?.[1]||'';
    for(const row of report.rows){const selected=sales.filter(o=>{const t=o.attribution?.last||{};const campaign=t.utm_id?String(t.utm_id):trackingId(t.utm_campaign);if(report.level==='accounts')return row.campaignIds.includes(campaign);if(report.level==='campaigns')return campaign===row.id;if(report.level==='adsets')return (trackingId(t.utm_medium)===row.id||trackingId(t.utm_term)===row.id||(Array.isArray(row.adIds)&&row.adIds.includes(trackingId(t.utm_content))))&&(!campaign||campaign===row.campaign_id);return trackingId(t.utm_content)===row.id&&(!campaign||campaign===row.campaign_id);});Object.assign(row,salesAvailable?columnSales(selected):{units:null,productCosts:null});row.sales=salesAvailable?summarize(selected,conversionAvailable&&row.insights?[row.insights]:[],conversionAvailable&&report.insightsAvailable):null;}
    return response({...report,exchange,displayCurrency:'BRL',conversionAvailable,message:[report.message,conversionMessage].filter(Boolean).join(' '),salesAvailable,salesCurrency:'BRL',...(report.level==='campaigns'&&salesAvailable?{untracked:untrackedSales(sales)}:{})});
  }
  // Venda não trackeada: o proprietário liga a venda paga sem campanha à campanha/conjunto/anúncio conferidos na Meta.
  if(url.pathname==='/api/manual-attribution'){
    if(request.method!=='POST')return response({message:'Método inválido.'},405);
    const text=await request.text();if(text.length>2000)return response({message:'Solicitação grande demais.'},413);
    let m;try{m=parseManual(JSON.parse(text));period(new URLSearchParams({preset:'custom',since:m.since,until:m.until,explorer:'true'}));}catch(e){return response({message:e.message||'Dados inválidos.'},400);}
    const list=await accounts(request,env);if(!list.some(a=>a.id===m.account&&a.enabled!==false))return response({message:'Conta nao selecionada em Integracoes ou nao autorizada.'},403);
    const all=await readBoards(env.CENTRAL_DB),own=all.find(b=>b.accounts.includes(m.account)),scope=boardScope(all,own?own.id:'main');if(!scope||!scope.source(m.source))return response({message:'Esta venda não é de uma loja ligada a esta conta.'},403);
    let choice;try{choice=await verifyChoice(m,async(level,extra)=>(await metaSource(request,env,'explorer?'+new URLSearchParams({level,account:m.account,since:m.since,until:m.until,...extra}))).rows||[]);}catch(e){return response({message:e.message||'Não foi possível conferir na Meta.'},e.message?422:502);}
    try{return response(await saveManual(env.CENTRAL_DB,m,choice,'painel'));}catch(e){return response({message:e.message},e.status||500);}
  }
  if(url.pathname==='/api/meta/status'&&request.method==='GET')return response(await metaSource(request,env,'status'));
  // Sem lojas cadastradas na configuração, os produtos vêm dos pedidos recebidos (Pix gerado e vendas), ligados às campanhas pelo ID exato.
  if(url.pathname==='/api/products'&&request.method==='GET'){if(projects.length)return response({products:await productCatalogue(request)});const list=(await accounts(request,env)).filter(a=>a.enabled!==false);return response({products:await readSoldProducts(env.CENTRAL_DB,await campaignsFor(request,env,list).catch(()=>[]))});}
  if(url.pathname==='/api/session')return response({email:env.ADMIN_EMAIL,projects:panelProjects});
  if(url.pathname==='/api/catalog'){
    const businessTask=metaSource(request,env,'businesses').then(d=>({data:d.data}),()=>({data:[],warning:'Exibindo as BMs identificadas nas contas autorizadas; a Meta não liberou a listagem completa de negócios.'}));
    const mappingTask=readMappings(env.CENTRAL_DB),list=await accounts(request,env),campaignTask=campaignsFor(request,env,list.filter(a=>a.enabled!==false));
    const productTask=(projects.length?productCatalogue(request):campaignTask.catch(()=>[]).then(c=>readSoldProducts(env.CENTRAL_DB,c))).then(products=>({products}),()=>({products:[],warning:'Catálogo indisponível. Não é possível escolher produtos neste momento.'}));
    const [campaigns,mapping,businessResult,productResult]=await Promise.all([campaignTask,mappingTask,businessTask,productTask]);
    const businesses=businessResult.data;for(const a of list)if(a.business&&!businesses.some(b=>b.id===a.business.id))businesses.push(a.business);
    return response({accounts:list,businesses,businessWarning:businessResult.warning||'',campaigns,mappings:mapping.results,projects:panelProjects,connection:{connected:true},products:productResult.products,productWarning:productResult.warning||''});
  }
  if(url.pathname==='/api/mapping'&&request.method==='POST'){
    await init(env.CENTRAL_DB);
    const raw=await request.text();if(raw.length>1000)return response({message:'Solicitação grande demais.'},413);const data=JSON.parse(raw),{accountId,campaignId,projectId}=data;
    if(!/^\d{5,30}$/.test(accountId||'')||!/^\d{5,30}$/.test(campaignId||'')||projectId!==''&&!panelProjects.some(p=>p.id===projectId))return response({message:'Vínculo inválido.'},400);
    const list=(await accounts(request,env)).filter(a=>a.id===accountId&&a.supported);if(!list.length||!(await campaignsFor(request,env,list)).some(c=>c.id===campaignId))return response({message:'Campanha não acessível nesta conta.'},403);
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
    let board;try{board=await boardFor(env,url);}catch(e){return response({message:e.message},e.status||503);}
    if(phase==='sales'&&filters.account==='all'&&filters.business==='all'&&filters.campaign==='all'){
      const store=await(projects.length?getOrders(request,p):boardSales(env,p,board));
      return response({...salesPacket(p,filters,store,[],[]),board:{id:board.id,name:board.name},salesConversion:store.conversion||null});
    }
    const list=await accounts(request,env),selected=list.filter(a=>a.enabled!==false&&board.account(a.id)&&(filters.account==='all'||a.id===filters.account)&&(filters.business==='all'||(a.business?.id||'none')===filters.business));if(filters.account!=='all'&&!selected.length)return response({message:'Conta não autorizada ou desativada em Integrações.'},400);
    const insightTimes=[],insightHits=[];
    const insightTask=phase==='summary'&&selected.length?(async()=>{const q=new URLSearchParams({accounts:selected.map(a=>a.id).join(','),...(p.preset==='maximum'?{maximum:'true'}:{since:p.since,until:p.until})}),d=await metaSource(request,env,'insights?'+q);insightTimes.push(d.cache?.fetchedAt||Date.now());insightHits.push(Boolean(d.cache?.hit));return d.data.map(r=>({...r,account_id:batchAccount(r,selected)}));})().then(rows=>({rows}),error=>({rows:[],error})):Promise.resolve({rows:[]});
    const foreign=[...new Set(selected.map(a=>a.currency).filter(c=>c&&c!=='BRL'))];
    const exchangeTask=phase!=='sales'&&foreign.length?Promise.all(foreign.map(c=>quoteFor(c).then(q=>[c,q]))).then(pairs=>{const map=Object.fromEntries(pairs);return {quote:{...(map.USD||{}),...map}};},()=>({failed:true})):Promise.resolve({quote:null});
    let [campaigns,store,mapping,insightResult,exchangeResult]=await Promise.all([campaignsFor(request,env,selected).catch(()=>[]),projects.length?getOrders(request,p):boardSales(env,p,board),readMappings(env.CENTRAL_DB),insightTask,exchangeTask]);
    if(!projects.length&&filters.products!=='all'&&filters.products!==''){try{const sold=await readSoldProducts(env.CENTRAL_DB,campaigns);Object.defineProperty(filters,'productCampaigns',{value:productCampaignKeys(sold,filters.products),enumerable:false});Object.defineProperty(filters,'productPixels',{value:productPixels(sold,filters.products),enumerable:false});}catch{return response({message:'Não foi possível ligar os produtos às campanhas agora. Tente atualizar.'},503);}}
    if(phase==='sales')return response({...salesPacket(p,filters,store,campaigns,mapping.results),board:{id:board.id,name:board.name},salesConversion:store.conversion||null});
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
    let available=!insightResult.error,metaMessage=insightResult.error?.publicMessage||insightResult.error?.message||'',insights=insightResult.rows;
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


    const site=await siteFunnel(env.CENTRAL_DB,p,{...(filters.productCampaigns?{...filters,products:'all',campaign:'product',pixels:[...(filters.productPixels||[])]}:filters),boardPixels:board.pixels},data.campaigns);
    // Produto sem nenhuma campanha ligada pelo ID: o gasto fica indisponível (não é zero) e o painel explica o motivo.
    const linked=!(filters.productCampaigns instanceof Set)||filters.productCampaigns.size>0;
    const productLink=filters.productCampaigns instanceof Set?{campaigns:filters.productCampaigns.size}:null;
    const stats={...summarize(data.orders,data.insights,financialAvailable&&linked,fees,available&&linked),allTimeRevenue:store.allTimeRevenue||0,allTimePaid:store.allTimePaid||0},projectResults=panelProjects.filter(p=>matchesSelection(filters.project,p.id)).map(project=>({project:project.id,name:project.name,stats:summarize(data.orders.filter(o=>o.project===project.id),data.insights.filter(r=>mapping.results.some(m=>m.project_id===project.id&&m.account_id===r.account_id&&m.campaign_id===r.campaign_id)),financialAvailable,fees.filter(f=>f.project===project.id))}));
    Object.assign(stats,withExpenses(stats,await readExpenses(env.CENTRAL_DB).catch(()=>[]),p,filters));
    const reports=campaignReport(data.campaigns,data.orders,data.insights,financialAvailable,fees.map(f=>({...f,campaign:campaignFor(f,campaigns)})));
    for(const r of reports){const native=selected.find(a=>a.id===r.account_id)?.currency;r.metaAccount=selected.find(a=>a.id===r.account_id);r.currency='BRL';r.nativeCurrency=native;r.budgetRate=native==='BRL'?1:exchange?.[native]?.rate??(native==='USD'?exchange?.rate:null);}
    const unmapped=campaigns.filter(c=>!mapping.results.some(m=>m.account_id===c.account_id&&m.campaign_id===c.id));
    return response({phase:'summary',board:{id:board.id,name:board.name},salesConversion:store.conversion||null,salesUpdatedAt:Date.now(),period:p,filters,stats,site,productLink,...(hourly?{hourly}:{}),projectResults,campaignReports:reports,orders:data.orders.sort((a,b)=>b.created_at-a.created_at),unattributed:data.unattributed,unmappedCampaigns:unmapped.length,campaignCatalog:campaigns,metricInsights:data.insights.map(r=>({actions:r.actions||[]})),meta:{available,retryable:!insightResult.error?.metaStatus||insightResult.error.metaStatus===429||insightResult.error.metaStatus>=500,conversionAvailable,exchange,conversionMessage,displayCurrency:'BRL',message:metaMessage,spendByCurrency:available?spendByCurrency:null,accounts:selected.map(a=>({id:a.id,currency:a.currency,timezone:a.timezone_name})),updatedAt:available?(insightTimes.length?Math.min(...insightTimes):Date.now()):null,reused:insightHits.some(Boolean),maxAgeSeconds:60},projects:panelProjects,salesCoverage:'pix-generated-paid-refunded'});
  }
  return response({message:'Rota não encontrada.'},404);
}
export default {async fetch(request,env){
  try{return await handle(request,env);}
  catch(error){
    const status=error.metaStatus===429||error.metaStatus>=500||!error.metaStatus?503:424;
    return response({message:error.publicMessage||'Não foi possível atualizar os dados. Confira as integrações e tente novamente.'},status);
  }
}};
