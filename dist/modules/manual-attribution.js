// Venda não trackeada: venda paga que chegou ao Verdefy sem ID de campanha (utm_id ou "nome|ID" em utm_campaign).
// O proprietário escolhe campanha, conjunto e anúncio da própria conta; os IDs e nomes são conferidos na Meta pelo servidor.
// Nada é inferido por nome parecido; nenhum evento é reenviado à Meta.
const ID=/^\d{5,30}$/;
export const trackingId=v=>ID.test(v||'')?v:String(v||'').match(/^.+\|(\d{5,30})$/)?.[1]||'';
export const campaignIdOf=t=>t?.utm_id&&ID.test(String(t.utm_id))?String(t.utm_id):trackingId(t?.utm_campaign);
export function untrackedSales(orders){
 return (orders||[]).filter(o=>o.payment_status==='PAID'&&o.paidInPeriod!==false&&o.listed!==false&&!campaignIdOf(o.attribution?.last)).map(o=>({source:o.project,orderId:o.id,sourceName:o.sourceName||'',amount:o.amount,paidAt:o.paid_at,items:(o.items||[]).slice(0,3).map(i=>String(i.title||'').slice(0,120))})).sort((a,b)=>b.paidAt-a.paidAt).slice(0,200);
}
const clean=s=>String(s||'').replace(/\|/g,'/').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,200);
export function parseManual(body){
 const b=body&&typeof body==='object'?body:{};const ok=v=>v==null||v===''||ID.test(String(v));
 if(!/^[-\w]{1,100}$/.test(b.source||'')||!/^[-\w]{1,100}$/.test(b.orderId||'')||!/^\d{1,30}$/.test(String(b.account||'').replace(/^act_/,''))||!ID.test(String(b.campaign||''))||!ok(b.adset)||!ok(b.ad)||b.ad&&!b.adset)throw Error('Escolha a campanha (e, se souber, o conjunto e o anúncio) da conta.');
 const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');if(!day(b.since)||!day(b.until))throw Error('Período inválido.');
 return {source:b.source,orderId:b.orderId,account:String(b.account),campaign:String(b.campaign),adset:b.adset?String(b.adset):'',ad:b.ad?String(b.ad):'',since:b.since,until:b.until};
}
// rows(level,params) consulta a Meta pelo conector; devolve {campaign,adset,ad} com nomes, ou erro se algo não pertencer à conta.
export async function verifyChoice(m,rows){
 const find=async(level,params,id,check)=>{const r=(await rows(level,params)).find(n=>String(n.id)===id&&check(n));if(!r)throw Error('Escolha não encontrada nesta conta da Meta. Atualize a lista e tente de novo.');return r;};
 const campaign=await find('campaigns',{},m.campaign,()=>true);
 const adset=m.adset?await find('adsets',{campaign:m.campaign},m.adset,n=>String(n.campaign_id)===m.campaign):null;
 const ad=m.ad?await find('ads',{campaign:m.campaign,adset:m.adset},m.ad,n=>String(n.adset_id)===m.adset&&String(n.campaign_id)===m.campaign):null;
 return {campaign:{id:m.campaign,name:clean(campaign.name)},adset:adset&&{id:m.adset,name:clean(adset.name)},ad:ad&&{id:m.ad,name:clean(ad.name)}};
}
// Grava na venda (e no Pix do mesmo pedido). Só vale para venda paga sem campanha ou já atribuída manualmente.
export async function saveManual(db,m,choice,by,now=Date.now()){
 const row=await db.prepare('SELECT body FROM verdefy_sales WHERE source=? AND order_id=?').bind(m.source,m.orderId).first();
 if(!row)throw Object.assign(Error('Venda não encontrada.'),{status:404});
 const body=JSON.parse(row.body),t=body.tracking||{};
 if(campaignIdOf(t)&&!body.manualAttribution)throw Object.assign(Error('Esta venda já veio com campanha do anúncio; não foi alterada.'),{status:409});
 const original=body.manualAttribution?.original||Object.fromEntries(['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term'].map(k=>[k,t[k]||'']));
 const tracking={...t,utm_id:choice.campaign.id,utm_source:'manual',utm_campaign:choice.campaign.name+'|'+choice.campaign.id,utm_medium:choice.adset?choice.adset.name+'|'+choice.adset.id:'',utm_content:choice.ad?choice.ad.name+'|'+choice.ad.id:'',utm_term:''};
 const manualAttribution={by:String(by||'').slice(0,200),at:new Date(now).toISOString(),account:m.account,original};
 const next={...body,tracking,manualAttribution};
 await db.batch([db.prepare('UPDATE verdefy_sales SET body=? WHERE source=? AND order_id=?').bind(JSON.stringify(next),m.source,m.orderId),db.prepare("UPDATE verdefy_pix_orders SET body=json_set(body,'$.tracking',json(?),'$.manualAttribution',json(?)) WHERE source=? AND order_id=?").bind(JSON.stringify(tracking),JSON.stringify(manualAttribution),m.source,m.orderId)]);
 return {ok:true,tracking:{utm_campaign:tracking.utm_campaign,utm_medium:tracking.utm_medium,utm_content:tracking.utm_content}};
}
