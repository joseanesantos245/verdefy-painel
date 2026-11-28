import {recordDiagnostic} from '../../dist/modules/integration-tests.js';
import {trackerOrigins,allowedTrackerOrigin} from './origins.js';
import {enqueueCapi} from './capi.js';
import {initIntegrations} from './schema.js';
import {installTracker} from './tracker.js';

export async function publicTracking(req,env,u){
 await initIntegrations(env.DB);
 const id=u.searchParams.get('pixel');
 if(u.pathname==='/tracker.js'){
  if(req.method!=='GET'||!id||!/^[-a-f0-9]{36}$/.test(id))return new Response('Not found',{status:404});
  const pixel=await env.DB.prepare('SELECT id,origin FROM tracking_pixels WHERE id=?').bind(id).first();if(!pixel)return new Response('Not found',{status:404});
  return new Response('('+installTracker.toString()+')('+JSON.stringify({...pixel,origins:await trackerOrigins(env.DB,pixel),receiver:env.PUBLIC_RECEIVER||u.origin})+');',{headers:{'Content-Type':'application/javascript;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 const origin=req.headers.get('Origin')||'';
 const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'};
 if(req.method==='OPTIONS'){
  const allowed=await env.DB.prepare('SELECT id FROM tracking_pixels WHERE origin=? UNION SELECT pixel_id AS id FROM tracking_pixel_origins WHERE origin=? LIMIT 1').bind(origin,origin).first();return new Response(null,{status:allowed?204:403,headers:allowed?cors:{}});
 }
 if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0]!=='application/json')return new Response('Invalid request',{status:400});
 const declared=Number(req.headers.get('content-length')||0);if(declared>6000)return new Response('Too large',{status:413});
 const reader=req.body?.getReader();if(!reader)return new Response('Body required',{status:400});let length=0,parts=[];while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>6000){await reader.cancel();return new Response('Too large',{status:413});}parts.push(r.value);}const body=new Uint8Array(length);let pos=0;for(const part of parts){body.set(part,pos);pos+=part.length;}
 let d;try{d=JSON.parse(new TextDecoder().decode(body));}catch{return new Response('Invalid JSON',{status:400});}
 if(!/^[-a-f0-9]{36}$/.test(d.pixel||'')||!/^[-a-f0-9]{36}$/.test(d.eventId||'')||!['PageView','InitiateCheckout'].includes(d.type))return new Response('Invalid event',{status:400});
 const pixel=await env.DB.prepare('SELECT id,origin FROM tracking_pixels WHERE id=?').bind(d.pixel).first();if(!pixel||!await allowedTrackerOrigin(env.DB,pixel,origin))return new Response('Unauthorized origin',{status:403});
 if(d.testId){const result=await recordDiagnostic(env.DB,d,origin);return Response.json({ok:result.status===200,diagnostic:true},{status:result.status,headers:cors});}
 await env.DB.batch([env.DB.prepare('CREATE TABLE IF NOT EXISTS tracking_events(id TEXT PRIMARY KEY,pixel_id TEXT NOT NULL,at INTEGER NOT NULL,path TEXT NOT NULL,tracking TEXT NOT NULL)'),env.DB.prepare('CREATE TABLE IF NOT EXISTS tracking_limits(pixel_id TEXT NOT NULL,minute INTEGER NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(pixel_id,minute))')]);
 const count=await env.DB.prepare('INSERT INTO tracking_limits VALUES(?,?,1) ON CONFLICT(pixel_id,minute) DO UPDATE SET count=count+1 RETURNING count').bind(d.pixel,Math.floor(Date.now()/60000)).first();if(count.count>1000)return new Response('Rate limit',{status:429,headers:cors});
 const tracking=Object.fromEntries(['utm_id','utm_source','utm_medium','utm_campaign','utm_content','utm_term'].map(k=>[k,String(d.tracking?.[k]||'').slice(0,300)]));
 await env.DB.prepare('INSERT INTO tracking_events VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(d.eventId,d.pixel,Date.now(),String(d.path||'/').split('?')[0].slice(0,300),JSON.stringify({...tracking,_event_type:d.type})).run();
 // O Pixel do navegador ja envia PageView/InitiateCheckout sem event_id compartilhado; o envio servidor so e ligado explicitamente para nao duplicar.
 if(env.CAPI_BROWSER_EVENTS==='true')await enqueueCapi(env.DB,{tracker:d.pixel,eventId:d.eventId,name:d.type,at:Date.now(),url:origin+String(d.path||'/').split('?')[0],user:{fbp:d.fbp,fbc:d.fbc,client_ip_address:req.headers.get('CF-Connecting-IP'),client_user_agent:req.headers.get('User-Agent')}});
 return Response.json({ok:true},{headers:cors});
}
