import {campaignManagement} from './central-campaigns.js';
import {verifyAccess} from './central-auth.js';
const json=(d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
export async function centralMeta(request,env,connection,oauth={}){
  if(request.method!=='GET'&&!(request.method==='POST'&&new URL(request.url).pathname.endsWith('/campaign-update')))return json({message:'Somente leitura.'},405);
  if(!env.CENTRAL_ACCESS_AUD||!await verifyAccess(request,{CF_ACCESS_TEAM_DOMAIN:env.CENTRAL_TEAM_DOMAIN,CF_ACCESS_AUD:env.CENTRAL_ACCESS_AUD,ADMIN_EMAIL:env.CENTRAL_ADMIN_EMAIL}))return json({message:'Não autorizado.'},401);
  const url=new URL(request.url),kind=url.pathname.split('/').pop(),account=url.searchParams.get('account');
  if(['permissions','campaign-detail','campaign-update'].includes(kind))return campaignManagement(request,env,connection);
  if(kind==='connect'&&oauth.connect)return oauth.connect(request);
  if(kind==='callback'&&oauth.callback)return oauth.callback(request);
  if(kind==='status'){const c=await connection();return json({connected:Boolean(c.token),source:c.source||'legacy',expiresAt:c.expiresAt||null});}
  if(!['accounts','businesses','campaigns','insights'].includes(kind)||['campaigns','insights'].includes(kind)&&!/^\d{5,30}$/.test(account||''))return json({message:'Consulta inválida.'},400);
  const params=kind==='accounts'?{fields:'id,name,currency,timezone_name,account_status,business{id,name}'}:kind==='businesses'?{fields:'id,name'}:kind==='campaigns'?{fields:'id,name,status,effective_status,account_id,daily_budget,lifetime_budget,objective'}:{fields:'campaign_id,campaign_name,account_id,spend,inline_link_clicks,actions,action_values,impressions,reach,inline_link_click_ctr,cpm,cost_per_inline_link_click',level:'campaign'};
  if(kind==='insights'){if(url.searchParams.get('maximum')==='true')params.date_preset='maximum';else{const since=url.searchParams.get('since'),until=url.searchParams.get('until');if(!/^\d{4}-\d{2}-\d{2}$/.test(since||'')||!/^\d{4}-\d{2}-\d{2}$/.test(until||'')||since>until)return json({message:'Datas inválidas.'},400);params.time_range=JSON.stringify({since,until});}}
  const {token}=await connection();if(!token)return json({message:'Reconecte sua conta Facebook no painel anterior.'},503);
  const endpoint=kind==='accounts'?'me/adaccounts':kind==='businesses'?'me/businesses':'act_'+account+'/'+kind;
  let after;const results=[];for(let page=0;page<50;page++){const target=new URL('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/'+endpoint);for(const [key,value]of Object.entries({...params,limit:'100',...(after?{after}:{})}))target.searchParams.set(key,value);let response=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)}),data=await response.json();if(kind==='accounts'&&data.error?.code===100){target.searchParams.set('fields','id,name,currency,timezone_name,account_status');response=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)});data=await response.json();}if(!response.ok||data.error)return json({message:'A Meta não autorizou a consulta '+kind+' (código '+String(data.error?.code||response.status)+'): '+String(data.error?.message||'Confira a conexão e permissões.').replace(/[A-Za-z0-9_-]{40,}/g,'[omitido]').slice(0,350),code:'META_READ_ERROR'},502);results.push(...(data.data||[]));if(!data.paging?.next)return json({data:results});after=data.paging.cursors?.after;if(!after)break;}
  return json({message:'Consulta extensa; reduza o período.'},422);
}
