import {metaReadCache} from './read-cache.js';
import {readHourly} from './hourly.js';
import {exploreMeta} from './explorer.js';
import {campaignManagement} from './central-campaigns.js';
import {adRulesApi} from './ad-rules.js';
import {verifyAccess} from './central-auth.js';
import {batchItems,runBatch} from './batch-read.js';
import {readBreakdown} from './breakdown.js';
const json=(d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
export async function centralMeta(request,env,connection,oauth={}){
  const pathname=new URL(request.url).pathname;
  const adRulesPath=pathname==='/api/central-meta/ad-rules'||pathname.startsWith('/api/central-meta/ad-rules/');
  if(!adRulesPath&&request.method!=='GET'&&!(request.method==='POST'&&pathname.endsWith('/campaign-update')))return json({message:'Somente leitura.'},405);
  if(adRulesPath&&!['GET','POST','PUT','DELETE'].includes(request.method))return json({message:'Método inválido.'},405);
  if(!env.CENTRAL_ACCESS_AUD||!await verifyAccess(request,{CF_ACCESS_TEAM_DOMAIN:env.CENTRAL_TEAM_DOMAIN,CF_ACCESS_AUD:env.CENTRAL_ACCESS_AUD,ADMIN_EMAIL:env.CENTRAL_ADMIN_EMAIL,SESSION_SIGNING_KEY:env.SESSION_SIGNING_KEY}))return json({message:'Não autorizado.'},401);
  const url=new URL(request.url),kind=url.pathname.split('/').pop(),account=url.searchParams.get('account');
  if(['insights','campaigns'].includes(kind)&&url.searchParams.has('accounts')||kind==='hourly'&&url.searchParams.has('ranges')){
    const built=batchItems(kind,url);if(built.error)return json({message:built.error},400);
    const {token}=await connection();if(!token)return json({message:'Conecte seu Facebook em Integrações para carregar BMs, contas e campanhas.'},503);
    return metaReadCache(request,env,token,()=>runBatch(env,token,kind,built.items));
  }
  if(kind==='hourly'){const c=await connection();return metaReadCache(request,env,c.token,()=>readHourly(url,env,async()=>c));}
  if(kind==='explorer')return exploreMeta(request,env,connection);
  if(kind==='breakdown'){const {token}=await connection();if(!token)return json({message:'Conecte seu Facebook em Integrações.'},503);return metaReadCache(request,env,token,()=>readBreakdown(url,env,token));}
  if(adRulesPath)return adRulesApi(request,env,connection);
  if(['permissions','campaign-detail','campaign-update'].includes(kind))return campaignManagement(request,env,connection);
  if(kind==='connect'&&oauth.connect)return oauth.connect(request);
  if(kind==='callback'&&oauth.callback)return oauth.callback(request);
  if(kind==='status'){const c=await connection();let profile=null;if(c.token){try{const r=await fetch('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/me?fields=id,name',{headers:{Authorization:'Bearer '+c.token},signal:AbortSignal.timeout(7000)});const d=await r.json();if(r.ok&&d.id&&d.name)profile={id:String(d.id),name:String(d.name).slice(0,200)};}catch{}}return json({connected:Boolean(c.token),profile,source:c.source||'legacy',expiresAt:c.expiresAt||null,configured:Boolean(env.META_APP_SECRET&&env.META_TOKEN_ENCRYPTION_KEY)});}
  if(!['accounts','businesses','campaigns','insights','pixels'].includes(kind)||['campaigns','insights','pixels'].includes(kind)&&!/^\d{5,30}$/.test(account||''))return json({message:'Consulta inválida.'},400);
  const params=kind==='pixels'?{fields:'id,name'}:kind==='accounts'?{fields:'id,name,currency,timezone_name,account_status,business{id,name}'}:kind==='businesses'?{fields:'id,name'}:kind==='campaigns'?{fields:'id,name,status,effective_status,account_id,daily_budget,lifetime_budget,objective'}:{fields:'campaign_id,campaign_name,account_id,spend,inline_link_clicks,actions,action_values,impressions,reach,inline_link_click_ctr,cpm,cost_per_inline_link_click',level:'campaign'};
  if(kind==='insights'){if(url.searchParams.get('maximum')==='true')params.date_preset='maximum';else{const since=url.searchParams.get('since'),until=url.searchParams.get('until');if(!/^\d{4}-\d{2}-\d{2}$/.test(since||'')||!/^\d{4}-\d{2}-\d{2}$/.test(until||'')||since>until)return json({message:'Datas inválidas.'},400);params.time_range=JSON.stringify({since,until});}}
  const {token}=await connection();if(!token)return json({message:'Conecte seu Facebook em Integrações para carregar BMs, contas e campanhas.'},503);
  return metaReadCache(request,env,token,async()=>{
  const coreFields=params.fields;if(kind==='accounts')params.fields+=',amount_spent,created_time';if(kind==='insights')params.fields+=',video_play_actions,video_p75_watched_actions,frequency';if(kind==='campaigns')params.fields+=',created_time,bid_strategy';
  const endpoint=kind==='accounts'?'me/adaccounts':kind==='businesses'?'me/businesses':'act_'+account+'/'+(kind==='pixels'?'adspixels':kind);
  let after;const results=[];for(let page=0;page<50;page++){const target=new URL('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/'+endpoint);for(const [key,value]of Object.entries({...params,limit:'100',...(after?{after}:{})}))target.searchParams.set(key,value);let response=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)}),data=await response.json();if((kind==='accounts'&&[100,200].includes(data.error?.code))||(['campaigns','insights'].includes(kind)&&[100,200].includes(data.error?.code))){target.searchParams.set('fields',coreFields);response=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)});data=await response.json();if(kind==='accounts'&&data.error?.code===100){target.searchParams.set('fields','id,name,currency,timezone_name,account_status');response=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)});data=await response.json();}}if(!response.ok||data.error)return json({message:'A Meta não autorizou a consulta '+kind+' (código '+String(data.error?.code||response.status)+'): '+String(data.error?.message||'Confira a conexão e permissões.').replace(/[A-Za-z0-9_-]{40,}/g,'[omitido]').slice(0,350),code:'META_READ_ERROR'},502);results.push(...(data.data||[]));if(!data.paging?.next)return json({data:results});after=data.paging.cursors?.after;if(!after)break;}
  return json({message:'Consulta extensa; reduza o período.'},422);
  });
}
