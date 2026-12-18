// Atribuição pelo comprador: liga um Pix/venda sem UTM ao último pedido do MESMO comprador que veio de anúncio.
// Caso típico: clicou no anúncio, gerou Pix, não pagou; depois comprou pelo link do WhatsApp (outro navegador, sem UTM).
// Identidade só por igualdade exata de identificadores já criptografados pela loja (e-mail/telefone/ID em SHA-256),
// do ID anônimo do Verdefy ou do cookie _fbp. Nunca por nome ou valor parecido.
// Guardado: apenas SHA-256 de (loja + identificador), por 30 dias. Quem recusou cookies de marketing não entra.
export const UTM_KEYS=['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
export const ATTRIBUTION_WINDOW=30*86400000;
const HEX=/^[a-f0-9]{64}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,FBP=/^fb\.\d\.\d{10,13}\.\d{1,20}$/;
export const hasUtm=t=>UTM_KEYS.some(k=>t?.[k]);
async function sha256(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function attributionKeys(source,hashed={},tracking={}){
 const raw=new Set();
 for(const k of ['em','ph','external_id'])for(const v of [hashed?.[k]].flat())if(typeof v==='string'&&HEX.test(v))raw.add(k+':'+v);
 if(UUID.test(tracking?.visitor_id||''))raw.add('vid:'+tracking.visitor_id.toLowerCase());
 if(FBP.test(tracking?.fbp||''))raw.add('fbp:'+tracking.fbp);
 return Promise.all([...raw].slice(0,8).map(r=>sha256('verdefy-attr:'+source+':'+r)));
}
export async function initAttribution(db){await db.prepare('CREATE TABLE IF NOT EXISTS customer_attribution(source TEXT NOT NULL,key TEXT NOT NULL,at INTEGER NOT NULL,order_id TEXT NOT NULL,tracking TEXT NOT NULL,PRIMARY KEY(source,key))').run();}
// Devolve o pedido com a campanha herdada (ou o mesmo pedido). Pedido com UTM vira a referência mais recente do comprador.
export async function applyAttribution(db,d,browser={},now=Date.now()){
 if(browser.consent==='denied'||!d?.source)return d;
 const keys=await attributionKeys(d.source,browser.hashed,d.tracking);if(!keys.length)return d;
 await initAttribution(db);
 const at=Math.min(Date.parse(d.createdAt||d.paidAt)||now,now);
 if(hasUtm(d.tracking)){
  const t=JSON.stringify({...Object.fromEntries(UTM_KEYS.map(k=>[k,d.tracking[k]||''])),fbc:d.tracking.fbc||browser.fbc||''});
  await db.batch(keys.map(k=>db.prepare('INSERT INTO customer_attribution VALUES(?,?,?,?,?) ON CONFLICT(source,key) DO UPDATE SET at=excluded.at,order_id=excluded.order_id,tracking=excluded.tracking WHERE excluded.at>=customer_attribution.at').bind(d.source,k,at,d.orderId,t)));
  return d;
 }
 const ph=keys.map(()=>'?').join(',');
 const r=await db.prepare('SELECT order_id,at,tracking FROM customer_attribution WHERE source=? AND key IN ('+ph+') AND order_id<>? AND at>=? AND at<=? ORDER BY at DESC LIMIT 1').bind(d.source,...keys,d.orderId,at-ATTRIBUTION_WINDOW,at+300000).first();
 if(!r)return d;
 const t=JSON.parse(r.tracking);
 return {...d,tracking:{...d.tracking,...Object.fromEntries(UTM_KEYS.map(k=>[k,String(t[k]||'').slice(0,300)])),fbc:d.tracking?.fbc||String(t.fbc||'').slice(0,300)},attribution:{by:'customer',orderId:r.order_id,at:new Date(r.at).toISOString()}};
}
export async function purgeAttribution(db,now=Date.now()){await initAttribution(db);await db.prepare('DELETE FROM customer_attribution WHERE at<?').bind(now-ATTRIBUTION_WINDOW).run();}
