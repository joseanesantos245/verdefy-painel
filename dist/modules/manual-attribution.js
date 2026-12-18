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
 const b=body&&typeof body==='object'?body:{};const id=v=>String(v??'').replace(/\s+/g,'');const ok=v=>!id(v)||ID.test(id(v));
 if(!/^[-\w]{1,100}$/.test(b.source||'')||!/^[-\w]{1,100}$/.test(b.orderId||'')||!/^\d{1,30}$/.test(String(b.account||'').replace(/^act_/,''))||!ok(b.campaign)||!ok(b.adset)||!ok(b.ad)||!(id(b.campaign)||id(b.adset)||id(b.ad)))throw Error('Escolha ou digite o código da campanha, do conjunto ou do anúncio (só números).');
 const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');if(!day(b.since)||!day(b.until))throw Error('Período inválido.');
 return {source:b.source,orderId:b.orderId,account:String(b.account),campaign:id(b.campaign),adset:id(b.adset),ad:id(b.ad),since:b.since,until:b.until};
}
// rows(level,params) consulta a Meta pelo conector; devolve {campaign,adset,ad} com nomes, ou erro se algo não pertencer à conta.
// Aceita só o código do anúncio (ou do conjunto): campanha e conjunto vêm do próprio anúncio na Meta, nunca de nome parecido.
export async function verifyChoice(m,rows){
 const scope=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v));
 const find=async(level,params,wanted,check,label)=>{const r=(await rows(level,scope(params))).find(n=>String(n.id)===wanted&&check(n));if(!r)throw Error('Código '+wanted+' ('+label+') não encontrado nesta conta da Meta'+(m.campaign||m.adset?' ou não pertence à campanha/conjunto informados':'')+'.');return r;};
 let campaignId=m.campaign,adsetId=m.adset,ad=null,adset=null;
 if(m.ad){ad=await find('ads',{campaign:campaignId,adset:adsetId},m.ad,n=>(!adsetId||String(n.adset_id)===adsetId)&&(!campaignId||String(n.campaign_id)===campaignId),'anúncio');adsetId=String(ad.adset_id||'');campaignId=campaignId||String(ad.campaign_id||'');if(!ID.test(adsetId)||!ID.test(campaignId))throw Error('A Meta não informou o conjunto/campanha deste anúncio.');}
 if(adsetId){adset=await find('adsets',{campaign:campaignId},adsetId,n=>!campaignId||String(n.campaign_id)===campaignId,'conjunto');campaignId=campaignId||String(adset.campaign_id||'');if(!ID.test(campaignId))throw Error('A Meta não informou a campanha deste conjunto.');}
 const campaign=await find('campaigns',{},campaignId,()=>true,'campanha');
 return {campaign:{id:campaignId,name:clean(campaign.name)},adset:adset&&{id:adsetId,name:clean(adset.name)},ad:ad&&{id:m.ad,name:clean(ad.name)}};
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
