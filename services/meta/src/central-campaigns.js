// Restricted campaign management. No ad creation, deletion or billing operations.
// A escrita segura mora em executeCampaignUpdate (reutilizável pela rota HTTP e pelo
// motor de regras no cron): confere vínculo conta/campanha/objeto, exige o valor
// esperado (conflito = não escreve), operationId idempotente com auditoria,
// relê o objeto após escrever e nunca repete uma mutação incerta.
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const id=v=>/^\d{5,30}$/.test(v||'');
const clean=e=>String(e?.message||'Falha na Meta.').replace(/[A-Za-z0-9_-]{40,}/g,'[omitido]').slice(0,300);
export {clean as cleanMetaError,id as isMetaId};

export function createGraph(env,token,fetchImpl){
  const doFetch=fetchImpl||((...args)=>fetch(...args));
  return async function graph(path,params={},method='GET'){
    const target=new URL('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/'+path);
    const options={method,headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)};
    if(method==='GET')for(const [key,value] of Object.entries(params))target.searchParams.set(key,value);
    else{options.headers['Content-Type']='application/x-www-form-urlencoded';options.body=new URLSearchParams(params);}
    const r=await doFetch(target,options),d=await r.json();if(!r.ok||d.error)throw Error('Meta ('+(d.error?.code||r.status)+'): '+clean(d.error));return d;
  };
}

// canManage só com a conexão geral + ads_management concedido (mesma regra da rota).
export async function metaConnectionState(env,connection,{fetchImpl}={}){
  const c=await connection();
  if(!c?.token)return {token:null,source:c?.source||null,canManage:false,reason:'Reconecte o Facebook em Integrações.'};
  const graph=createGraph(env,c.token,fetchImpl);
  const permissions=await graph('me/permissions');
  const granted=permissions.data?.some(p=>p.permission==='ads_management'&&p.status==='granted');
  const canManage=Boolean(c.source==='general'&&granted);
  return {token:c.token,source:c.source,canManage,graph,
    reason:canManage?null:c.source!=='general'?'A conexão Meta atual não é a geral; reconecte o Facebook em Integrações para gerenciar anúncios.':'Autorize ads_management para editar campanhas.'};
}

const fail=(status,message,code)=>({ok:false,status,message,...(code?{code}:{})});

// input: {accountId,campaignId?,targetId,field,value,expected,confirmed,operationId,level}
// campaignId pode ser omitido para conjunto/anúncio (vem do próprio objeto na Meta);
// a rota HTTP continua exigindo, como antes.
export async function executeCampaignUpdate(env,connection,input,{fetchImpl,actor,state}={}){
  const b=input||{};
  const keys=['accountId','campaignId','targetId','field','value','expected','confirmed','operationId','level'];
  if(Object.keys(b).some(k=>!keys.includes(k))||!id(b.accountId)||(b.campaignId!==undefined&&b.campaignId!==''&&!id(b.campaignId))||!id(b.targetId)||b.confirmed!==true||!/^[-\w]{16,80}$/.test(b.operationId||'')||!['status','daily_budget','lifetime_budget'].includes(b.field))return fail(400,'Alteração inválida.');
  if(b.field==='status'?!['ACTIVE','PAUSED'].includes(b.value):!Number.isSafeInteger(b.value)||b.value<1||b.value>100000000000)return fail(400,'Informe status válido ou orçamento entre 1 e 1.000.000 na moeda da conta.');
  const level=b.level||'campaign';
  if(!['campaign','adset','ad'].includes(level))return fail(400,'Ação não permitida neste nível.');
  if(level==='ad'&&b.field!=='status')return fail(400,'Anúncio não tem orçamento próprio; ajuste o orçamento na campanha ou no conjunto.');
  if(level!=='campaign'&&b.campaignId&&b.targetId===b.campaignId)return fail(400,'Ação não permitida neste nível.');
  let st=state;
  if(!st){try{st=await metaConnectionState(env,connection,{fetchImpl});}catch(e){return fail(502,clean(e));}}
  if(!st.token)return fail(503,'Reconecte o Facebook.');
  if(!st.canManage)return fail(403,st.reason||'Autorize ads_management para editar campanhas.','META_MANAGEMENT_REQUIRED');
  const graph=st.graph||createGraph(env,st.token,fetchImpl);
  try{
    const accountInfo=await graph('act_'+b.accountId,{fields:'id,currency'});
    const divisor=10**new Intl.NumberFormat('pt-BR',{style:'currency',currency:accountInfo.currency||'BRL'}).resolvedOptions().maximumFractionDigits;
    if(b.field!=='status'&&(b.value<divisor||b.value>1000000*divisor))return fail(400,'Orçamento deve ficar entre 1 e 1.000.000 na moeda da conta.');
    // Objeto alvo primeiro quando a campanha não foi informada (conjunto/anúncio).
    let target=null,campaignId=b.campaignId||'';
    if(level!=='campaign'){
      target=await graph(b.targetId,{fields:'id,account_id,campaign_id,status,effective_status'+(level==='ad'?',adset_id':',daily_budget,lifetime_budget')});
      if(target.account_id!==b.accountId||!id(target.campaign_id)||(campaignId&&target.campaign_id!==campaignId)||level==='adset'&&target.adset_id||level==='ad'&&!id(target.adset_id))return fail(403,'Objeto não pertence ao nível, conta ou campanha selecionados.');
      campaignId=target.campaign_id;
      if(level==='ad'){const parent=await graph(target.adset_id,{fields:'id,account_id,campaign_id'});if(parent.account_id!==b.accountId||parent.campaign_id!==campaignId)return fail(403,'Conjunto pai inválido.');}
      if(!['ACTIVE','PAUSED'].includes(target.status))return fail(409,'Objeto indisponível para edição.');
    }
    if(!id(campaignId))campaignId=b.targetId;
    const campaign=await graph(campaignId,{fields:'id,account_id,status,daily_budget,lifetime_budget'});
    if(campaign.account_id!==b.accountId)return fail(403,'Campanha não pertence à conta selecionada.');
    if(!['ACTIVE','PAUSED'].includes(campaign.status))return fail(409,'Campanha indisponível para edição.');
    if(level==='campaign'){
      if(b.targetId===campaignId)target=campaign;
      else{
        if(b.field==='status')return fail(400,'Status disponível somente na campanha.');
        target=await graph(b.targetId,{fields:'id,account_id,campaign_id,daily_budget,lifetime_budget'});
        if(target.account_id!==b.accountId||target.campaign_id!==campaignId||Number(campaign.daily_budget||campaign.lifetime_budget||0)>0)return fail(403,'Conjunto não elegível para este orçamento.');
      }
    }else if(b.field!=='status'&&Number(campaign.daily_budget||campaign.lifetime_budget||0)>0){
      // Orçamento na campanha (CBO): conjunto não tem orçamento próprio para ajustar.
      return fail(403,'O orçamento está na campanha (CBO); ajuste a regra para o nível de campanha.');
    }
    if(b.field!=='status'&&!Number(target[b.field]))return fail(400,'Preserve o tipo e o nível do orçamento existente.');
    if(String(target[b.field]??'')!==String(b.expected))return fail(409,'O valor mudou na Meta. Reabra a edição e revise novamente.','META_VALUE_CHANGED');
    if(String(b.value)===String(b.expected))return fail(400,'Nenhuma mudança solicitada.');
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS central_campaign_audit(id TEXT PRIMARY KEY,at INTEGER NOT NULL,actor TEXT NOT NULL,account_id TEXT NOT NULL,campaign_id TEXT NOT NULL,target_id TEXT NOT NULL,field TEXT NOT NULL,before_value TEXT NOT NULL,after_value TEXT NOT NULL,state TEXT NOT NULL)').run();
    const previous=await env.DB.prepare('SELECT state FROM central_campaign_audit WHERE id=?').bind(b.operationId).first();
    if(previous)return fail(409,'Operação já registrada ('+previous.state+'). Atualize a campanha antes de tentar novamente.','META_OPERATION_DUPLICATE');
    try{await env.DB.prepare('INSERT INTO central_campaign_audit VALUES(?,?,?,?,?,?,?,?,?,?)').bind(b.operationId,Date.now(),actor||env.CENTRAL_ADMIN_EMAIL||'painel',b.accountId,campaignId,b.targetId,b.field,String(b.expected),String(b.value),'pending').run();}catch{return fail(409,'Operação concorrente; atualize a campanha.','META_OPERATION_DUPLICATE');}
    // Never automatically retry a mutation whose delivery is uncertain.
    try{
      const result=await graph(b.targetId,{[b.field]:String(b.value)},'POST');
      if(result.success!==true)throw Error('Resposta sem confirmação.');
      const check=await graph(b.targetId,{fields:'id,'+b.field});
      if(String(check[b.field])!==String(b.value))throw Error('Valor ainda não confirmado pela Meta.');
      await env.DB.prepare('UPDATE central_campaign_audit SET state=? WHERE id=?').bind('confirmed',b.operationId).run();
      return {ok:true,status:200,targetId:b.targetId,campaignId,field:b.field,value:check[b.field],before:String(b.expected),currency:accountInfo.currency||null};
    }catch{
      await env.DB.prepare('UPDATE central_campaign_audit SET state=? WHERE id=?').bind('unconfirmed',b.operationId).run();
      return fail(502,'A alteração não pôde ser confirmada. Consulte o estado atual na Meta antes de repetir.','META_UPDATE_UNCONFIRMED');
    }
  }catch(e){return fail(502,clean(e));}
}

export async function campaignManagement(request,env,connection){
  const url=new URL(request.url),kind=url.pathname.split('/').pop();
  const c=await connection();if(!c.token)return json({message:'Reconecte o Facebook.'},503);
  const graph=createGraph(env,c.token);
  try{
    const permissions=await graph('me/permissions'),canManage=c.source==='general'&&permissions.data?.some(p=>p.permission==='ads_management'&&p.status==='granted');
    if(kind==='permissions')return json({canManage:Boolean(canManage)});
    if(kind==='campaign-detail'){
      const campaign=url.searchParams.get('campaign'),account=url.searchParams.get('account');
      if(!id(campaign)||!id(account))return json({message:'Identificação inválida.'},400);
      const accountInfo=await graph('act_'+account,{fields:'id,currency,timezone_name'});
      const item=await graph(campaign,{fields:'id,name,account_id,status,effective_status,daily_budget,lifetime_budget,objective'});
      if(item.account_id!==account)return json({message:'A campanha não pertence à conta selecionada.'},403);
      const level=url.searchParams.get('level')||'campaign',targetId=url.searchParams.get('target');
      if(level!=='campaign'){
        if(!['adset','ad'].includes(level)||!id(targetId)||targetId===campaign)return json({message:'Nível ou objeto inválido.'},400);
        const target=await graph(targetId,{fields:'id,name,account_id,campaign_id,status,effective_status'+(level==='ad'?',adset_id':',daily_budget,lifetime_budget')});
        if(target.account_id!==account||target.campaign_id!==campaign||level==='adset'&&target.adset_id||level==='ad'&&!id(target.adset_id))return json({message:'Objeto não pertence ao nível, conta ou campanha selecionados.'},403);
        if(level==='ad'){const parent=await graph(target.adset_id,{fields:'id,account_id,campaign_id'});if(parent.account_id!==account||parent.campaign_id!==campaign)return json({message:'Conjunto pai inválido.'},403);}
        return json({campaign:item,target,level,currency:accountInfo.currency,canManage:Boolean(canManage)});
      }
      const adsets=[];let after;
      for(let page=0;page<50;page++){const d=await graph(campaign+'/adsets',{fields:'id,name,account_id,campaign_id,status,daily_budget,lifetime_budget',limit:'100',...(after?{after}:{})});adsets.push(...d.data);if(!d.paging?.next)return json({campaign:item,adsets,currency:accountInfo.currency,timezone:accountInfo.timezone_name,canManage:Boolean(canManage)});after=d.paging?.cursors?.after;if(!after)break;}
      return json({message:'Muitos conjuntos; consulte o Gerenciador de Anúncios.'},422);
    }
    if(kind!=='campaign-update'||request.method!=='POST')return json({message:'Método inválido.'},405);
    if(request.headers.get('Origin')!==(env.CENTRAL_ORIGIN||'https://verdefy-painel.pages.dev')||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({message:'Origem inválida.'},403);
    if(!canManage)return json({message:'Autorize ads_management para editar campanhas.',code:'META_MANAGEMENT_REQUIRED'},403);
    const raw=await request.text();if(raw.length>3000)return json({message:'Solicitação grande demais.'},413);
    let b;try{b=JSON.parse(raw);}catch{return json({message:'Solicitação inválida.'},400);}
    const keys=['accountId','campaignId','targetId','field','value','expected','confirmed','operationId','level'];
    if(Object.keys(b).some(k=>!keys.includes(k))||!id(b.campaignId))return json({message:'Alteração inválida.'},400);
    const result=await executeCampaignUpdate(env,async()=>c,b,{state:{token:c.token,source:c.source,canManage,graph}});
    if(!result.ok)return json({message:result.message,...(result.code?{code:result.code}:{})},result.status);
    return json({ok:true,targetId:result.targetId,field:result.field,value:result.value});
  }catch(e){return json({message:clean(e)},502);}
}
