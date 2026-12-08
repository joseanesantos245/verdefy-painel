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

// orders: [{items,tracking|attribution,at}] já sem repetição. campaigns: catálogo da Meta (para o vínculo exato).
export function soldProducts(orders,campaigns=[]){
 const byKey=new Map();
 for(const order of orders){
  const touch=order.attribution||{last:order.tracking||null},campaign=campaignFor({attribution:touch},campaigns);
  const seen=new Set();
  for(const item of Array.isArray(order.items)?order.items:[]){
   const key=productKey(item);if(!key||seen.has(key))continue;seen.add(key);
   let p=byKey.get(key);if(!p){p={id:key,name:String(item.title||'').trim()||String(item.productId),productId:String(item.productId||'').trim()||null,kind:'sold',projects:[],orders:0,lastAt:0,campaignKeys:new Set()};byKey.set(key,p);}
   p.orders++;const at=Number(order.at)||0;if(at>=p.lastAt){p.lastAt=at;if(item.title)p.name=String(item.title).trim();}
   if(campaign)p.campaignKeys.add(campaign.account_id+':'+campaign.id);
  }
 }
 return [...byKey.values()].sort((a,b)=>b.lastAt-a.lastAt||b.orders-a.orders||a.name.localeCompare(b.name,'pt-BR'))
  .map(({campaignKeys,...p})=>({...p,campaigns:[...campaignKeys].map(k=>{const [account_id,id]=k.split(':');return {account_id,id};})}));
}

// Campanhas ligadas aos produtos escolhidos (conta + ID). null quando o filtro não restringe produtos.
export function productCampaignKeys(products,selection){
 if(selection===undefined||selection==='all')return null;
 const chosen=new Set(String(selection).split(',').filter(Boolean)),keys=new Set();
 for(const p of products)if(chosen.has(p.id))for(const c of p.campaigns||[])keys.add(c.account_id+':'+c.id);
 return keys;
}

// Lê do banco central todos os pedidos (Pix gerado e vendas), um por loja+pedido.
export async function readSoldProducts(db,campaigns){
 let rows;
 try{rows=(await db.prepare("SELECT source,order_id,json_extract(body,'$.items') AS items,json_extract(body,'$.tracking') AS tracking,at FROM (SELECT source,order_id,body,created_at AS at FROM verdefy_pix_orders UNION ALL SELECT source,order_id,body,paid_at AS at FROM verdefy_sales) ORDER BY at DESC LIMIT 50000").all()).results;}
 catch(e){if(/no such table/i.test(String(e?.message||e)))return [];throw e;}
 const orders=new Map();
 for(const r of rows){const key=r.source+'\u0000'+r.order_id;if(orders.has(key))continue;let items=[],tracking=null;try{items=JSON.parse(r.items||'[]');}catch{}try{tracking=r.tracking?JSON.parse(r.tracking):null;}catch{}orders.set(key,{items,tracking,at:r.at});}
 return soldProducts([...orders.values()],campaigns);
}
