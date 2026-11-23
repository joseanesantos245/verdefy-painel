// Leitura em lote da Marketing API para várias contas numa única requisição Graph (/?batch=).
// Motivo: o painel consultava cada conta separadamente (token, cache, Graph e gravação por conta)
// e estourava o limite de subrequests do Worker com muitas contas, apagando gasto e funil.
// Autenticação e conexão são verificadas por centralMeta antes desta função.
const json=(d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
const MAX_ACCOUNTS=100,MAX_PAGES=50,BATCH_SIZE=50;
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
const clean=m=>String(m||'Confira a conexão e permissões.').replace(/[A-Za-z0-9_-]{40,}/g,'[omitido]').slice(0,350);
class BatchError extends Error{constructor(status,body){super(body.message);this.status=status;this.body=body;}}

export async function graphBatch(env,token,urls,fetcher=fetch){
 const version=env.META_GRAPH_API_VERSION||'v26.0',out=[];
 for(let i=0;i<urls.length;i+=BATCH_SIZE){
  const chunk=urls.slice(i,i+BATCH_SIZE);
  const body=new URLSearchParams({batch:JSON.stringify(chunk.map(relative_url=>({method:'GET',relative_url}))),include_headers:'false'});
  let response,data;
  try{response=await fetcher('https://graph.facebook.com/'+version+'/',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(25000)});data=await response.json();}
  catch{throw new BatchError(502,{message:'A Meta não respondeu à consulta em lote. Tente atualizar.',code:'META_READ_ERROR'});}
  if(!response.ok||!Array.isArray(data))throw new BatchError(502,{message:'A Meta não autorizou a consulta em lote (código '+String(data?.error?.code||response.status)+'): '+clean(data?.error?.message),code:'META_READ_ERROR'});
  for(let j=0;j<chunk.length;j++){const item=data[j];let parsed=null;try{parsed=item&&typeof item.body==='string'?JSON.parse(item.body):null;}catch{parsed=null;}out.push({status:item?.code||0,data:parsed});}
 }
 return out;
}

// items: [{account, edge, params, core}] — core são campos mínimos usados se a Meta recusar campos estendidos.
export async function batchRead(env,token,kind,items,fetcher=fetch){

 const state=items.map(it=>({...it,fields:it.params.fields,after:null,rows:[],pages:0,fallback:false,done:false}));
 for(let round=0;round<MAX_PAGES*2;round++){
  const pending=state.filter(s=>!s.done);
  if(!pending.length)return state.flatMap(s=>s.rows.map(r=>({...r,account_id:s.account})));
  const urls=pending.map(s=>{const q=new URLSearchParams({...s.params,fields:s.fields,...(s.after?{after:s.after}:{})});return 'act_'+s.account+'/'+s.edge+'?'+q;});
  const results=await graphBatch(env,token,urls,fetcher);
  results.forEach((r,i)=>{
   const s=pending[i],error=r.data?.error;
   if(error&&[100,200].includes(error.code)&&s.core&&!s.fallback){s.fallback=true;s.fields=s.core;return;}
   if(r.status!==200||error||!Array.isArray(r.data?.data))throw new BatchError(502,{message:'A Meta não autorizou a consulta '+kind+' da conta '+s.account+' (código '+String(error?.code||r.status||'sem resposta')+'): '+clean(error?.message),code:'META_READ_ERROR'});
   s.rows.push(...r.data.data);s.pages++;
   if(!r.data.paging?.next){s.done=true;return;}
   const after=r.data.paging.cursors?.after;
   if(!after||s.pages>=MAX_PAGES)throw new BatchError(422,{message:kind==='hourly'?'Relatório horário extenso; reduza o período.':'Consulta extensa; reduza o período.'});
   s.after=after;
  });
 }
 throw new BatchError(422,{message:'Consulta extensa; reduza o período.'});
}

// Monta os itens a partir da URL (accounts=1,2,3 ou ranges=conta:inicio:fim) e executa.
export function batchItems(kind,url){
 if(kind==='hourly'){
  const ranges=String(url.searchParams.get('ranges')||'').split(',').filter(Boolean);
  if(!ranges.length||ranges.length>MAX_ACCOUNTS)return {error:'Consulta inválida.'};
  const items=[];
  for(const value of ranges){const [account,since,until]=value.split(':');if(!/^\d{5,30}$/.test(account||'')||!validDay(since)||!validDay(until)||since>until||Date.parse(until)-Date.parse(since)>31*86400000)return {error:'Datas horárias inválidas; escolha até 31 dias.'};
   items.push({account,edge:'insights',params:{fields:'campaign_id,account_id,spend,date_start,date_stop',level:'campaign',breakdowns:'hourly_stats_aggregated_by_advertiser_time_zone',time_increment:'1',time_range:JSON.stringify({since,until}),limit:'500'}});}
  return {items};
 }
 const accounts=[...new Set(String(url.searchParams.get('accounts')||'').split(',').filter(Boolean))];
 if(!accounts.length||accounts.length>MAX_ACCOUNTS||accounts.some(a=>!/^\d{5,30}$/.test(a)))return {error:'Consulta inválida.'};
 let params,core;
 if(kind==='campaigns'){core='id,name,status,effective_status,account_id,daily_budget,lifetime_budget,objective';params={fields:core+',created_time,bid_strategy',limit:'100'};}
 else if(kind==='insights'){
  core='campaign_id,campaign_name,account_id,spend,inline_link_clicks,actions,action_values,impressions,reach,inline_link_click_ctr,cpm,cost_per_inline_link_click';
  params={fields:core+',video_play_actions,video_p75_watched_actions,frequency',level:'campaign',limit:'100'};
  if(url.searchParams.get('maximum')==='true')params.date_preset='maximum';
  else{const since=url.searchParams.get('since'),until=url.searchParams.get('until');if(!/^\d{4}-\d{2}-\d{2}$/.test(since||'')||!/^\d{4}-\d{2}-\d{2}$/.test(until||'')||since>until)return {error:'Datas inválidas.'};params.time_range=JSON.stringify({since,until});}
 }else return {error:'Consulta inválida.'};
 return {items:accounts.map(account=>({account,edge:kind,params,core}))};
}

export async function runBatch(env,token,kind,items,fetcher=fetch){
 try{return json({data:await batchRead(env,token,kind,items,fetcher)});}
 catch(error){if(error instanceof BatchError)return json(error.body,error.status);throw error;}
}
