import test from 'node:test';
import assert from 'node:assert/strict';
import {customerAuth} from '../services/customer-auth/worker.js';

const env = {AUTH_EMAIL_DELIVERY:'true', AUTH_URL:'https://auth.example.invalid', AUTH_PUBLISHABLE_KEY:'test', CUSTOMER_ORIGIN:'https://customer.example.invalid'};
const token = 'mock.header.payload.signature';
const user = {user_metadata:{verdefy_profile:{completed:true}}, id:'isolated-user', email_confirmed_at:'2026-11-19'};
const request = (path, form, cookie = '', origin = env.CUSTOMER_ORIGIN) => new Request(env.CUSTOMER_ORIGIN + path, {
  method: form ? 'POST' : 'GET', headers:{Cookie:cookie, Origin:origin}, body:form && new URLSearchParams(form),
});
const fields = {email:'test@example.invalid', password:'isolated-password', code:'123456'};
const call = (path, form, cookie, transport) => customerAuth(request(path, form, cookie), env, transport);
const json = (data, status = 200) => Response.json(data, {status});

test('customer pages provide signup, login and recovery; admin routes stay separate', async () => {
  assert.doesNotMatch(await (await call('/login')).text(), /Continuar com Google/);
  assert.doesNotMatch(await (await call('/cadastro')).text(), /Continuar com Google/);
  assert.equal((await call('/google', {})).status, 404);
  assert.equal((await call('/google/callback')).status, 404);
  assert.match(await (await call('/cadastro')).text(), /new-password/);
  assert.match(await (await call('/redefinir-senha')).text(), /one-time-code/);
  assert.equal((await call('/api/dashboard')).status, 404);
  assert.equal((await call('/conta', null, 'verdefy_session=admin')).headers.get('Location'), '/login');
  assert.equal((await customerAuth(request('/login', fields, '', 'https://foreign.invalid'), env)).status, 403);
  assert.equal((await call('/cadastro')).headers.get('Referrer-Policy'), 'same-origin');
  assert.equal((await call('/conta/meta/callback')).headers.get('Referrer-Policy'), 'no-referrer');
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

test('immediate signup, optional quiz and dashboard are scoped to the authenticated user', async () => {
  const immediate = {...env, AUTH_EMAIL_DELIVERY:'false'};
  const users = new Map([[token, {...user,user_metadata:{}}], ['other.mock.access.token', {...user,id:'other',user_metadata:{}}]]);
  const transport = async (url, options) => {
    if (url.endsWith('/signup')) return json({user:users.get(token), access_token:token});
    assert.match(url,/\/user$/);
    const account = users.get(options.headers.Authorization?.slice(7));
    if (!account) return json({},401);
    if (options.method === 'PUT') account.user_metadata = JSON.parse(options.body).data;
    return json(account);
  };
  const send = (path, form, cookie) => customerAuth(request(path,form,cookie), immediate, transport);
  const signup = await send('/cadastro',fields);
  assert.equal(signup.headers.get('Location'),'/boas-vindas');
  const cookie = signup.headers.get('Set-Cookie').split(';')[0];
  assert.match(await (await send('/boas-vindas', null, cookie)).text(), /faturamento mensal/);
  assert.equal((await send('/boas-vindas', {source:'invalid'}, cookie)).status,400);
  assert.equal((await send('/boas-vindas', {name:'<b>Ana</b>',source:'Instagram'}, cookie)).headers.get('Location'),'/conta');
  const dashboard = await (await send('/conta', null, cookie)).text();
  assert.match(dashboard,/&lt;b&gt;Ana&lt;\/b&gt;/);
  const other = '__Host-verdefy-customer=other.mock.access.token';
  assert.equal((await send('/conta',null,other)).headers.get('Location'),'/boas-vindas');
  assert.equal((await send('/boas-vindas',{skip:'1'},other)).headers.get('Location'),'/conta');
  assert.doesNotMatch(await (await send('/conta',null,other)).text(),/Ana/);
  assert.equal((await send('/recuperar-senha',fields)).status,503);
});
