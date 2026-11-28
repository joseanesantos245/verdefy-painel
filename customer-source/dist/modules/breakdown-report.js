// Relatório por criativo (anúncio) e por posicionamento: gasto Meta cruzado com vendas atribuídas por ID exato.
import {summarize} from './model.js';
const trackingId=v=>/^\d{5,30}$/.test(v||'')?v:String(v||'').match(/^.+\|(\d{5,30})$/)?.[1]||'';
const creativeName=v=>String(v||'').split('|')[0].trim();
const norm=v=>v.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const PLATFORMS={facebook:'Facebook',instagram:'Instagram',messenger:'Messenger',audience_network:'Audience Network',threads:'Threads',whatsapp:'WhatsApp'};
const POSITIONS={feed:'Feed',stories:'Stories',reels:'Reels',explore:'Explorar',explore_home:'Explorar (início)',profile_feed:'Feed do perfil',marketplace:'Marketplace',video_feeds:'Vídeos',search:'Busca',right_hand_column:'Coluna direita',instream_video:'Vídeo in-stream',inbox:'Caixa de entrada',classic:'Clássico',rewarded_video:'Vídeo premiado',reels_overlay:'Reels (sobreposição)',ig_search:'Busca',profile_reels:'Reels do perfil',an_classic:'Clássico'};
// Meta: publisher_platform + platform_position.  Link: {{placement}} como "Instagram_Stories" ou "Facebook_Mobile_Feed".
export function placementKey(platform,position){
 const p=String(platform||'').toLowerCase();let pos=String(position||'').toLowerCase().replace(/^(instagram|facebook|messenger)_/,'');
 if(pos==='story')pos='stories';if(pos==='facebook_reels'||pos==='instagram_reels')pos='reels';
 return p&&pos?p+'_'+pos:'';
}
export function placementFromTerm(term){
 const t=String(term||'').toLowerCase().replace(/[\s-]+/g,'_').replace(/_(mobile|desktop)_/,'_');
 const m=t.match(/^(facebook|instagram|messenger|audience_network|threads|whatsapp)_(.+)$/);if(!m)return '';
 let pos=m[2].replace(/^(instagram|facebook)_/,'');if(pos==='story')pos='stories';
 return m[1]+'_'+pos;
}
export function placementLabel(key){const m=key.match(/^(facebook|instagram|messenger|audience_network|threads|whatsapp)_(.+)$/);if(!m)return key||'Sem posicionamento';return (PLATFORMS[m[1]]||m[1])+' · '+(POSITIONS[m[2]]||m[2].replace(/_/g,' '));}

// orders e insights já recortados pelos filtros e com gasto em BRL.
export function breakdownReport(by,orders,insights,financialAvailable=true){
 const groups=new Map(),adKey=new Map();
 const group=(key,label)=>{if(!groups.has(key))groups.set(key,{key,label,orders:[],insights:[],ads:new Set()});return groups.get(key);};
 for(const r of insights){
  let key,label;
  if(by==='ad'){label=creativeName(r.ad_name)||r.ad_id;key='c:'+norm(label);adKey.set(String(r.ad_id),key);}
  else{key=placementKey(r.publisher_platform,r.platform_position)||'other';label=placementLabel(key);}
  const g=group(key,label);g.insights.push(r);if(r.ad_id)g.ads.add(String(r.ad_id));
 }
 for(const o of orders){
  const t=o.attribution?.last||{};let key,label;
  if(by==='ad'){const id=trackingId(t.utm_content);key=adKey.get(id);if(!key){label=creativeName(t.utm_content);key=label?'c:'+norm(label):'none';label=label||'Sem criativo identificado';}}
  else{key=placementFromTerm(t.utm_term)||'none';label=key==='none'?'Sem posicionamento no link':placementLabel(key);}
  group(key,label).orders.push(o);
 }
 const rows=[...groups.values()].map(g=>{const s=summarize(g.orders,g.insights,financialAvailable);return {key:g.key,label:g.label,ads:g.ads.size,spend:s.spend,revenue:s.revenue,net:s.net,profit:s.profit,roi:s.roi,roas:s.roas,paid:s.paid,pix:s.pix,cpa:s.paid&&s.spend!=null?s.spend/s.paid:null,clicks:s.clicks,impressions:g.insights.reduce((a,r)=>a+(Number(r.impressions)||0),0)};});
 return rows.filter(r=>(r.spend||0)>0||(r.paid||0)>0||(r.pix||0)>0).sort((a,b)=>(b.spend||0)-(a.spend||0)||(b.revenue||0)-(a.revenue||0));
}
