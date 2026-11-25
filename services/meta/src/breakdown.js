// Gasto Meta por anúncio (criativo) ou por posicionamento, para cruzar com as vendas atribuídas por ID exato.
const json=(d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
export async function readBreakdown(url,env,token){
 const account=url.searchParams.get('account'),by=url.searchParams.get('by'),since=url.searchParams.get('since'),until=url.searchParams.get('until');
 if(!/^\d{5,30}$/.test(account||'')||!['ad','placement'].includes(by)||!/^\d{4}-\d{2}-\d{2}$/.test(since||'')||!/^\d{4}-\d{2}-\d{2}$/.test(until||'')||since>until)return json({message:'Consulta inválida.'},400);
 const params=by==='ad'?{level:'ad',fields:'ad_id,ad_name,adset_id,campaign_id,spend,impressions,inline_link_clicks,actions,action_values'}:{level:'campaign',breakdowns:'publisher_platform,platform_position',fields:'campaign_id,spend,impressions,inline_link_clicks,actions,action_values'};
 params.time_range=JSON.stringify({since,until});
 let after;const rows=[];
 for(let page=0;page<50;page++){
  const target=new URL('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/act_'+account+'/insights');
  for(const [k,v]of Object.entries({...params,limit:'500',...(after?{after}:{})}))target.searchParams.set(k,v);
  const r=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)}),d=await r.json().catch(()=>({}));
  if(!r.ok||d.error)return json({message:'A Meta não autorizou o detalhamento (código '+String(d.error?.code||r.status)+').',code:'META_READ_ERROR'},502);
  rows.push(...(d.data||[]));if(!d.paging?.next)return json({data:rows.map(x=>({...x,account_id:account}))});after=d.paging.cursors?.after;if(!after)break;
 }
 return json({message:'Consulta extensa; reduza o período.'},422);
}
