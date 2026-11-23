import test from 'node:test';import assert from 'node:assert/strict';import {timingSafeEqual} from 'node:crypto';import {loginGate,validLogin} from '../dist/modules/login.js';crypto.subtle.timingSafeEqual=timingSafeEqual;
test('login requires correct password and origin, signs expiring cookie and rejects tampering',async()=>{const env={ADMIN_EMAIL:'test@example.invalid',ADMIN_PASSWORD:'isolated-test-password',SESSION_SIGNING_KEY:'isolated-test-key-'.repeat(4),CENTRAL_DB:{prepare(){return {bind(){return this;},async run(){},async first(){return {count:1};}};}}};const req=(password,origin='https://panel.invalid')=>new Request('https://panel.invalid/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email:env.ADMIN_EMAIL,password})});assert.equal((await loginGate(req('wrong','https://other.invalid'),env)).status,403);assert.equal((await loginGate(req('wrong'),env)).headers.get('set-cookie'),null);const r=await loginGate(req(env.ADMIN_PASSWORD),env);assert.equal(r.status,303);assert.ok(r.headers.getSetCookie().some(c=>/^verdefy_welcome=1;.*Max-Age=120.*Secure/.test(c)&&!/HttpOnly/.test(c)),'login bem-sucedido marca a abertura de 3 s');const cookie=r.headers.get('set-cookie').split(';')[0];assert.equal(await validLogin(new Request('https://panel.invalid/',{headers:{Cookie:cookie}}),env),true);assert.equal(await validLogin(new Request('https://panel.invalid/',{headers:{Cookie:cookie+'0'}}),env),false);});
import {createSession,verifySession} from '../dist/modules/app-session.js';
import {verifyAccess as verifyConnector} from '../services/meta/src/central-auth.js';
import {handle} from '../dist/_worker.js';
test('standalone login protects assets and connector without Access; rejects forged/other-admin sessions',async()=>{
 const env={ADMIN_EMAIL:'test@example.invalid',ADMIN_PASSWORD:'isolated-test-password',SESSION_SIGNING_KEY:'isolated-strong-session-key-'.repeat(3),ASSETS:{fetch:async()=>new Response('private panel')}};
 const token=await createSession(env);assert.equal(await verifySession(token,env),true);assert.equal(await verifySession(token,{...env,ADMIN_EMAIL:'other@example.invalid'}),false);assert.equal(await verifySession(token,{...env,SESSION_SIGNING_KEY:'different-key'.repeat(5)}),false);
 const authenticated=new Request('https://panel.invalid/',{headers:{Cookie:'verdefy_session='+token}});assert.equal((await handle(authenticated,env)).status,200);
 assert.equal((await handle(new Request('https://panel.invalid/'),env)).headers.get('location'),'/login');assert.equal((await handle(new Request('https://panel.invalid/api/session'),env)).status,401);
 assert.equal((await handle(new Request('https://panel.invalid/login'),env)).status,200);
 assert.equal(await verifyConnector(new Request('https://meta.internal/',{headers:{'Cf-Access-Jwt-Assertion':token}}),env),true);
 assert.equal(await verifyConnector(new Request('https://meta.internal/',{headers:{'Cf-Access-Jwt-Assertion':token+'0'}}),env),false);
 const logout=await handle(new Request('https://panel.invalid/logout'),env);assert.equal(logout.headers.get('location'),'/login');assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
});

test('página de login carrega o efeito animado só do próprio site e não marca boas-vindas em erro',async()=>{
 const env={ADMIN_EMAIL:'owner@example.invalid',ADMIN_PASSWORD:'isolated-password',SESSION_SIGNING_KEY:'isolated-test-key'.repeat(4)};
 const r=await loginGate(new Request('https://panel.invalid/login'),env);const html=await r.text();
 assert.match(html,/<script src="\/login-fx\.js\?v=1" defer><\/script>/);assert.match(r.headers.get('Content-Security-Policy'),/script-src 'self'/);assert.doesNotMatch(r.headers.get('Content-Security-Policy'),/unsafe-eval|script-src[^;]*unsafe-inline/);
});
