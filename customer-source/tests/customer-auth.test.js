import test from 'node:test';
import assert from 'node:assert/strict';
import {customerAuth} from '../services/customer-auth/worker.js';

const env = {AUTH_EMAIL_DELIVERY:'true', AUTH_URL:'https://auth.example.invalid', AUTH_PUBLISHABLE_KEY:'test', CUSTOMER_ORIGIN:'https://customer.example.invalid'};
const token = 'mock.header.payload.signature';
const user = {user_metadata:{verdefy_profile:{completed:true}}, id:'isolated-user', email_confirmed_at:'2026-11-19'};
const request = (path, form, cookie = '', origin = env.CUSTOMER_ORIGIN) => new Request(env.CUSTOMER_ORIGIN + path, {
  method: form ? 'POST' : 'GET', headers:{Cookie:cookie, Origin:origin}, body:form && new URLSearchParams(form),
});
const fields = {name:'<b>Ana</b>',email:'test@example.invalid', password:'isolated-password', code:'123456'};
const call = (path, form, cookie, transport) => customerAuth(request(path, form, cookie), env, transport);
const json = (data, status = 200) => Response.json(data, {status});

test('customer pages provide signup, login and recovery; admin routes stay separate', async () => {
  assert.doesNotMatch(await (await call('/login')).text(), /Continuar com Google/);
  assert.doesNotMatch(await (await call('/cadastro')).text(), /Continuar com Google/);
  assert.equal((await call('/google', {})).status, 404);
  assert.equal((await call('/google/callback')).status, 404);
  assert.match(await (await call('/cadastro')).text(), /new-password/);
  assert.match(await (await call('/redefinir-senha')).text(), /one-time-code/);
  assert.equal((await call('/api/dashboard')).status, 401);
  assert.equal((await call('/api/push')).status, 401);
  assert.equal((await call('/conta', null, 'verdefy_session=admin')).headers.get('Location'), '/login');
  assert.equal((await customerAuth(request('/login', fields, '', 'https://foreign.invalid'), env)).status, 403);
  assert.equal((await call('/cadastro')).headers.get('Referrer-Policy'), 'same-origin');
  assert.equal((await call('/conta/meta/callback')).headers.get('Referrer-Policy'), 'no-referrer');
  const privacy = await call('/privacidade');
  assert.equal(privacy.status, 200);
  assert.match(await privacy.text(), /Política de Privacidade/);
  const deletion = await call('/exclusao-dados');
  assert.equal(deletion.status, 200);
  assert.match(await deletion.text(), /Exclusão de Dados do Usuário/);
});

test('auth provider redirects are rejected without forwarding credentials', async () => {
  let calls = 0;
  const result = await call('/login', fields, '', async (url, options) => {
    calls++;
    assert.equal(options.redirect, 'manual');
    assert.equal(new URL(url).origin, env.AUTH_URL);
    return new Response(null, {status:302,headers:{Location:'https://foreign.invalid'}});
  });
  assert.equal(calls, 1);
  assert.equal(result.status, 401);
  assert.equal(result.headers.has('Location'), false);
  assert.doesNotMatch(await result.text(), /isolated-password/);
});

test('signup, email confirmation and password login establish only an isolated customer session', async () => {
  let signup = false;
  const transport = async (url, options) => {
    if (url.endsWith('/signup')) { signup = true; return json({id:user.id}); }
    if (url.endsWith('/verify')) assert.equal(JSON.parse(options.body).type, 'signup');
    if (url.endsWith('/user')) {
      assert.equal(options.headers.Authorization, 'Bearer ' + token);
      return json(user);
    }
    return json({user, access_token:token});
  };
  assert.match(await (await call('/cadastro', fields, '', transport)).text(), /receberá um código/);
  assert.equal(signup, true);
  const confirmation = await call('/confirmar-email', fields, '', transport);
  const login = await call('/login', fields, '', transport);
  for (const response of [confirmation, login]) {
    assert.equal(response.headers.get('Location'), '/conta');
    assert.match(response.headers.get('Set-Cookie'), /^__Host-verdefy-customer=.*Secure; HttpOnly/);
    assert.equal((await call('/conta', null, response.headers.get('Set-Cookie').split(';')[0], transport)).status, 200);
  }
});

test('recovery hides account existence and updates password only with valid recovery proof', async () => {
  let updates = 0;
  const transport = async (url, options) => {
    if (url.endsWith('/recover')) return json({});
    if (url.endsWith('/verify')) {
      const payload = JSON.parse(options.body);
      assert.equal(payload.type, 'recovery');
      return payload.token === fields.code ? json({access_token:token}) : json({},403);
    }
    if (url.endsWith('/user')) {
      assert.equal(options.method,'PUT');
      assert.equal(options.headers.Authorization,'Bearer ' + token);
      assert.deepEqual(JSON.parse(options.body), {password:fields.password});
      updates++;
    }
    return json({});
  };
  assert.match(await (await call('/recuperar-senha', fields, '', transport)).text(), /Se houver uma conta/);
  assert.equal((await call('/redefinir-senha', {...fields,code:'654321'}, '', transport)).status, 400);
  assert.equal(updates, 0);
  assert.match(await (await call('/redefinir-senha', fields, '', transport)).text(), /Senha redefinida/);
  assert.equal(updates, 1);
});

test('immediate signup goes straight to the personalized dashboard and sessions are scoped to the authenticated user', async () => {
  const immediate = {...env, AUTH_EMAIL_DELIVERY:'false'};
  const users = new Map([[token, {...user,user_metadata:{}}], ['other.mock.access.token', {...user,id:'other',user_metadata:{}}]]);
  const transport = async (url, options) => {
    if (url.endsWith('/signup')) {
      users.get(token).user_metadata = JSON.parse(options.body).data;
      return json({user:users.get(token), access_token:token});
    }
    assert.match(url,/\/user$/);
    const account = users.get(options.headers.Authorization?.slice(7));
    if (!account) return json({},401);
    if (options.method === 'PUT') account.user_metadata = JSON.parse(options.body).data;
    return json(account);
  };
  const send = (path, form, cookie) => customerAuth(request(path,form,cookie), immediate, transport);
  const signup = await send('/cadastro',fields);
  assert.equal(signup.headers.get('Location'),'/conta');
  const cookie = signup.headers.get('Set-Cookie').split(';')[0];
  assert.equal((await send('/boas-vindas', null, cookie)).headers.get('Location'),'/conta');
  const dashboard = await (await send('/conta', null, cookie)).text();
  assert.match(dashboard,/&lt;b&gt;Ana&lt;\/b&gt;/);
  const other = '__Host-verdefy-customer=other.mock.access.token';
  assert.equal((await send('/conta',null,other)).status,200);
  assert.doesNotMatch(await (await send('/conta',null,other)).text(),/Ana/);
  assert.equal((await send('/recuperar-senha',fields)).status,503);
});

test('expired sessions rotate HttpOnly cookies and revoked refresh tokens cannot reopen a dashboard',async()=>{
 const owner=crypto.randomUUID(),renewed='renewed.mock.access.signature';
 const cookie='__Host-verdefy-customer=expired.mock.access.signature; __Host-verdefy-refresh=refresh_token_old';
 const transport=async(url,options)=>{
  if(url.endsWith('grant_type=refresh_token')){
   assert.deepEqual(JSON.parse(options.body),{refresh_token:'refresh_token_old'});
   return json({access_token:renewed,refresh_token:'refresh_token_new'});
  }
  return options.headers.Authorization==='Bearer '+renewed?
   json({id:owner,email_confirmed_at:'2026-11-20',user_metadata:{verdefy_profile:{name:'Sessão renovada'}}}):json({},401);
 };
 const response=await customerAuth(request('/api/session',null,cookie),env,transport);
 assert.equal(response.status,200);assert.equal((await response.json()).name,'Sessão renovada');
 const cookies=response.headers.getSetCookie();assert.equal(cookies.length,2);
 for(const value of cookies){assert.match(value,/Secure; HttpOnly; SameSite=Lax/);}
 assert.match(cookies[1],/refresh_token_new/);
 const revoked=await customerAuth(request('/api/session',null,cookie),env,async()=>json({},401));
 assert.equal(revoked.status,401);
 assert.ok(revoked.headers.getSetCookie().every(value=>value.includes('Max-Age=0')));
});

test('integration pages permit their local styles and fonts without the dashboard boot cover',async()=>{
 for(const path of ['/conta/meta','/conta/lojas','/conta/perfil','/conta/notificacoes']){
  const response=await customerAuth(request(path,null,'__Host-verdefy-customer='+token),env,async()=>json(user));
  assert.equal(response.status,200);
  const policy=response.headers.get('Content-Security-Policy');
  assert.match(policy,/style-src 'self'/);assert.match(policy,/font-src 'self'/);
  assert.doesNotMatch(policy,/unsafe-inline|unsafe-eval/);
  const html=await response.text();assert.match(html,/theme-preference\.js/);assert.doesNotMatch(html,/theme-init\.js/);
  assert.match(html,/<a href="\/conta\/notificacoes"><span class="nav-icon">♧<\/span><span class="nav-text">Notificações<\/span><\/a>/);
  assert.doesNotMatch(html,/customer-notifications\.css/,'sem instalação a página não carrega o CSS do push');
 }
});

test('página de notificações carrega o CSS próprio no head e sem estilo inline', async () => {
  const owner = '163366f7-31e2-48df-9501-c358c8a6f8be', handle = 'b'.repeat(32);
  const configured = { ...env, CUSTOMER_INSTALLATIONS: { [owner]: handle },
    ['INSTALLATION_' + handle]: { fetch: async r => json(new URL(r.url).pathname === '/push' ? { publicKey: 'push-key' } : {}) } };
  const response = await customerAuth(request('/conta/notificacoes', null, '__Host-verdefy-customer=' + token), configured,
    async () => json({ id: owner, email_confirmed_at: '2026-11-19', user_metadata: { verdefy_profile: { name: 'Cliente' } } }));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<link rel="stylesheet" href="\/assets\/customer-notifications.css">/);
  assert.match(html, /class="vf-push"/);
  assert.doesNotMatch(html, /<style>|style="/, 'CSP é style-src self: nenhum estilo inline');
});


test('Facebook connect opens OAuth directly using only the verified customer installation',async()=>{
 const id=crypto.randomUUID(),handle='a'.repeat(32);let started=0;
 const target='https://www.facebook.com/v26.0/dialog/oauth?client_id=123456789';
 const configured={...env,CUSTOMER_INSTALLATIONS:{[id]:handle},['INSTALLATION_'+handle]:{fetch:async r=>{
  assert.equal(r.headers.get('X-Verdefy-Customer'),id);assert.equal(new URL(r.url).pathname,'/meta/start');
  assert.equal(r.method,'POST');assert.match(r.headers.get('X-Verdefy-Session'),/^[a-f0-9]{64}$/);started++;
  return json({redirect:target});
 }}};
 const response=await customerAuth(request('/api/meta/connect',null,'__Host-verdefy-customer='+token),configured,
  async()=>json({...user,id}));
 assert.equal(response.status,303);assert.equal(response.headers.get('Location'),target);assert.equal(started,1);
});

test('successful Facebook authorization returns to the dashboard integrations tab',async()=>{
 const id=crypto.randomUUID(),handle='b'.repeat(32);
 const configured={...env,CUSTOMER_INSTALLATIONS:{[id]:handle},['INSTALLATION_'+handle]:{fetch:async r=>{
  assert.equal(new URL(r.url).pathname,'/meta/callback');
  assert.equal(r.headers.get('X-Verdefy-Customer'),id);
  return json({ok:true});
 }}};
 const response=await customerAuth(request('/conta/meta/callback?code=mock-code&state=mock-state',null,'__Host-verdefy-customer='+token),configured,
  async()=>json({...user,id}));
 assert.equal(response.status,303);
 assert.equal(response.headers.get('Location'),'/conta?view=settings');
});
