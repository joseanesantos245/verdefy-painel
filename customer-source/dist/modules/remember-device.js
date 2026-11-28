import {createSession,verifySession,sessionToken} from './app-session.js';
const enc=new TextEncoder();
const AGE=90*86400;
const cookieValue=req=>(req.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('verdefy_device='))?.slice(15)||'';
export const sessionCookie=token=>`verdefy_session=${token}; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Lax`;
const deviceCookie=(token,age=AGE)=>`verdefy_device=${token}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
async function init(db){await db.prepare('CREATE TABLE IF NOT EXISTS remembered_devices(token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,expires_at INTEGER NOT NULL)').run();}
async function hash(token,env){const key=await crypto.subtle.importKey('raw',enc.encode(env.SESSION_SIGNING_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('remember:v1:'+env.ADMIN_EMAIL.toLowerCase()+':'+env.ADMIN_PASSWORD+':'+token))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function rememberDevice(req,env){
 await init(env.CENTRAL_DB);
 const old=cookieValue(req);if(/^[a-f0-9]{64}$/.test(old))await env.CENTRAL_DB.prepare('DELETE FROM remembered_devices WHERE token_hash=?').bind(await hash(old,env)).run();
 await env.CENTRAL_DB.prepare('DELETE FROM remembered_devices WHERE expires_at<=?').bind(Date.now()).run();
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 await env.CENTRAL_DB.prepare('INSERT INTO remembered_devices VALUES(?,?,?)').bind(await hash(token,env),env.ADMIN_EMAIL.toLowerCase(),Date.now()+AGE*1000).run();
 return deviceCookie(token);
}
export async function forgetDevice(req,env){const token=cookieValue(req);if(/^[a-f0-9]{64}$/.test(token)){await init(env.CENTRAL_DB);await env.CENTRAL_DB.prepare('DELETE FROM remembered_devices WHERE token_hash=?').bind(await hash(token,env)).run();}return deviceCookie('',0);}
// Exchange only on the panel server. Connectors still receive the existing 12-hour signed session.
export async function restoreDevice(req,env){
 const url=new URL(req.url);if(!env.ADMIN_PASSWORD||!env.SESSION_SIGNING_KEY||(url.pathname==='/logout'||url.pathname==='/login'&&req.method!=='GET')||await verifySession(sessionToken(req),env))return null;
 const token=cookieValue(req);if(!/^[a-f0-9]{64}$/.test(token))return null;
 await init(env.CENTRAL_DB);const row=await env.CENTRAL_DB.prepare('SELECT email,expires_at FROM remembered_devices WHERE token_hash=?').bind(await hash(token,env)).first();
 if(!row||row.email!==env.ADMIN_EMAIL.toLowerCase()||row.expires_at<=Date.now())return null;
 const session=await createSession(env),headers=new Headers(req.headers);
 headers.set('Cookie',(req.headers.get('Cookie')||'').split(';').filter(s=>!s.trim().startsWith('verdefy_session=')).concat('verdefy_session='+session).join('; '));
 return {request:new Request(req,{headers}),cookie:sessionCookie(session)};
}
