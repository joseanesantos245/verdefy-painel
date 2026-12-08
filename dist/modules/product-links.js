import {campaignFor,matchesSelection} from './model.js';
// Produtos vendidos, montados a partir dos pedidos recebidos (Pix gerado e vendas confirmadas).
// Identidade: o ID do produto quando a loja envia; sem ID, o nome exato do item (variações com nomes diferentes
// ficam separadas; nada é agrupado por nome parecido). A chave enviada no filtro é um código curto dessa identidade.
// Cada produto fica ligado às campanhas dos pedidos em que apareceu, pelo mesmo vínculo exato dos pedidos (utm_id).

function hash(text,seed){let h=seed>>>0;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h.toString(16).padStart(8,'0');}
export function productIdentity(item){
 const id=String(item?.productId??'').trim(),title=String(item?.title??'').trim();
 return id?'id:'+id:title?'title:'+title:null;
}
export function productKey(item){const identity=productIdentity(item);return identity?'p'+hash(identity,2166136261)+hash(identity,3735928559):null;}
// Aceita a chave nova (código do produto vendido) e o ID original (lojas cadastradas na configuração).
export function itemMatches(selection,item){
 if(selection===undefined||selection==='all')return true;
 const key=productKey(item);
 return Boolean(key&&matchesSelection(selection,key))||Boolean(item?.productId&&matchesSelection(selection,String(item.productId)));
}

// Projeto (grupo) de cada produto, por regra exata: o prefixo do ID do produto antes de ":" (ex.: "moldes-natal:combo"
// → moldes-natal), definido pela própria loja. IDs antigos sem ":" entram no projeto quando começam exatamente por um
// prefixo já usado pela loja seguido de "-" ou "_" (ex.: "moldes-natal-combo"). Sem isso, a integração que enviou o pedido.
// Nada por nome parecido: só o ID do produto, nunca o título.
const humanize=key=>String(key).replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim().replace(/(^|\s)\S/g,c=>c.toLocaleUpperCase('pt-BR'));
export function productGroup(item,source,sourceNames=new Map(),namespaces=[]){
 const id=String(item?.productId??'').trim(),lower=id.toLowerCase();
 const ns=id.includes(':')?id.slice(0,id.indexOf(':')).trim():namespaces.filter(n=>lower.startsWith(n+'-')||lower.startsWith(n+'_')).sort((a,b)=>b.length-a.length)[0]||'';
 const key=(ns||String(source||'').trim()||'sem-origem').toLowerCase();
 const named=sourceNames.get(key);
 return {id:'g'+hash(key,2166136261),name:/^src_/.test(key)?(named||'Integração sem nome'):key==='sem-origem'?'Sem origem':humanize(key)};
}
const legacyId=v=>String(v||'').match(/\|([0-9]{5,30})$/)?.[1]||'';
const touchOf=order=>order.attribution?.last||order.attribution?.first||order.tracking||null;
// orders: [{items,tracking|attribution,at,source}] já sem repetição. campaigns: catálogo da Meta (para o vínculo exato).
// pixelCampaigns: pixel do site → IDs de campanha vistos nas visitas desse site (utm_id). Liga o produto às campanhas que
// levam ao site onde ele foi vendido (pixel registrado no pedido), mesmo quando o Pix chega sem UTM.
export function soldProducts(orders,campaigns=[],sourceNames=new Map(),pixelCampaigns=new Map()){
 const byKey=new Map(),namespaces=[...new Set(orders.flatMap(o=>(Array.isArray(o.items)?o.items:[]).map(i=>String(i?.productId??'').trim()).filter(id=>id.includes(':')).map(id=>id.slice(0,id.indexOf(':')).trim().toLowerCase()).filter(Boolean)))];
 for(const order of orders){
  const touch=order.attribution||{last:order.tracking||null},campaign=campaignFor({attribution:touch},campaigns),pixel=String(touchOf(order)?.verdefy_pixel||'').trim();
  const seen=new Set();
  for(const item of Array.isArray(order.items)?order.items:[]){
   const key=productKey(item);if(!key||seen.has(key))continue;seen.add(key);
   let p=byKey.get(key);if(!p){p={id:key,group:productGroup(item,order.source,sourceNames,namespaces),name:String(item.title||'').trim()||String(item.productId),productId:String(item.productId||'').trim()||null,kind:'sold',projects:[],orders:0,lastAt:0,campaignKeys:new Set(),pixelSet:new Set()};byKey.set(key,p);}
   p.orders++;const at=Number(order.at)||0;if(at>=p.lastAt){p.lastAt=at;if(item.title)p.name=String(item.title).trim();}
   if(campaign)p.campaignKeys.add(campaign.account_id+':'+campaign.id);
   if(pixel)p.pixelSet.add(pixel);
  }
 }
 // Projeto: as variações de um mesmo projeto compartilham os pixels (sites) dele.
 const groupPixels=new Map();for(const p of byKey.values()){const set=groupPixels.get(p.group.id)||new Set();for(const x of p.pixelSet)set.add(x);groupPixels.set(p.group.id,set);}
 for(const p of byKey.values())for(const x of groupPixels.get(p.group.id)||[]){p.pixelSet.add(x);for(const id of pixelCampaigns.get(x)||[])for(const c of campaigns)if(c.id===id)p.campaignKeys.add(c.account_id+':'+c.id);}
 return [...byKey.values()].sort((a,b)=>b.lastAt-a.lastAt||b.orders-a.orders||a.name.localeCompare(b.name,'pt-BR'))
  .map(({campaignKeys,pixelSet,...p})=>({...p,pixels:[...pixelSet],campaigns:[...campaignKeys].map(k=>{const [account_id,id]=k.split(':');return {account_id,id};})}));
}

// Campanhas ligadas aos produtos escolhidos (conta + ID). null quando o filtro não restringe produtos.
export function productCampaignKeys(products,selection){
 if(selection===undefined||selection==='all')return null;
 const chosen=new Set(String(selection).split(',').filter(Boolean)),keys=new Set();
 for(const p of products)if(chosen.has(p.id))for(const c of p.campaigns||[])keys.add(c.account_id+':'+c.id);
 return keys;
}

// Pixels (sites) dos produtos escolhidos. null quando o filtro não restringe produtos.
export function productPixels(products,selection){
 if(selection===undefined||selection==='all')return null;
 const chosen=new Set(String(selection).split(',').filter(Boolean)),pixels=new Set();
 for(const p of products)if(chosen.has(p.id))for(const x of p.pixels||[])pixels.add(x);
 return pixels;
}

// Lê do banco central todos os pedidos (Pix gerado e vendas), um por loja+pedido.
export async function readSoldProducts(db,campaigns){
 let rows;
 try{rows=(await db.prepare("SELECT source,order_id,json_extract(body,'$.items') AS items,json_extract(body,'$.tracking') AS tracking,at FROM (SELECT source,order_id,body,created_at AS at FROM verdefy_pix_orders UNION ALL SELECT source,order_id,body,paid_at AS at FROM verdefy_sales) ORDER BY at DESC LIMIT 50000").all()).results;}
 catch(e){if(/no such table/i.test(String(e?.message||e)))return [];throw e;}
 const orders=new Map();
 for(const r of rows){const key=r.source+'\u0000'+r.order_id;if(orders.has(key))continue;let items=[],tracking=null;try{items=JSON.parse(r.items||'[]');}catch{}try{tracking=r.tracking?JSON.parse(r.tracking):null;}catch{}orders.set(key,{items,tracking,at:r.at,source:r.source});}
 const names=new Map();try{for(const r of (await db.prepare('SELECT source,name FROM api_credentials').all()).results)if(r.source&&r.name)names.set(String(r.source).toLowerCase(),String(r.name));}catch{}
 const pixelCampaigns=new Map();
 try{for(const r of (await db.prepare("SELECT DISTINCT pixel_id,json_extract(tracking,'$.utm_id') AS utm_id,json_extract(tracking,'$.utm_campaign') AS utm_campaign FROM tracking_events WHERE coalesce(json_extract(tracking,'$.utm_id'),'')<>'' OR json_extract(tracking,'$.utm_campaign') LIKE '%|%'").all()).results){const id=/^[0-9]{5,30}$/.test(String(r.utm_id||''))?String(r.utm_id):legacyId(r.utm_campaign);if(!id||!r.pixel_id)continue;if(!pixelCampaigns.has(r.pixel_id))pixelCampaigns.set(r.pixel_id,new Set());pixelCampaigns.get(r.pixel_id).add(id);}}
 catch(e){if(!/no such table/i.test(String(e?.message||e)))throw e;}
 return soldProducts([...orders.values()],campaigns,names,pixelCampaigns);
}
