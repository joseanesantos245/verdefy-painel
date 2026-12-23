import {recordDiagnostic} from '../../dist/modules/integration-tests.js';
import {trackerOrigins,allowedTrackerOrigin,claimableOrigin} from './origins.js';
import {queuePush,drainPush} from './push.js';
import {enqueueCapi,drainCapi,BROWSER_EVENTS} from './capi.js';
import {installConsent} from './consent.js';
import {tokenHash,initIntegrations} from '../../dist/modules/integration-settings.js';
import {installTracker} from './tracker.js';
import {applyAttribution,purgeAttribution} from './attribution.js';
// verdefy_sales guarda pagamentos confirmados (e estornos desses pagamentos); verdefy_pix_orders guarda Pix gerados pelo gateway.
export async function initSales(db){await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))'),db.prepare('CREATE TABLE IF NOT EXISTS verdefy_pix_orders(source TEXT NOT NULL,order_id TEXT NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,amount INTEGER NOT NULL,body TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(source,order_id))')]);await db.prepare('CREATE INDEX IF NOT EXISTS verdefy_pix_orders_created ON verdefy_pix_orders(created_at)').run();}
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=Date.now()+300000;
export function validateSale(d,source='gokoco',{inferSource=false}={}){
 const status=d?.status;const provider=d?.confirmedByProvider===true;
 const adminPaid=status==='paid'&&source==='gokoco'&&d.confirmedByProvider===false&&d.confirmationSource==='admin';
 const eventSource=inferSource&&d?.source===undefined?source:d?.source;
 if(eventSource!==source||!['pending','expired','paid','refunded'].includes(status)||!/^[-\w]{1,100}$/.test(d.orderId||'')||!/^[A-Z]{3}$/.test(d.currency||'')||!Number.isSafeInteger(d.amount)||d.amount<=0||d.amount>100000000)throw Error('Venda confirmada inválida.');
 if(status==='pending'&&!date(d.createdAt))throw Error('Pix gerado sem data válida.');
 if(status==='expired'&&(!provider||!date(d.createdAt)))throw Error('Expiração não confirmada.');
 if(status==='paid'&&(!(provider||adminPaid)||!date(d.paidAt)))throw Error('Venda confirmada inválida.');
 if(status==='refunded'&&(!provider||d.paidAt!=null&&!date(d.paidAt)||d.refundedAt!=null&&!date(d.refundedAt)))throw Error('Estorno não confirmado.');
 if(d.netAmount!==null&&d.netAmount!==undefined&&(!Number.isSafeInteger(d.netAmount)||d.netAmount<0||d.netAmount>d.amount))throw Error('Líquido inválido.');
 if(d.eventId!==undefined&&d.eventId!==null&&!/^[\w:.-]{1,100}$/.test(d.eventId))throw Error('event_id inválido.');
 const paidAt=status==='paid'||status==='refunded'&&d.paidAt?d.paidAt:null;
 return {source,orderId:d.orderId,status,confirmationSource:status==='pending'?'gateway_pix':adminPaid?'admin':'provider',currency:d.currency,amount:d.amount,netAmount:d.netAmount??null,paidAt,createdAt:date(d.createdAt)?d.createdAt:paidAt,...(status==='refunded'?{refundedAt:d.refundedAt||null}:{}),eventId:d.eventId||'purchase:'+source+':'+d.orderId,gateway:String(d.gateway||'').slice(0,50),items:(d.items||[]).slice(0,50).map(i=>({productId:String(i.productId||'').slice(0,80),title:String(i.title||'').slice(0,200),quantity:Math.max(1,Math.min(1000,Number(i.quantity)||1))})),tracking:{...Object.fromEntries(['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term','verdefy_pixel','fbp','fbc','visitor_id','landing_page','referrer','session_id'].map(k=>[k,String(d.tracking?.[k]||'').slice(0,k==='fbc'?500:300)])),...(d.tracking?.hashed&&typeof d.tracking.hashed==='object'?{hashed:Object.fromEntries(['em','ph','fn','ln','ct','st','zp','country','external_id'].map(k=>[k,d.tracking.hashed[k]]).filter(([,v])=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)))}:{})}};
}
// Estados avancam somente: pending -> expired -> paid -> refunded. Avisos atrasados nao revertem pagamento nem estorno.
// Dados do navegador + identificadores do comprador já criptografados (SHA-256) pela loja; nada em texto puro é guardado.
function capiUser(browser={},tracking={}){return {fbp:browser.fbp||tracking?.fbp,fbc:browser.fbc||tracking?.fbc,client_ip_address:browser.ip,client_user_agent:browser.user_agent,consent:browser.consent,hashed:browser.hashed||tracking?.hashed,visitorId:tracking?.visitor_id||browser.visitor_id||browser.visitorId};}
// Fallback de tracker pela credencial da loja: venda sem verdefy_pixel usa o
// tracker ligado à origem (tracking_pixel_sources) somente se houver exatamente 1.
// Tracker de outra origem é recusado. Toda rejeição fica registrada (nunca silêncio).
async function resolverTracker(db,source,informado){
 try{
  if(informado){
   const ligado=await db.prepare('SELECT source FROM tracking_pixel_sources WHERE pixel_id=?').bind(informado).first().catch(()=>null);
   if(ligado&&ligado.source!==source)return {tracker:null,motivo:'tracker_other_source'};
   return {tracker:informado};
  }
  const ligados=await db.prepare('SELECT pixel_id FROM tracking_pixel_sources WHERE source=?').bind(source).all().catch(()=>({results:[]}));
  if(ligados.results.length===1)return {tracker:ligados.results[0].pixel_id,fallback:true};
  if(ligados.results.length>1)return {tracker:null,motivo:'ambiguous_tracker'};
  return {tracker:null,motivo:'no_tracker'};
 }catch{return {tracker:informado||null};}
}
async function registrarRejeicao(db,source,orderId,eventName,reason){
 try{
  await db.prepare('CREATE TABLE IF NOT EXISTS capi_rejections(source TEXT,order_id TEXT,event_name TEXT,reason TEXT,at INTEGER)').run();
  await db.prepare('INSERT INTO capi_rejections VALUES(?,?,?,?,?)').bind(source,orderId,eventName,reason,Date.now()).run();
 }catch{}
 console.log(JSON.stringify({alerta:'capi_rejeitado',source,orderId,eventName,reason}));
}
async function enfileirar(db,d,browser,name,extra){
 const resolvido=await resolverTracker(db,d.source,d.tracking?.verdefy_pixel);
 if(!resolvido.tracker){await registrarRejeicao(db,d.source,d.orderId,name,resolvido.motivo||'no_tracker');return resolvido.motivo||'no_tracker';}
 const capi=await enqueueCapi(db,{tracker:resolvido.tracker,...extra,user:capiUser(browser,d.tracking)}).catch(()=>'error');
 if(!['queued','duplicate'].includes(capi))await registrarRejeicao(db,d.source,d.orderId,name,capi);
 return capi;
}
export async function storeOrder(db,d,browser={},options={}){
 await initSales(db);const now=Date.now(),key=[d.source,d.orderId];
 const saleOf=async()=>{const r=await db.prepare("SELECT coalesce(json_extract(body,'$.status'),'paid') AS status,body FROM verdefy_sales WHERE source=? AND order_id=?").bind(...key).first();return r?{status:r.status,body:JSON.parse(r.body)}:null;};
 if(d.status==='pending'||d.status==='expired'){
  // Pix sem UTM herda a campanha do último pedido do mesmo comprador vindo de anúncio (ver attribution.js).
  if(d.status==='pending')d=await applyAttribution(db,d,browser,now).catch(()=>d);
  const sale=await saleOf();const initial=sale?sale.status:d.status;
  const r=await db.prepare("INSERT INTO verdefy_pix_orders VALUES(?,?,?,?,?,?,?) ON CONFLICT(source,order_id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at WHERE verdefy_pix_orders.status='pending' AND excluded.status='expired'").bind(...key,Date.parse(d.createdAt),initial,d.amount,JSON.stringify(d),now).run();
  // Pix gerado vira AddPaymentInfo no servidor (o Pixel do navegador não envia esse evento, então não há duplicidade).
  let capi;if(options.pixEvents&&d.status==='pending'&&r.meta.changes!==0&&!sale)capi=await enfileirar(db,d,browser,'AddPaymentInfo',{eventId:'pix_generated:'+d.source+':'+d.orderId,name:'AddPaymentInfo',currency:d.currency||'BRL',at:Date.parse(d.createdAt),value:d.amount,items:d.items,orderId:d.orderId,url:browser.source_url});
  return {duplicate:r.meta.changes===0,state:sale?sale.status:d.status,...(capi?{capi}:{})};
 }
 if(d.status==='paid'){
  // Preserva rastreamento do mesmo pedido; nenhuma inferencia por nome.
  const previous=await db.prepare('SELECT body FROM verdefy_pix_orders WHERE source=? AND order_id=?').bind(...key).first();
  if(previous){const saved=JSON.parse(previous.body).tracking||{};d={...d,tracking:{...saved,...Object.fromEntries(Object.entries(d.tracking||{}).filter(([,v])=>v!==''&&v!=null))},...(JSON.parse(previous.body).attribution?{attribution:JSON.parse(previous.body).attribution}:{})};}
  d=await applyAttribution(db,d,browser,now).catch(()=>d);
  const r=await db.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?) ON CONFLICT(source,order_id) DO NOTHING').bind(...key,Date.parse(d.paidAt),JSON.stringify(d)).run();
  await db.prepare("UPDATE verdefy_pix_orders SET status='paid',updated_at=? WHERE source=? AND order_id=? AND status IN ('pending','expired')").bind(now,...key).run();
  const sale=await saleOf();let capi;
  // Purchase central para gateway ou admin gokoco explicitamente autorizado; event_id vem do primeiro registro, estavel em reenvios.
  if(sale.status==='paid')capi=await enfileirar(db,sale.body,browser,'Purchase',{eventId:sale.body.eventId||'purchase:'+d.source+':'+d.orderId,name:'Purchase',currency:sale.body.currency||'BRL',at:Date.parse(sale.body.paidAt),value:sale.body.amount,items:sale.body.items,orderId:d.orderId,url:browser.source_url});
  return {duplicate:r.meta.changes===0,state:sale.status,...(capi?{capi}:{})};
 }
 const refundedAt=d.refundedAt||null,detectedAt=new Date(now).toISOString();
 const r=await db.prepare("UPDATE verdefy_sales SET body=json_set(body,'$.status','refunded','$.refundedAt',?,'$.refundDetectedAt',?) WHERE source=? AND order_id=? AND coalesce(json_extract(body,'$.status'),'paid')='paid'").bind(refundedAt,detectedAt,...key).run();
 await db.prepare("UPDATE verdefy_pix_orders SET status='refunded',updated_at=? WHERE source=? AND order_id=? AND status<>'refunded'").bind(now,...key).run();
 if(r.meta.changes)return {duplicate:false,state:'refunded'};
 if(await saleOf())return {duplicate:true,state:'refunded'};
 if(!d.paidAt)return {duplicate:false,state:'refund_without_paid_record'};
 await db.prepare('INSERT INTO verdefy_sales VALUES(?,?,?,?) ON CONFLICT(source,order_id) DO NOTHING').bind(...key,Date.parse(d.paidAt),JSON.stringify({...d,refundDetectedAt:detectedAt})).run();
 return {duplicate:false,state:'refunded'};
}
export default {async scheduled(event,env){const now=Date.now();await Promise.allSettled([drainCapi(env),drainPush(env),...(now%3600000<60000&&env.DB?[purgeAttribution(env.DB,now)]:[])]);},async fetch(req,env,ctx){try{const u=new URL(req.url);if(u.pathname==='/tracker.js'||u.pathname==='/consent.js'||u.pathname==='/verdefy.js'||u.pathname==='/v1/events')return publicTracking(req,env,u);const connection=u.pathname==='/v1/connection'&&req.method==='GET';if(!connection&&(u.pathname!=='/v1/sales'||req.method!=='POST'))return new Response('Not found',{status:404});const supplied=req.headers.get('Authorization')||'';const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));const [a,b]=await Promise.all([hash(supplied),hash('Bearer '+env.SALES_TOKEN)]);const legacyCredential=env.SALES_TOKEN&&crypto.subtle.timingSafeEqual(a,b);let source='gokoco';if(!legacyCredential){if(!/^Bearer vfy_[a-f0-9]{64}$/.test(supplied))return new Response('Unauthorized',{status:401});await initIntegrations(env.DB);const cred=await env.DB.prepare('SELECT source FROM api_credentials WHERE token_hash=? AND revoked_at IS NULL').bind(await tokenHash(supplied.slice(7))).first();if(!cred)return new Response('Unauthorized',{status:401});source=cred.source;}if(connection)return Response.json({ok:true,source},{headers:{'Cache-Control':'no-store'}});if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return new Response('JSON required',{status:415});const reader=req.body?.getReader();if(!reader)return new Response('Body required',{status:400});let parts=[],size=0;while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>65536){await reader.cancel();return new Response('Too large',{status:413});}parts.push(r.value);}const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}let d,input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return Response.json({message:'Venda confirmada inválida.'},{status:400});}try{d=validateSale(input,source,{inferSource:!legacyCredential});}catch{return Response.json({message:'Venda confirmada inválida.'},{status:400});}const browser=input.tracking?._browser||{};const result=await storeOrder(env.DB,d,{source_url:browser.source_url,fbp:browser.fbp,fbc:browser.fbc,ip:browser.ip,user_agent:browser.user_agent,consent:input.tracking?.consent,hashed:browser.user||input.tracking?.hashed,visitor_id:browser.visitor_id||browser.visitorId},{pixEvents:env.CAPI_PIX_EVENTS==='true'});if(result.state===d.status){const queued=await queuePush(env.DB,d).catch(()=>false);if(queued&&ctx?.waitUntil)ctx.waitUntil(drainPush(env,fetch,d.source+':'+d.orderId+':'+d.status).catch(()=>{}));}return Response.json({ok:true,...result},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({message:'Recebimento indisponível.'},{status:503});}}};
async function publicTracking(req,env,u){
 await initIntegrations(env.DB);
 const id=u.searchParams.get('pixel');
 // Banner LGPD: mesmo pixel do rastreador; sem dados de cliente.
 if(u.pathname==='/consent.js'){
  if(req.method!=='GET'||!id||!/^[-a-f0-9]{36}$/.test(id))return new Response('Not found',{status:404});
  const pixel=await env.DB.prepare('SELECT id FROM tracking_pixels WHERE id=?').bind(id).first();if(!pixel)return new Response('Not found',{status:404});
  // O empacotador pode inserir __name(...) nas funções; no navegador ele precisa existir.
  return new Response('var __name=window.__name||function(f){return f};('+installConsent.toString()+')('+JSON.stringify({id:pixel.id})+');',{headers:{'Content-Type':'application/javascript;charset=utf-8','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
 }
 // Kit de loja nova: um único script com rastreador + banner LGPD (data-policy e data-mode no <script>).
 if(u.pathname==='/verdefy.js'){
  if(req.method!=='GET'||!id||!/^[-a-f0-9]{36}$/.test(id))return new Response('Not found',{status:404});
  const pixel=await env.DB.prepare('SELECT id,origin FROM tracking_pixels WHERE id=?').bind(id).first();if(!pixel)return new Response('Not found',{status:404});
  let destino=null;try{destino=await env.DB.prepare('SELECT pixel_id FROM capi_destinations WHERE tracker_id=?').bind(id).first();}catch{}
  const helper='var __name=window.__name||function(f){return f};';
  return new Response(helper+'('+installConsent.toString()+')('+JSON.stringify({id:pixel.id})+');'+String.fromCharCode(10)+'('+installTracker.toString()+')('+JSON.stringify({...pixel,origins:await trackerOrigins(env.DB,pixel),receiver:u.origin,...(destino?.pixel_id?{metaPixel:String(destino.pixel_id)}:{})})+');',{headers:{'Content-Type':'application/javascript;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(u.pathname==='/tracker.js'){
  if(req.method!=='GET'||!id||!/^[-a-f0-9]{36}$/.test(id))return new Response('Not found',{status:404});
  const pixel=await env.DB.prepare('SELECT id,origin FROM tracking_pixels WHERE id=?').bind(id).first();if(!pixel)return new Response('Not found',{status:404});
  let destino=null;try{destino=await env.DB.prepare('SELECT pixel_id FROM capi_destinations WHERE tracker_id=?').bind(id).first();}catch{}
  return new Response('('+installTracker.toString()+')('+JSON.stringify({...pixel,origins:await trackerOrigins(env.DB,pixel),receiver:u.origin,...(destino?.pixel_id?{metaPixel:String(destino.pixel_id)}:{})})+');',{headers:{'Content-Type':'application/javascript;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 const origin=req.headers.get('Origin')||'';
 const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'};
 if(req.method==='OPTIONS'){
  const allowed=await env.DB.prepare('SELECT id FROM tracking_pixels WHERE origin=? UNION SELECT pixel_id AS id FROM tracking_pixel_origins WHERE origin=? LIMIT 1').bind(origin,origin).first()||claimableOrigin(origin)&&await env.DB.prepare("SELECT id FROM tracking_pixels WHERE origin='' UNION SELECT pixel_id AS id FROM tracking_pixel_auto LIMIT 1").first().catch(()=>null);return new Response(null,{status:allowed?204:403,headers:allowed?cors:{}});
 }
 if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0]!=='application/json')return new Response('Invalid request',{status:400});
 const declared=Number(req.headers.get('content-length')||0);if(declared>6000)return new Response('Too large',{status:413});
 const reader=req.body?.getReader();if(!reader)return new Response('Body required',{status:400});let length=0,parts=[];while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>6000){await reader.cancel();return new Response('Too large',{status:413});}parts.push(r.value);}const body=new Uint8Array(length);let pos=0;for(const part of parts){body.set(part,pos);pos+=part.length;}
 let d;try{d=JSON.parse(new TextDecoder().decode(body));}catch{return new Response('Invalid JSON',{status:400});}
 if(!/^[-a-f0-9]{36}$/.test(d.pixel||'')||!/^[-a-f0-9]{36}$/.test(d.eventId||'')||!BROWSER_EVENTS.includes(d.type))return new Response('Invalid event',{status:400});
 const pixel=await env.DB.prepare('SELECT id,origin FROM tracking_pixels WHERE id=?').bind(d.pixel).first();if(!pixel||!await allowedTrackerOrigin(env.DB,pixel,origin))return new Response('Unauthorized origin',{status:403});
 if(d.testId){const result=await recordDiagnostic(env.DB,d,origin);return Response.json({ok:result.status===200,diagnostic:true},{status:result.status,headers:cors});}
 await env.DB.batch([env.DB.prepare('CREATE TABLE IF NOT EXISTS tracking_events(id TEXT PRIMARY KEY,pixel_id TEXT NOT NULL,at INTEGER NOT NULL,path TEXT NOT NULL,tracking TEXT NOT NULL)'),env.DB.prepare('CREATE TABLE IF NOT EXISTS tracking_limits(pixel_id TEXT NOT NULL,minute INTEGER NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(pixel_id,minute))')]);await env.DB.prepare('CREATE INDEX IF NOT EXISTS tracking_events_pixel_at ON tracking_events(pixel_id,at)').run();
 const count=await env.DB.prepare('INSERT INTO tracking_limits VALUES(?,?,1) ON CONFLICT(pixel_id,minute) DO UPDATE SET count=count+1 RETURNING count').bind(d.pixel,Math.floor(Date.now()/60000)).first();if(count.count>1000)return new Response('Rate limit',{status:429,headers:cors});
 const tracking=Object.fromEntries(['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term'].map(k=>[k,String(d.tracking?.[k]||'').slice(0,k==='fbc'?500:300)]));
 await env.DB.prepare('INSERT INTO tracking_events VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(d.eventId,d.pixel,Date.now(),String(d.path||'/').split('?')[0].slice(0,300),JSON.stringify({...tracking,_event_type:d.type,_landing:String(d.tracking?.landing_page||'').slice(0,300),_referrer:String(d.tracking?.referrer||'').slice(0,300),_session:String(d.tracking?.session_id||'').slice(0,60)})).run();
 // Visita e checkout vão à Meta pelo servidor quando a página não tem o Pixel da Meta (fbq) — se tiver, o navegador já envia e não duplica.
 // CAPI_BROWSER_EVENTS='false' desliga; envio só acontece para destino ligado.
 // Os demais eventos (ver conteúdo, carrinho, contato...) chegam sempre com browserPixel=false: o rastreador dispara o fbq com o mesmo eventID e a Meta deduplica.
 if(env.CAPI_BROWSER_EVENTS!=='false'&&d.browserPixel!==true)await enqueueCapi(env.DB,{tracker:d.pixel,eventId:d.eventId,name:d.type,at:Number.isFinite(d.at)&&d.at>Date.now()-7*86400000&&d.at<Date.now()+300000?d.at:Date.now(),url:origin+String(d.path||'/').split('?')[0],custom:d.data,user:{fbp:d.fbp,fbc:d.fbc,consent:d.consent,visitorId:d.visitorId,hashed:d.hashed,client_ip_address:req.headers.get('CF-Connecting-IP'),client_user_agent:req.headers.get('User-Agent')}});
 return Response.json({ok:true},{headers:cors});
}
