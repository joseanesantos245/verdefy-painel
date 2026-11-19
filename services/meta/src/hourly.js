// Read-only Marketing API report. Authentication is enforced by centralMeta before this handler.
export async function readHourly(url,env,connection){
 const json=(d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
 const account=url.searchParams.get('account'),since=url.searchParams.get('since'),until=url.searchParams.get('until');
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
 if(!/^\d{5,30}$/.test(account||'')||!valid(since)||!valid(until)||since>until||Date.parse(until)-Date.parse(since)>31*86400000)return json({message:'Datas horárias inválidas; escolha até 31 dias.'},400);
 const {token}=await connection();if(!token)return json({message:'Reconecte seu Facebook em Integrações.'},503);
 const params={fields:'campaign_id,account_id,spend,date_start,date_stop',level:'campaign',breakdowns:'hourly_stats_aggregated_by_advertiser_time_zone',time_increment:'1',time_range:JSON.stringify({since,until}),limit:'500'};
 let after;const results=[];
 for(let page=0;page<50;page++){
  const target=new URL('https://graph.facebook.com/'+(env.META_GRAPH_API_VERSION||'v26.0')+'/act_'+account+'/insights');
  for(const [k,v]of Object.entries({...params,...(after?{after}:{})}))target.searchParams.set(k,v);
  const r=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)}),d=await r.json();
  if(!r.ok||d.error)return json({message:'Não foi possível consultar o gasto Meta por hora (código '+String(d.error?.code||r.status)+'). Confira a conexão ou reduza o período.'},502);
  if(!Array.isArray(d.data))return json({message:'A Meta retornou um relatório horário inválido.'},502);
  results.push(...d.data);if(!d.paging?.next)return json({data:results});
  after=d.paging.cursors?.after;if(!after)break;
 }
 return json({message:'Relatório horário extenso; reduza o período.'},422);
}
