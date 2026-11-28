import {columnSales} from './column-sales.js';
import {summarize,funnelMetrics} from './model.js';
export function campaignReport(campaigns,orders,insights,available,fees=[]){
  const action=(row,field,names)=>{for(const name of names){const value=row[field]?.find(a=>a.action_type===name);if(value)return Number(value.value)||0;}return 0;};
  return campaigns.map(c=>{
    const rows=insights.filter(r=>r.account_id===c.account_id&&r.campaign_id===c.id),matches=o=>o.campaign?.id===c.id&&o.campaign?.account_id===c.account_id;
    const stats=summarize(orders.filter(matches),rows,available,fees.filter(matches));
    let impressions=0,reach=0,purchases=0,purchaseValue=0,results=0;
    const purchaseNames=['offsite_conversion.fb_pixel_purchase','purchase','omni_purchase'];
    const resultNames=c.objective==='OUTCOME_ENGAGEMENT'?['like','page_engagement']:purchaseNames;
    for(const r of rows){impressions+=Number(r.impressions)||0;reach+=Number(r.reach)||0;purchases+=action(r,'actions',purchaseNames);purchaseValue+=Math.round(action(r,'action_values',purchaseNames)*100);results+=action(r,'actions',resultNames);}
    const ratio=(a,b)=>available&&b?a/b:null;
    return {...c,stats,...columnSales(orders.filter(matches)),insightRows:available?rows:null,meta:{available,impressions:available?impressions:null,reach:available?reach:null,results:available?results:null,resultLabel:c.objective==='OUTCOME_ENGAGEMENT'?'Engajamento Meta':'Compras Meta',purchaseValue:available?purchaseValue:null,costPerResult:ratio(stats.spend,results),roas:ratio(purchaseValue,stats.spend),ctr:ratio(stats.clicks,impressions),cpm:ratio(stats.spend*1000,impressions),cpc:ratio(stats.spend,stats.clicks),connectRate:ratio(stats.views,stats.clicks),checkoutRate:ratio(stats.checkouts,stats.views),purchaseRate:ratio(stats.pix,stats.checkouts),approvalRate:stats.pix?stats.paid/stats.pix:null}};
  });
}
