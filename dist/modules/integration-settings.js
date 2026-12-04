import {initCapi,pauseDestination} from '../../services/sales/capi.js';
const UNDO_MS=15000;
export const RECEIVER='https://verdefy.loja-oficial.workers.dev';
export async function initIntegrations(db){await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS tracking_pixel_origins(pixel_id TEXT NOT NULL,origin TEXT NOT NULL,PRIMARY KEY(pixel_id,origin))'),db.prepare('CREATE TABLE IF NOT EXISTS verdefy_sales(source TEXT NOT NULL,order_id TEXT NOT NULL,paid_at INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,order_id))'),db.prepare('CREATE TABLE IF NOT EXISTS tracking_events(id TEXT PRIMARY KEY,pixel_id TEXT NOT NULL,at INTEGER NOT NULL,path TEXT NOT NULL,tracking TEXT NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS api_credentials(id TEXT PRIMARY KEY,name TEXT NOT NULL,source TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,created_at INTEGER NOT NULL,revoked_at INTEGER)'),
 db.prepare('CREATE TABLE IF NOT EXISTS tracking_pixels(id TEXT PRIMARY KEY,name TEXT NOT NULL,origin TEXT NOT NULL,created_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS tracking_pixel_sources(pixel_id TEXT PRIMARY KEY,source TEXT NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS meta_account_preferences(account_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS verdefy_pix_orders(source TEXT NOT NULL,order_id TEXT NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,amount INTEGER NOT NULL,body TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(source,order_id))')
]);}
export async function tokenHash(token){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');}
const json=(d,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'no-store'}});
export async function integrationSettings(req,db,accountList,pixelList=async()=>[]){
 await initIntegrations(db);await initCapi(db);if(req.method==='GET'){
  const [credentials,pixels,prefs,receipt]=await Promise.all([db.prepare('SELECT id,name,source,created_at,revoked_at FROM api_credentials ORDER BY created_at DESC').all(),db.prepare(`SELECT p.*,(SELECT count(*) FROM tracking_events e WHERE e.pixel_id=p.id AND coalesce(json_extract(e.tracking,'$._event_type'),'PageView')='PageView') AS visits,(SELECT max(at) FROM tracking_events e WHERE e.pixel_id=p.id) AS last_visit,(SELECT source FROM tracking_pixel_sources x WHERE x.pixel_id=p.id) AS source,(SELECT count(*) FROM api_credentials c WHERE c.revoked_at IS NULL AND c.source=(SELECT source FROM tracking_pixel_sources x WHERE x.pixel_id=p.id)) AS active_tokens,(SELECT count(*) FROM verdefy_sales s WHERE s.source=(SELECT source FROM tracking_pixel_sources x WHERE x.pixel_id=p.id) OR json_extract(s.body,'$.tracking.verdefy_pixel')=p.id) AS sales,(SELECT max(paid_at) FROM verdefy_sales s WHERE s.source=(SELECT source FROM tracking_pixel_sources x WHERE x.pixel_id=p.id) OR json_extract(s.body,'$.tracking.verdefy_pixel')=p.id) AS last_sale,(SELECT count(*) FROM verdefy_pix_orders o WHERE o.source=(SELECT source FROM tracking_pixel_sources x WHERE x.pixel_id=p.id) OR json_extract(o.body,'$.tracking.verdefy_pixel')=p.id) AS pix_orders,(SELECT count(*) FROM verdefy_sales s WHERE json_extract(s.body,'$.tracking.verdefy_pixel')=p.id)+(SELECT count(*) FROM verdefy_pix_orders o WHERE json_extract(o.body,'$.tracking.verdefy_pixel')=p.id) AS tracked,(SELECT count(*) FROM capi_outbox o JOIN capi_destinations d ON d.pixel_id=o.pixel_id WHERE d.tracker_id=p.id AND o.state='accepted') AS meta_accepted,(SELECT count(*) FROM capi_outbox o JOIN capi_destinations d ON d.pixel_id=o.pixel_id WHERE d.tracker_id=p.id AND o.state='failed') AS meta_failed FROM tracking_pixels p ORDER BY created_at DESC`).all(),db.prepare('SELECT * FROM meta_account_preferences').all(),db.prepare('SELECT count(*) AS count,max(paid_at) AS last_paid FROM verdefy_sales').first()]);
  const [salesStates,pixOrders,sources,attempts]=await Promise.all([db.prepare("SELECT coalesce(json_extract(body,'$.status'),'paid') AS state,count(*) AS count FROM verdefy_sales GROUP BY 1").all(),db.prepare('SELECT status AS state,count(*) AS count,max(created_at) AS last_created FROM verdefy_pix_orders GROUP BY status').all(),db.prepare('SELECT source,count(*) AS count FROM verdefy_sales GROUP BY source').all(),db.prepare('SELECT event_name,state,code,count(*) AS count,max(at) AS last_at FROM capi_attempts GROUP BY event_name,state,code').all()]);
  return json({credentials:credentials.results,pixels:pixels.results,preferences:prefs.results,receipt,salesStates:salesStates.results,pixOrders:pixOrders.results,sources:sources.results,receiver:RECEIVER,legacyConfigured:true,capiHealth:await db.prepare('SELECT status,at FROM capi_health WHERE id=1').first(),capiStates:(await db.prepare('SELECT state,count(*) AS count FROM capi_outbox GROUP BY state').all()).results,capiAttempts:attempts.results,queueOldest:await db.prepare("SELECT min(next_at) AS at FROM capi_outbox WHERE state='pending'").first(),destinations:(await db.prepare('SELECT * FROM capi_destinations').all()).results});
 }
 if(req.method!=='POST')return json({message:'Metodo invalido.'},405);
 const raw=await req.text();if(raw.length>3000)return json({message:'Solicitacao grande demais.'},413);let d;try{d=JSON.parse(raw);}catch{return json({message:'JSON invalido.'},400);}
 if(d.action==='credential'){
  const name=String(d.name||'').trim();if(!name||name.length>80)return json({message:'Informe um nome de ate 80 caracteres.'},400);
  // Substituir a credencial de uma loja existente preserva sua origem e evita duplicar pedidos ja recebidos.
  // Assistente "Comece aqui": o token nasce ligado ao rastreador da loja (mesma origem se já houver vínculo), para o status e o funil por loja.
  let tracker=null;if(d.tracker!==undefined){if(!/^[-a-f0-9]{36}$/.test(String(d.tracker))||!(await db.prepare('SELECT id FROM tracking_pixels WHERE id=?').bind(d.tracker).first()))return json({message:'Rastreador nao encontrado.'},400);tracker=d.tracker;}
  const linked=tracker?(await db.prepare('SELECT source FROM tracking_pixel_sources WHERE pixel_id=?').bind(tracker).first())?.source:null;
  if(linked&&d.source!==undefined&&d.source!==''&&d.source!==linked)return json({message:'Este rastreador ja esta ligado a outra origem.'},400);
  let existing=linked||null;if(!linked&&d.source!==undefined&&d.source!==''){if(!/^[\w-]{1,60}$/.test(String(d.source))||!(await db.prepare('SELECT source FROM verdefy_sales WHERE source=? UNION SELECT source FROM api_credentials WHERE source=? LIMIT 1').bind(d.source,d.source).first()))return json({message:'Origem existente nao encontrada.'},400);existing=d.source;}
  const id=crypto.randomUUID(),source=existing||'src_'+id.replaceAll('-',''),secret='vfy_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  await db.batch([db.prepare('INSERT INTO api_credentials(id,name,source,token_hash,created_at) VALUES(?,?,?,?,?)').bind(id,name,source,await tokenHash(secret),Date.now()),...(tracker?[db.prepare('INSERT INTO tracking_pixel_sources VALUES(?,?) ON CONFLICT(pixel_id) DO NOTHING').bind(tracker,source)]:[])]);return json({id,source,token:secret,receiver:RECEIVER,oneTime:true,...(tracker?{tracker}:{})},201);
 }
 if(d.action==='activate-destination'){
  if(d.confirmOtherSenderStopped!==true||!/^[-a-f0-9]{36}$/.test(d.tracker||''))return json({message:'Confirme que o outro envio Purchase esta desativado.'},400);
  const target=await db.prepare('SELECT * FROM capi_destinations WHERE tracker_id=?').bind(d.tracker).first();if(!target)return json({message:'Configure o destino primeiro.'},404);
  if(target.enabled)return json({ok:true,enabled:true,cutoff:target.cutoff});
  if(!(await accountList()).some(a=>a.id===target.account_id)||!(await pixelList(target.account_id)).some(p=>p.id===target.pixel_id))return json({message:'A conexao atual nao autoriza esse destino.'},403);
  const cutoff=Date.now();await db.prepare('UPDATE capi_destinations SET enabled=1,cutoff=? WHERE tracker_id=? AND enabled=0').bind(cutoff,d.tracker).run();return json({ok:true,enabled:true,cutoff});
 }
 if(d.action==='deactivate-destination'){
  if(!/^[-a-f0-9]{36}$/.test(d.tracker||''))return json({message:'Rastreador invalido.'},400);
  const paused=await pauseDestination(db,d.tracker);if(!paused)return json({message:'Destino inexistente.'},404);
  return json({ok:true,...paused,message:'Envio central pausado. Pendencias nao enviadas foram canceladas; nada foi reenviado.'});
 }
 if(d.action==='destination'){

  if(!/^[-a-f0-9]{36}$/.test(d.tracker||'')||!/^\d{5,30}$/.test(d.account||'')||!/^\d{5,30}$/.test(d.pixel||''))return json({message:'Destino invalido.'},400);
  if(!(await db.prepare('SELECT id FROM tracking_pixels WHERE id=?').bind(d.tracker).first()))return json({message:'Rastreador inexistente.'},404);
  const accounts=await accountList();if(!accounts.some(a=>a.id===d.account))return json({message:'Conta nao autorizada.'},403);
  const pixels=await pixelList(d.account);if(!pixels.some(p=>p.id===d.pixel))return json({message:'Pixel nao autorizado nessa conta.'},403);
  await pauseDestination(db,d.tracker);
  await db.prepare('INSERT INTO capi_destinations(tracker_id,account_id,pixel_id,enabled,cutoff) VALUES(?,?,?,0,0) ON CONFLICT(tracker_id) DO UPDATE SET account_id=excluded.account_id,pixel_id=excluded.pixel_id,enabled=0,cutoff=0').bind(d.tracker,d.account,d.pixel).run();return json({ok:true,enabled:false,message:'Pixel da Meta salvo. O envio fica desligado ate voce ligar.'});
 }
 if(d.action==='revoke'){

  if(!/^[a-f0-9-]{36}$/.test(d.id||''))return json({message:'Credencial invalida.'},400);
  const now=Date.now();await db.prepare('UPDATE api_credentials SET revoked_at=? WHERE id=? AND revoked_at IS NULL').bind(now,d.id).run();return json({ok:true,undoUntil:now+UNDO_MS});
 }
 // Desfazer: só logo após revogar (clique sem querer). Depois disso, revogado é definitivo — gere outro token.
 if(d.action==='restore-credential'){
  if(!/^[a-f0-9-]{36}$/.test(d.id||''))return json({message:'Credencial invalida.'},400);
  const row=await db.prepare('SELECT revoked_at FROM api_credentials WHERE id=?').bind(d.id).first();
  if(!row)return json({message:'Credencial nao encontrada.'},404);
  if(!row.revoked_at)return json({ok:true});
  if(Date.now()-row.revoked_at>UNDO_MS)return json({message:'O prazo para desfazer acabou. Gere um token novo e atualize o segredo VERDEFY_TOKEN da loja.'},409);
  await db.prepare('UPDATE api_credentials SET revoked_at=NULL WHERE id=? AND revoked_at=?').bind(d.id,row.revoked_at).run();return json({ok:true});
 }
 // Tirar da lista: somente tokens já revogados.
 if(d.action==='delete-credential'){
  if(!/^[a-f0-9-]{36}$/.test(d.id||''))return json({message:'Credencial invalida.'},400);
  const row=await db.prepare('SELECT revoked_at FROM api_credentials WHERE id=?').bind(d.id).first();
  if(!row)return json({ok:true});
  if(!row.revoked_at)return json({message:'Revogue o token antes de exclui-lo da lista.'},409);
  await db.prepare('DELETE FROM api_credentials WHERE id=? AND revoked_at IS NOT NULL').bind(d.id).run();return json({ok:true});
 }
 // Excluir Pixel Verdefy: desliga o envio à Meta e remove o Pixel. O histórico de visitas e vendas é mantido.
 // Pixel com visitas nos últimos 3 dias ou ligado a uma loja só sai com force=true (o site deixa de rastrear).
 if(d.action==='delete-pixel'){
  if(!/^[-a-f0-9]{36}$/.test(d.id||''))return json({message:'Pixel invalido.'},400);
  const pixel=await db.prepare('SELECT id,name FROM tracking_pixels WHERE id=?').bind(d.id).first();if(!pixel)return json({ok:true,deleted:false});
  if(d.force!==true){
   const last=(await db.prepare('SELECT max(at) AS at FROM tracking_events WHERE pixel_id=?').bind(d.id).first())?.at||0;
   const store=await db.prepare('SELECT source FROM tracking_pixel_sources WHERE pixel_id=?').bind(d.id).first();
   if(store||last>Date.now()-3*86400000)return json({inUse:true,message:'Este Pixel '+(store?'esta ligado a uma loja':'recebeu visitas nos ultimos 3 dias')+'. Se excluir, o site para de registrar UTMs e visitas ate instalar outro Pixel.'},409);
  }
  await pauseDestination(db,d.id);
  await db.batch([db.prepare('DELETE FROM capi_destinations WHERE tracker_id=?').bind(d.id),db.prepare('DELETE FROM tracking_pixel_origins WHERE pixel_id=?').bind(d.id),db.prepare('DELETE FROM tracking_pixel_sources WHERE pixel_id=?').bind(d.id),db.prepare('DELETE FROM tracking_pixels WHERE id=?').bind(d.id)]);
  return json({ok:true,deleted:true});
 }
 if(d.action==='pixel'){
  const name=String(d.name||'').trim();let origin;try{const u=new URL(d.origin);if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error();origin=u.origin;}catch{return json({message:'Informe apenas o dominio HTTPS, por exemplo https://sua-loja.com.'},400);}
  if(!name||name.length>80)return json({message:'Informe um nome de ate 80 caracteres.'},400);
  const id=crypto.randomUUID();await db.prepare('INSERT INTO tracking_pixels VALUES(?,?,?,?)').bind(id,name,origin,Date.now()).run();return json({id,name,origin},201);
 }
 if(d.action==='account'){
  if(!Array.isArray(d.ids)||d.ids.length>200||typeof d.enabled!=='boolean')return json({message:'Selecao invalida.'},400);
  const permitted=new Set((await accountList()).map(a=>a.id));if(d.ids.some(id=>!permitted.has(id)))return json({message:'Conta nao autorizada pelo perfil conectado.'},403);
  if(d.ids.length)await db.batch(d.ids.map(id=>db.prepare('INSERT INTO meta_account_preferences VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled').bind(id,d.enabled?1:0)));return json({ok:true});
 }
 return json({message:'Acao invalida.'},400);
}
