// Restricted campaign management. No ad creation, deletion or billing operations.
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const id=v=>/^\d{5,30}$/.test(v||'');
const clean=e=>String(e?.message||'Falha na Meta.').replace(/[A-Za-z0-9_-]{40,}/g,'[omitido]').slice(0,300);
export async function campaignManagement(request,env,connection){
  const url=new URL(request.url),kind=url.pathname.split('/').pop();
  const c=await connection();if(!c.token)return json({message:'Reconecte o Facebook.'},503);
  async function graph(path,params={},method='GET'){
    const target=new URL('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/'+path);
    const options={method,headers:{Authorization:'Bearer '+c.token},signal:AbortSignal.timeout(20000)};
    if(method==='GET')for(const [key,value] of Object.entries(params))target.searchParams.set(key,value);
    else{options.headers['Content-Type']='application/x-www-form-urlencoded';options.body=new URLSearchParams(params);}
    const r=await fetch(target,options),d=await r.json();if(!r.ok||d.error)throw Error('Meta ('+(d.error?.code||r.status)+'): '+clean(d.error));return d;
  }
  try{
    const permissions=await graph('me/permissions'),canManage=c.source==='general'&&permissions.data?.some(p=>p.permission==='ads_management'&&p.status==='granted');
    if(kind==='permissions')return json({canManage:Boolean(canManage)});
    if(kind==='campaign-detail'){
      const campaign=url.searchParams.get('campaign'),account=url.searchParams.get('account');
      if(!id(campaign)||!id(account))return json({message:'Identificação inválida.'},400);
      const item=await graph(campaign,{fields:'id,name,account_id,status,effective_status,daily_budget,lifetime_budget,objective'});
      if(item.account_id!==account)return json({message:'A campanha não pertence à conta selecionada.'},403);
      const adsets=[];let after;
      for(let page=0;page<50;page++){const d=await graph(campaign+'/adsets',{fields:'id,name,account_id,campaign_id,status,daily_budget,lifetime_budget',limit:'100',...(after?{after}:{})});adsets.push(...d.data);if(!d.paging?.next)return json({campaign:item,adsets,canManage:Boolean(canManage)});after=d.paging?.cursors?.after;if(!after)break;}
      return json({message:'Muitos conjuntos; consulte o Gerenciador de Anúncios.'},422);
    }
    if(kind!=='campaign-update'||request.method!=='POST')return json({message:'Método inválido.'},405);
    if(request.headers.get('Origin')!=='https://gestao.example.com'||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({message:'Origem inválida.'},403);
    if(!canManage)return json({message:'Autorize ads_management para editar campanhas.',code:'META_MANAGEMENT_REQUIRED'},403);
    const raw=await request.text();if(raw.length>3000)return json({message:'Solicitação grande demais.'},413);
    let b;try{b=JSON.parse(raw);}catch{return json({message:'Solicitação inválida.'},400);}
    const keys=['accountId','campaignId','targetId','field','value','expected','confirmed','operationId'];
    if(Object.keys(b).some(k=>!keys.includes(k))||!id(b.accountId)||!id(b.campaignId)||!id(b.targetId)||b.confirmed!==true||!/^[-\w]{16,80}$/.test(b.operationId||'')||!['status','daily_budget','lifetime_budget'].includes(b.field))return json({message:'Alteração inválida.'},400);
    if(b.field==='status'?!['ACTIVE','PAUSED'].includes(b.value):!Number.isSafeInteger(b.value)||b.value<100||b.value>100000000)return json({message:'Informe status válido ou orçamento entre R$1,00 e R$1.000.000,00.'},400);
    const campaign=await graph(b.campaignId,{fields:'id,account_id,status,daily_budget,lifetime_budget'});
    if(campaign.account_id!==b.accountId)return json({message:'Campanha não pertence à conta selecionada.'},403);
    if(!['ACTIVE','PAUSED'].includes(campaign.status))return json({message:'Campanha indisponível para edição.'},409);
    let target=campaign;
    if(b.targetId!==b.campaignId){if(b.field==='status')return json({message:'Status disponível somente na campanha.'},400);target=await graph(b.targetId,{fields:'id,account_id,campaign_id,daily_budget,lifetime_budget'});if(target.account_id!==b.accountId||target.campaign_id!==b.campaignId||Number(campaign.daily_budget||campaign.lifetime_budget||0)>0)return json({message:'Conjunto não elegível para este orçamento.'},403);}
    if(b.field!=='status'&&!Number(target[b.field]))return json({message:'Preserve o tipo e o nível do orçamento existente.'},400);
    if(String(target[b.field]??'')!==String(b.expected))return json({message:'O valor mudou na Meta. Reabra a edição e revise novamente.'},409);
    if(String(b.value)===String(b.expected))return json({message:'Nenhuma mudança solicitada.'},400);
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS central_campaign_audit(id TEXT PRIMARY KEY,at INTEGER NOT NULL,actor TEXT NOT NULL,account_id TEXT NOT NULL,campaign_id TEXT NOT NULL,target_id TEXT NOT NULL,field TEXT NOT NULL,before_value TEXT NOT NULL,after_value TEXT NOT NULL,state TEXT NOT NULL)').run();
    const previous=await env.DB.prepare('SELECT state FROM central_campaign_audit WHERE id=?').bind(b.operationId).first();
    if(previous)return json({message:'Operação já registrada ('+previous.state+'). Atualize a campanha antes de tentar novamente.'},409);
    try{await env.DB.prepare('INSERT INTO central_campaign_audit VALUES(?,?,?,?,?,?,?,?,?,?)').bind(b.operationId,Date.now(),env.CENTRAL_ADMIN_EMAIL,b.accountId,b.campaignId,b.targetId,b.field,String(b.expected),String(b.value),'pending').run();}catch{return json({message:'Operação concorrente; atualize a campanha.'},409);}
    // Never automatically retry a mutation whose delivery is uncertain.
    try{const result=await graph(b.targetId,{[b.field]:String(b.value)},'POST');if(result.success!==true)throw Error('Resposta sem confirmação.');const check=await graph(b.targetId,{fields:'id,'+b.field});if(String(check[b.field])!==String(b.value))throw Error('Valor ainda não confirmado pela Meta.');await env.DB.prepare('UPDATE central_campaign_audit SET state=? WHERE id=?').bind('confirmed',b.operationId).run();return json({ok:true,targetId:b.targetId,field:b.field,value:check[b.field]});}
    catch{await env.DB.prepare('UPDATE central_campaign_audit SET state=? WHERE id=?').bind('unconfirmed',b.operationId).run();return json({message:'A alteração não pôde ser confirmada. Consulte o estado atual na Meta antes de repetir.',code:'META_UPDATE_UNCONFIRMED'},502);}
  }catch(e){return json({message:clean(e)},502);}
}
