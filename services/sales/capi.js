import {allowedTrackerOrigin} from './origins.js';
import {hasTokens,pixelToken,sendWithToken} from './capi-token.js';
export async function initCapi(db){await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS capi_health(id INTEGER PRIMARY KEY,status TEXT NOT NULL,at INTEGER NOT NULL)'),db.prepare('CREATE TABLE IF NOT EXISTS capi_destinations(tracker_id TEXT PRIMARY KEY,account_id TEXT NOT NULL,pixel_id TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,cutoff INTEGER NOT NULL DEFAULT 0)'),db.prepare('CREATE TABLE IF NOT EXISTS capi_outbox(event_id TEXT NOT NULL,pixel_id TEXT NOT NULL,body TEXT NOT NULL,state TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL,lease_until INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(event_id,pixel_id))'),db.prepare('CREATE TABLE IF NOT EXISTS capi_attempts(event_id TEXT NOT NULL,pixel_id TEXT NOT NULL,event_name TEXT NOT NULL,at INTEGER NOT NULL,state TEXT NOT NULL,code INTEGER)')]);await db.batch([db.prepare('CREATE INDEX IF NOT EXISTS capi_outbox_state_next ON capi_outbox(state,next_at)'),db.prepare('CREATE INDEX IF NOT EXISTS capi_attempts_at ON capi_attempts(at)')]);}
// Campos de correspondência aceitos só como SHA-256 (hex) calculado pela loja: e-mail, telefone, nome, sobrenome, cidade, UF, CEP, país e ID do cliente.
const HASHED=['em','ph','fn','ln','ct','st','zp','country','external_id'];
// Eventos que chegam do rastreador do site. Purchase (pago) só sai do servidor, a partir do pedido confirmado.
// AddPaymentInfo sai do servidor quando o Pix é gerado e também pode vir do site (data-verdefy-event), nunca dos dois.
export const BROWSER_EVENTS=['PageView','ViewContent','AddToCart','InitiateCheckout','AddPaymentInfo','Search','Lead','Contact','CompleteRegistration','AddToWishlist'];
const EVENTS=[...BROWSER_EVENTS,'Purchase'];
// custom_data dos eventos do site: só campos de produto/busca que a Meta usa. Valor em reais (decimal), nunca dado do cliente.
export function customData(c){
 if(!c||typeof c!=='object'||Array.isArray(c))return {};
 const out={},text=v=>typeof v==='string'&&v.trim()?v.trim().slice(0,200):undefined;
 if(typeof c.value==='number'&&Number.isFinite(c.value)&&c.value>0&&c.value<1e7)out.value=Math.round(c.value*100)/100;
 if(/^[A-Z]{3}$/.test(c.currency||''))out.currency=c.currency;else if(out.value)out.currency='BRL';
 if(Array.isArray(c.content_ids)){const ids=c.content_ids.filter(v=>typeof v==='string'&&v.trim()).slice(0,20).map(v=>v.trim().slice(0,100));if(ids.length)out.content_ids=ids;}
 for(const k of ['content_name','content_category','search_string'])if(text(c[k]))out[k]=text(c[k]);
 if(['product','product_group'].includes(c.content_type))out.content_type=c.content_type;
 if(Number.isInteger(c.num_items)&&c.num_items>0&&c.num_items<=1000)out.num_items=c.num_items;
 if(Array.isArray(c.contents)){
  const contents=c.contents.filter(i=>i&&(typeof i.id==='string'||typeof i.id==='number')&&String(i.id).trim()).slice(0,20).map(i=>{
   const item={id:String(i.id).trim().slice(0,100),quantity:Number.isInteger(i.quantity)&&i.quantity>0&&i.quantity<=1000?i.quantity:1};
   if(typeof i.item_price==='number'&&Number.isFinite(i.item_price)&&i.item_price>0&&i.item_price<1e7)item.item_price=Math.round(i.item_price*100)/100;
   return item;
  });
  if(contents.length){out.contents=contents;if(!out.content_ids)out.content_ids=contents.map(i=>i.id);if(!out.num_items)out.num_items=contents.reduce((n,i)=>n+i.quantity,0);if(!out.content_type)out.content_type='product';}
 }
 if(typeof c.order_id==='string'&&c.order_id.trim())out.order_id=c.order_id.trim().slice(0,100);
 return out;
}
// Itens do pedido (produto/quantidade/título) viram contents/content_ids/num_items da Meta.
export function orderCustom(items,orderId){
 const list=(Array.isArray(items)?items:[]).filter(i=>i&&String(i.productId||i.id||'').trim()).slice(0,20);
 const contents=list.map(i=>({id:String(i.productId||i.id).trim().slice(0,100),quantity:Math.max(1,Math.min(1000,Number(i.quantity)||1))}));
 const out={content_type:'product'};
 if(contents.length){out.contents=contents;out.content_ids=contents.map(i=>i.id);out.num_items=contents.reduce((n,i)=>n+i.quantity,0);}
 const names=list.map(i=>String(i.title||'').trim()).filter(Boolean);
 if(names.length===1)out.content_name=names[0].slice(0,200);
 if(orderId)out.order_id=String(orderId).slice(0,100);
 return out;
}
const sha256=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const fbId=v=>typeof v==='string'&&/^fb\.\d+\.\d+\.[\w.-]{1,500}$/.test(v)?v:undefined;
// Retorna o motivo para diagnostico; nunca inclui token nem dados pessoais.
export async function enqueueCapi(db,{tracker,eventId,name,at,value,currency='BRL',url,user={},custom,items,orderId}){
 if(!EVENTS.includes(name)||!eventId||!Number.isFinite(at))return 'invalid';
 // LGPD: quem recusou cookies de marketing não tem eventos enviados à Meta.
 if(user.consent==='denied')return 'no_consent';
 if(!tracker)return 'no_tracker';
 await initCapi(db);const d=await db.prepare('SELECT * FROM capi_destinations WHERE tracker_id=?').bind(tracker).first();if(!d)return 'no_destination';if(!d.enabled)return 'inactive';if(at<d.cutoff)return 'before_cutoff';
 const pixel=await db.prepare('SELECT id,origin FROM tracking_pixels WHERE id=?').bind(tracker).first();if(!pixel)return 'unknown_tracker';let source;try{source=new URL(url||pixel.origin);if(!await allowedTrackerOrigin(db,pixel,source.origin))return 'origin_mismatch';}catch{return 'origin_mismatch';}
 const browser={fbp:fbId(user.fbp),fbc:fbId(user.fbc),client_ip_address:user.client_ip_address,client_user_agent:user.client_user_agent};
 const hashed=Object.fromEntries(HASHED.map(k=>[k,user.hashed?.[k]]).filter(([,v])=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)));
 // ID anônimo do navegador (UUID do rastreador) vira external_id cifrado; soma-se ao ID de cliente que a loja já mandou cifrado.
 if(typeof user.visitorId==='string'&&/^[-a-f0-9]{36}$/.test(user.visitorId)){const visitor=await sha256(user.visitorId.toLowerCase());hashed.external_id=hashed.external_id&&hashed.external_id!==visitor?[hashed.external_id,visitor]:visitor;}
 const data={event_name:name,event_id:eventId,event_time:Math.floor(at/1000),action_source:'website',event_source_url:source.origin+source.pathname,user_data:{...Object.fromEntries(Object.entries(browser).filter(([,v])=>typeof v==='string'&&v.length&&v.length<=1000)),...hashed}};
 if(name==='Purchase'||name==='AddPaymentInfo'&&Number.isSafeInteger(value)){if(!Number.isSafeInteger(value)||value<=0||!/^[A-Z]{3}$/.test(currency||''))return 'invalid';data.custom_data={...orderCustom(items,orderId),...customData(custom),value:value/100,currency};}
 else{const extra=customData(custom);if(Object.keys(extra).length)data.custom_data=extra;}
 const r=await db.prepare("INSERT INTO capi_outbox(event_id,pixel_id,body,state,next_at) VALUES(?,?,?,'pending',?) ON CONFLICT(event_id,pixel_id) DO NOTHING").bind(eventId,d.pixel_id,JSON.stringify(data),Date.now()).run();return r.meta?.changes===0?'duplicate':'queued';
}
// Pausa o destino e cancela pendencias ainda nao enviadas, para que uma reativacao futura nao envie eventos do periodo pausado.
export async function pauseDestination(db,tracker){
 await initCapi(db);const d=await db.prepare('SELECT * FROM capi_destinations WHERE tracker_id=?').bind(tracker).first();if(!d)return null;
 await db.prepare('UPDATE capi_destinations SET enabled=0 WHERE tracker_id=?').bind(tracker).run();
 const r=await db.prepare("UPDATE capi_outbox SET state='cancelled',body='{}' WHERE pixel_id=? AND state='pending' AND NOT EXISTS(SELECT 1 FROM capi_destinations o WHERE o.pixel_id=capi_outbox.pixel_id AND o.enabled=1)").bind(d.pixel_id).run();
 return {enabled:false,cancelled:r.meta?.changes||0};
}
// Dois caminhos: Pixel com token próprio (informado no painel) vai direto à Meta; os demais usam a conexão geral (login da Meta).
export async function drainCapi(env){await initCapi(env.DB);let general=Boolean(env.META_CAPI);if(env.META_CAPI&&typeof env.META_CAPI.status==='function'){let status;try{status=await env.META_CAPI.status();}catch{status={connected:false};}await env.DB.prepare('INSERT INTO capi_health VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,at=excluded.at').bind(JSON.stringify(status),Date.now()).run();general=Boolean(status.connected);}const direct=await hasTokens(env.DB);if(!general&&!direct)return {configured:false};const now=Date.now();await env.DB.prepare("UPDATE capi_outbox SET state='uncertain',lease_until=0 WHERE state='sending' AND lease_until<=?").bind(now).run();// Limpeza de registros antigos só uma vez por hora (o cron roda a cada minuto e isso lia a fila inteira).
if(now%3600000<60000){await env.DB.prepare("UPDATE capi_outbox SET body='{}' WHERE state IN ('uncertain','failed') AND next_at<? AND body<>'{}'").bind(now-7*86400000).run();await env.DB.prepare("UPDATE capi_outbox SET state='expired',body='{}' WHERE state='pending' AND json_extract(body,'$.event_time')<?").bind(Math.floor(now/1000)-7*86400).run();await env.DB.prepare('DELETE FROM capi_attempts WHERE at<?').bind(now-30*86400000).run();}const rows=(await env.DB.prepare("SELECT * FROM capi_outbox WHERE state='pending' AND next_at<=? AND lease_until<=? AND EXISTS(SELECT 1 FROM capi_destinations d WHERE d.pixel_id=capi_outbox.pixel_id AND d.enabled=1) ORDER BY next_at LIMIT 50").bind(now,now).all()).results;let accepted=0;
 const record=(r,name,state,code=null)=>env.DB.prepare('INSERT INTO capi_attempts VALUES(?,?,?,?,?,?)').bind(r.event_id,r.pixel_id,name,Date.now(),state,code).run();
 const tokens=new Map(),tokenFor=async pixel=>{if(!direct)return null;if(!tokens.has(pixel))tokens.set(pixel,await pixelToken(env,env.DB,pixel).catch(()=>null));return tokens.get(pixel);};
 const deliver=async r=>{const token=await tokenFor(r.pixel_id);if(!token&&!general)return;const lease=Date.now()+120000;const claim=await env.DB.prepare("UPDATE capi_outbox SET state='sending',lease_until=?,attempts=attempts+1 WHERE event_id=? AND pixel_id=? AND state='pending' AND lease_until<=?").bind(lease,r.event_id,r.pixel_id,Date.now()).run();if(!claim.meta.changes)return;const event=JSON.parse(r.body);
 try{const result=token?await sendWithToken(env,r.pixel_id,token,event):await env.META_CAPI.sendEvent(r.pixel_id,event);const retry=!result.accepted&&result.retryable===true&&r.attempts<5;const state=result.accepted?'accepted':retry?'pending':'failed';const next=retry?Date.now()+Math.min(3600000,60000*2**r.attempts):Date.now();await env.DB.prepare('UPDATE capi_outbox SET state=?,body=?,lease_until=0,next_at=? WHERE event_id=? AND pixel_id=? AND lease_until=?').bind(state,retry?r.body:'{}',next,r.event_id,r.pixel_id,lease).run();await record(r,event.event_name,retry?'retrying':state,Number.isSafeInteger(result.code)?result.code:null);if(result.accepted)accepted++;}catch{await env.DB.prepare("UPDATE capi_outbox SET state='uncertain',lease_until=0 WHERE event_id=? AND pixel_id=? AND lease_until=?").bind(r.event_id,r.pixel_id,lease).run();await record(r,event.event_name,'uncertain');}
 };
 let index=0;await Promise.all(Array.from({length:Math.min(3,rows.length)},async()=>{while(index<rows.length){const r=rows[index++];await deliver(r);}}));return {accepted};}
