import {roiFrom,roasFrom,marginFrom} from './model.js';
// Linha de totais das tabelas de campanhas/conjuntos/anúncios.
// Somas só do que é somável; taxas são recalculadas a partir das somas (nunca média de médias).
// Coluna sem nenhum valor disponível fica null ("—"), sem inventar zero.
const ADDITIVE=['budget','paid','individualSales','productCosts','spend','revenue','net','profit','pending','pendingRevenue','totalSales','refused','refunded','refundRevenue','tax','pix','metaPurchases','conversations','leads','ic','clicks','impressions','views','videoPlays','video3','video75','followers'];
const divide=(a,b)=>a==null||b==null||b===0?null:a/b;
export function metricTotals(values){
 const t={};
 for(const id of ADDITIVE){const list=values.map(v=>v?.[id]).filter(v=>typeof v==='number'&&Number.isFinite(v));t[id]=list.length?list.reduce((a,b)=>a+b,0):null;}
 // Valor das compras Meta = ROAS Meta × gasto de cada linha.
 const purchaseRows=values.filter(v=>Number.isFinite(v?.roasMeta)&&Number.isFinite(v?.spend));
 const purchaseValue=purchaseRows.length?purchaseRows.reduce((a,v)=>a+v.roasMeta*v.spend,0):null;
 const s=t.spend;
 Object.assign(t,{
  cpa:divide(s,t.paid),roas:roasFrom(t.revenue,s,1),margin:s?marginFrom(t.net,t.profit,1):divide(t.profit,t.net),roi:s?roiFrom(t.net,t.profit,1):null,
  cpp:divide(s,t.pending),cpt:divide(s,t.totalSales),cpaMeta:divide(s,t.metaPurchases),roasMeta:divide(purchaseValue,s),
  costConversation:divide(s,t.conversations),cpl:divide(s,t.leads),cpi:divide(s,t.ic),cpc:divide(s,t.clicks),ctr:divide(t.clicks,t.impressions),
  cpm:s==null||!t.impressions?null:s/t.impressions*1000,cpv:divide(s,t.views),icr:divide(t.ic,t.views),connection:divide(t.views,t.clicks),
  conversion:divide(t.paid,t.views),checkoutConversion:divide(t.paid,t.ic),clickConversion:divide(t.paid,t.clicks),
  retention:divide(t.video3,t.videoPlays),hook:divide(t.video3,t.impressions),hold:divide(t.video75,t.impressions),bodyConversion:divide(t.metaPurchases,t.video75),
  bodyRetention:divide(t.video75,t.videoPlays),cta:divide(t.clicks,t.video75),playRate:divide(t.videoPlays,t.impressions),retention75:divide(t.video75,t.videoPlays),costFollower:divide(s,t.followers)
 });
 return t;
}
