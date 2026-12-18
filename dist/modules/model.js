import {itemMatches} from './product-links.js';
export const projects=[]; // Lojas reais serão cadastradas após validar a migração.
export function period(params,now=Date.now()){
  const today=new Date(now-10800000).toISOString().slice(0,10),day=s=>Date.parse(s+'T00:00:00-03:00'),shift=(s,n)=>new Date(Date.parse(s+'T12:00:00Z')+n*86400000).toISOString().slice(0,10),preset=params.get('preset')||'today';
  let since=today,until=today;
  if(preset==='maximum')return {preset,start:0,end:day(today)+86400000,since:null,until:today};
  if(preset==='yesterday')since=until=shift(today,-1);
  else if(preset==='yesterday_today')since=shift(today,-1);
  else if(['last7','last15','last30'].includes(preset))since=shift(today,-Number(preset.slice(4))+1);
  else if(preset==='month')since=today.slice(0,7)+'-01';
  else if(preset==='custom'){since=params.get('since');until=params.get('until');}
  else if(preset!=='today')throw Error('Período inválido.');
  const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(day(s))&&new Date(day(s)).toISOString().slice(0,10)===s;
  if(!valid(since)||!valid(until)||since>until||until>today||day(until)-day(since)>(params.get('explorer')==='true'?1096:365)*86400000)throw Error('Selecione datas válidas, até hoje e no máximo 366 dias.');
  return {preset,since,until,start:day(since),end:day(until)+86400000};
}
export function campaignFor(order,campaigns){
  const touch=order.attribution?.last||order.attribution?.first;if(!touch)return null;
  const legacy=String(touch.utm_campaign||'').match(/^.+\|([0-9]{5,30})$/);const id=String(touch.utm_id||legacy?.[1]||'');if(id)return campaigns.find(c=>c.id===id)||null;
  const name=touch.utm_campaign;if(!name)return null;const matches=campaigns.filter(c=>c.name===name);return matches.length===1?matches[0]:null;
}
export function funnelMetrics(row={}){
  const n=v=>Number.isFinite(Number(v))&&Number(v)>=0?Number(v):0;
  const action=names=>{for(const name of names){const a=(row.actions||[]).find(a=>a.action_type===name);if(a)return n(a.value);}return 0;};
  return {clicks:n(row.inline_link_clicks),views:action(['landing_page_view']),checkouts:action(['offsite_conversion.fb_pixel_initiate_checkout','initiate_checkout','omni_initiated_checkout'])};
}
export const matchesSelection=(selection,id)=>selection==='all'||String(selection).split(',').includes(id);
export function selectData(orders,insights,campaigns,mappings,filters){
  const map=new Map(mappings.map(m=>[m.account_id+':'+m.campaign_id,m.project_id]));
  const productMatch=o=>filters.products===undefined||filters.products==='all'||(o.items||[]).some(i=>itemMatches(filters.products,i));
  // productCampaigns: campanhas ligadas aos produtos escolhidos pelos pedidos (conta + ID exatos); restringe gasto e funil.
  const byProduct=c=>!(filters.productCampaigns instanceof Set)||filters.productCampaigns.has(c.account_id+':'+c.id);
  const eligible=c=> (filters.account==='all'||c.account_id===filters.account)&&matchesSelection(filters.campaign,c.id)&&byProduct(c)&&(filters.project==='all'||matchesSelection(filters.project,map.get(c.account_id+':'+c.id)));
  const selectedCampaigns=campaigns.filter(eligible),ids=new Set(selectedCampaigns.map(c=>c.account_id+':'+c.id));
  const selectedOrders=orders.map(o=>{const c=campaignFor(o,campaigns);return {...o,campaign:c?{id:c.id,name:c.name,account_id:c.account_id}:null};}).filter(o=>{
    if(!matchesSelection(filters.project,o.project)||!productMatch(o))return false;
    if(filters.account==='all'&&filters.campaign==='all'&&(!filters.business||filters.business==='all'))return true;
    return o.campaign&&ids.has(o.campaign.account_id+':'+o.campaign.id);
  });
  return {orders:selectedOrders,insights:insights.filter(r=>ids.has(r.account_id+':'+r.campaign_id)),campaigns:selectedCampaigns,unattributed:orders.filter(o=>o.listed!==false&&matchesSelection(filters.project,o.project)&&productMatch(o)&&!campaignFor(o,campaigns)).length};
}
// funnelAvailable: cliques, vis. de página e ICs dependem só da Meta (não do câmbio); aparecem mesmo se o gasto em reais estiver indisponível.
export function summarize(orders,insights,adsAvailable=true,redeliveries=[],funnelAvailable=adsAvailable){
  const s={costs:0,paid:0,pending:0,refused:0,refunded:0,revenue:0,net:0,fees:0,pendingRevenue:0,refusedRevenue:0,refundRevenue:0,estimatedFees:0,pix:orders.filter(o=>o.payment_status!=='REFUSED'&&o.pixInPeriod!==false).length,spend:adsAvailable?0:null,tax:null,profit:null,roi:null,roas:null,margin:null,clicks:funnelAvailable?0:null,views:funnelAvailable?0:null,checkouts:funnelAvailable?0:null,bumps:{},redeliveryCount:0,redeliveryRevenue:0};
  for(const o of orders){if(o.paidInPeriod===false)continue;if(o.payment_status==='PAID'){s.paid++;s.costs+=o.additionalCosts||0;s.revenue+=o.amount;const known=Number.isSafeInteger(o.netAmount);const net=known?o.netAmount:Number.isSafeInteger(o.estimatedNetAmount)?o.estimatedNetAmount:o.amount-Math.round(o.amount*.0799)-149;s.net+=net;s.fees+=o.amount-net;if(!known)s.estimatedFees++;for(const b of o.bumps||[]){const key=o.project+':'+b.key;const v=s.bumps[key]||={title:b.title,project:o.project,quantity:0,revenue:0};v.quantity+=b.quantity;v.revenue+=b.revenue;}}else if(['WAITING_PAYMENT','AUTHORIZED','PROCESSING'].includes(o.payment_status)){s.pending++;s.pendingRevenue+=o.amount;}else if(o.payment_status==='REFUSED'){s.refused++;s.refusedRevenue+=o.amount;}else if(o.payment_status==='REFUNDED'){s.refunded++;s.refundRevenue+=o.amount;}}
  for(const r of redeliveries){s.redeliveryCount++;s.redeliveryRevenue+=r.amount;const known=Number.isSafeInteger(r.netAmount),net=known?r.netAmount:r.amount-Math.round(r.amount*.0799)-149;s.net+=net;s.fees+=r.amount-net;if(!known)s.estimatedFees++;}
  if(funnelAvailable)for(const r of insights){const m=funnelMetrics(r);for(const k of ['clicks','views','checkouts'])s[k]+=m[k];}
  if(adsAvailable){for(const r of insights)s.spend+=Math.round(Number(r.spend||0)*100);s.tax=Math.round(insights.reduce((n,r)=>n+Math.round(Number(r.spend||0)*100)*(r.taxPercent??12)/100,0));s.profit=s.net-s.spend-s.tax-s.costs;s.roi=s.spend?roiFrom(s.net,s.profit):null;s.roas=s.spend?roasFrom(s.revenue,s.spend):null;s.margin=marginFrom(s.net,s.profit);}
  if(orders.some(o=>o.missingFee)){s.net=null;s.fees=null;s.profit=null;s.roi=null;s.margin=null;}
  return s;
}

// ROI espelhado (pedido do proprietário, 18/12/2026): 1 = empate; lucro = 1 + lucro ÷ gastos totais;
// prejuízo = −(1 + prejuízo ÷ gastos totais). Gastos totais = anúncios + imposto Meta + custos = líquido − lucro.
// ROAS igual ao Gerenciador de Anúncios da Meta (pedido do proprietário, 18/12/2026): faturamento bruto ÷ gasto, sem sinal negativo.
// Ex.: gasto R$ 276 e bruto R$ 89,90 → 0,33 (abaixo de 1 = prejuízo, em vermelho). Sem venda: — (a Meta mostra traço sem compra).
// ROI e margem não existem no Gerenciador; ficam com a regra do painel e sem venda também mostram —. unit é aceito e ignorado (compatibilidade).
export function roiFrom(net,profit){if(net==null||profit==null)return null;const costs=net-profit;if(!(costs>0)||!(net>0))return null;return net>=costs?net/costs:-(costs/net);}
export function roasFrom(revenue,spend){if(revenue==null||spend==null||!(spend>0)||!(revenue>0))return null;return revenue/spend;}
export function marginFrom(net,profit){if(net==null||profit==null||!(net>0))return null;return profit/net;}
