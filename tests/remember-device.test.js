import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {rememberDevice,restoreDevice,forgetDevice} from '../dist/modules/remember-device.js';
import {verifySession,sessionToken} from '../dist/modules/app-session.js';
import {handle} from '../dist/_worker.js';
function environment(){const sql=new DatabaseSync(':memory:');return {ADMIN_EMAIL:'owner@example.invalid',ADMIN_PASSWORD:'isolated-password',SESSION_SIGNING_KEY:'isolated-session-key'.repeat(4),CENTRAL_DB:{prepare(q){let params=[];const s=sql.prepare(q);return {bind(...v){params=v;return this;},async run(){s.run(...params);},async first(){return s.get(...params);}};}},ASSETS:{fetch:async()=>new Response('panel')}};}
const request=cookie=>new Request('https://panel.invalid/',{headers:cookie?{Cookie:cookie}:{}});
test('remembered device restores expired session without extending connector session, preserves POST body',async()=>{
 const env=environment(),cookie=(await rememberDevice(request(),env)).split(';')[0];
 const restored=await restoreDevice(request(cookie+'; verdefy_session=vf1.0000000000000.invalid'),env);
 assert.equal(await verifySession(sessionToken(restored.request),env),true);
 assert.match(restored.cookie,/Max-Age=43200; HttpOnly; Secure; SameSite=Lax/);
 const res=await handle(request(cookie),env);assert.equal(res.status,200);assert.match(res.headers.get('Set-Cookie'),/verdefy_session=/);
 const post=new Request('https://panel.invalid/api/push',{method:'POST',headers:{Cookie:cookie},body:'preserved'});
 assert.equal(await (await restoreDevice(post,env)).request.text(),'preserved');
 assert.equal(await restoreDevice(request(cookie+'0'),env),null);
 assert.equal(await restoreDevice(request(cookie),{...env,ADMIN_PASSWORD:'changed'}),null);
 assert.equal(await restoreDevice(request(cookie),{...env,ADMIN_EMAIL:'other@example.invalid'}),null);
 await forgetDevice(request(cookie),env);assert.equal(await restoreDevice(request(cookie),env),null);
});
test('device expires, logout clears both cookies and anonymous API remains blocked',async()=>{
 const env=environment(),cookie=(await rememberDevice(request(),env)).split(';')[0];
 const logout=await handle(new Request('https://panel.invalid/logout',{headers:{Cookie:cookie}}),env);
 assert.equal(logout.status,303);assert.equal(logout.headers.getSetCookie().length,2);
 assert.equal(await restoreDevice(request(cookie),env),null);
 const second=(await rememberDevice(request(),env)).split(';')[0];
 await env.CENTRAL_DB.prepare('UPDATE remembered_devices SET expires_at=0').run();
 assert.equal(await restoreDevice(request(second),env),null);
 assert.equal((await handle(new Request('https://panel.invalid/api/session'),env)).status,401);
});
