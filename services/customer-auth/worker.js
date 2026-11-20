import { customerDashboard } from './dashboard.js';
import { publicInstallation } from './installations.js';
import { notificationAsset, notificationsApi } from './notifications.js';

const routes = {
  '/login': 'Entrar no Verdefy',
  '/cadastro': 'Criar sua conta',
  '/confirmar-email': 'Confirmar e-mail',
  '/recuperar-senha': 'Recuperar senha',
  '/redefinir-senha': 'Redefinir senha',
};
const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; worker-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; form-action 'self' https://www.facebook.com; frame-ancestors 'none'; base-uri 'none'",
};
const email = '<label>E-mail<input type="email" name="email" autocomplete="email" maxlength="254" required></label>';
const password = (newPassword = false) => '<label>Senha<input type="password" name="password" required maxlength="128" ' +
  (newPassword ? 'minlength="12" autocomplete="new-password"' : 'autocomplete="current-password"') + '></label>';
const code = '<label>Código do e-mail<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required></label>';
const forms = {
  '/login': [email + password(), 'Entrar', '<a href="/recuperar-senha">Esqueci minha senha</a><a href="/cadastro">Criar conta</a>'],
  '/cadastro': ['<label>Seu nome<input name="name" autocomplete="name" maxlength="80" required></label>' + email + password(true), 'Criar conta', '<a href="/confirmar-email">Já tenho um código</a><a href="/login">Voltar para o login</a>'],
  '/confirmar-email': [email + code, 'Confirmar e-mail', '<a href="/login">Voltar para o login</a>'],
  '/recuperar-senha': [email, 'Enviar código', '<a href="/redefinir-senha">Já tenho um código</a><a href="/login">Voltar para o login</a>'],
  '/redefinir-senha': [email + code + password(true), 'Salvar nova senha', '<a href="/recuperar-senha">Pedir outro código</a>'],
};
function render(title, content, status = 200, dashboard = false) {
  return new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Verdefy</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at top right,#285445,#10241d 70%);color:#f4fff9;font:16px system-ui}main{background:#1b342b;border:1px solid #426459;border-radius:22px;padding:clamp(23px,6vw,42px);width:min(100%,440px);box-shadow:0 25px 70px #091c14a0}strong{color:#8ceac5}h1{font-size:clamp(25px,7vw,34px);margin:.5em 0}label{display:grid;gap:6px;margin:16px 0}input,select,button{width:100%;padding:12px;border-radius:8px;font:inherit}input,select{background:#10291f;border:1px solid #607e72;color:#fff}button{background:#81e6bc;color:#0c2a1e;font-weight:700;border:0;cursor:pointer}a{color:#a8f0d2}nav{display:flex;gap:12px;justify-content:space-between;flex-wrap:wrap;margin-top:22px;font-size:14px}p{line-height:1.45;color:#d1e8de}form+form{margin-top:12px}form+form button{background:#24483a;border:1px solid #668d7c;color:white}:focus-visible{outline:2px solid #adf3d7;outline-offset:3px}
${dashboard ? 'main{width:min(100%,860px)}textarea{width:100%;min-height:54px;padding:10px;background:#10291f;color:#fff;border:1px solid #607e72;border-radius:8px}details{margin:16px 0;padding:12px;border:1px solid #607e72;border-radius:8px}summary{cursor:pointer}form button+button{margin-top:8px}.check{display:flex;align-items:flex-start}.check input{width:auto}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:10px;border-bottom:1px solid #607e72}body.customer-dashboard{display:block;padding:0;background:#0b0e0d}.customer-dashboard main{display:grid;grid-template-columns:220px minmax(0,1fr);width:100%;min-height:100vh;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}.workspace-nav{padding:32px 22px;background:#0c100f;border-right:1px solid #385749}.workspace-nav nav{display:grid;gap:6px}.workspace-nav nav a{padding:10px 8px;text-decoration:none;border-radius:8px}.workspace-nav nav a:hover{background:#23463a}.workspace-nav form{margin-top:30px}.workspace-nav button{background:#274638;color:#f4fff9}.workspace{padding:16px clamp(12px,2vw,28px);width:100%;max-width:none;margin:0}.workspace h1{margin-top:0}.empty-panel{margin-top:24px;padding:26px;border:1px solid #426459;border-radius:16px;background:#1b342b}.start-link{display:inline-block;background:#81e6bc;color:#0c2a1e;font-weight:700;text-decoration:none;border-radius:8px;padding:12px 18px}.workspace form:not(:first-child){max-width:520px}.brand{display:flex;align-items:center;gap:9px;color:#eff5f1;text-decoration:none;font-size:23px;letter-spacing:-.04em}.brand strong{color:inherit}.workspace-header,.summary-controls,.metric,.funnel{background:linear-gradient(120deg,#1c211f,#171b19);border:1px solid #373e3a;border-radius:13px}.workspace-header,.summary-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 20px}.workspace-header h1{font-size:21px;margin:0}.account-link{display:flex;gap:22px;align-items:center;text-decoration:none;color:#eff5f1}.account-link span{font-size:12px}.summary-controls{margin:24px 0 20px}.summary-controls form{display:flex;align-items:end;gap:10px;padding:0 20px 14px}.summary-controls form label{flex:1;margin:0}.summary-controls form button{width:auto}.workspace-nav{padding:24px 10px}.workspace-nav .brand{padding:0 10px}.workspace-nav nav a{display:flex;gap:16px;align-items:center;color:#b9c5be;padding:12px 17px;font-size:14px}.workspace-nav nav a[aria-current=page]{background:#08734f;color:#fff}.workspace-nav nav span{width:18px;font-size:17px}.metrics-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.metric{min-height:120px;padding:20px}.metric:first-child{border-top:2px solid #48e3b1}.metric h2,.funnel-stages{font-size:13px;margin:0 0 15px}.metric strong{font-size:25px;color:#f3f6f4}.funnel{margin-top:16px;padding:20px}.funnel h2{font-size:17px}.funnel-stages{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));text-align:center;color:#b9c5be}.funnel-stages div{padding:12px 4px;border-left:1px solid #373e3a}.funnel-stages strong{display:block;margin-top:22px;color:#eaf4ee}.setup{margin-top:15px}.secondary-link{display:inline-block;padding:10px}.start-link{background:#087e56;color:#fff}.welcome{margin:0}.workspace-header strong{overflow-wrap:anywhere}@media(max-width:1000px){.metrics-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:680px){.customer-dashboard main{display:block}.workspace-nav{padding:16px;border-right:0;border-bottom:1px solid #385749}.workspace-nav nav{display:flex;margin-top:8px;gap:4px}.workspace-nav form{margin-top:8px}.workspace-nav button{width:auto;padding:8px 12px}}' : ''}
</style>${dashboard ? '<link rel="manifest" href="/manifest.webmanifest"><script src="/assets/customer.js" defer></script>' : ''}</head><body${dashboard ? ' class="customer-dashboard"' : ''}><main>${dashboard ? content : '<strong>Verdefy</strong><h1>' + title + '</h1>' + content}</main></body></html>`, {
    status, headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'},
  });
}
function page(path, message = '', status = 200, emailDelivery = false) {
  const [fields, submit, links] = forms[path];
  return render(routes[path], (message ? `<p role="status">${message}</p>` : '') +
    `<form method="post" action="${path}">${fields}<button>${submit}</button></form><nav>${emailDelivery ? links : path === '/login' ? '<a href="/cadastro">Criar conta</a>' : '<a href="/login">Voltar para o login</a>'}</nav>`, status);
}
const expired = name => cookie(name, '', 0);
function cookie(name, value, age) {
  return `${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
}
function readCookie(request, name) {
  return (request.headers.get('Cookie') || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(name + '='))?.slice(name.length + 1) || '';
}
function redirect(location, ...cookies) {
  const result = new Response(null, {status: 303, headers: {...headers, Location: location}});
  for (const value of cookies) result.headers.append('Set-Cookie', value);
  return result;
}
const accessCookie = '__Host-verdefy-customer';
function provider(env, transport) {
  return async (path, method = 'GET', body, token) => {
    const response = await transport(env.AUTH_URL + '/auth/v1/' + path, {
      method,
      headers: {apikey: env.AUTH_PUBLISHABLE_KEY, 'Content-Type':'application/json',
        ...(token ? {Authorization: 'Bearer ' + token} : {})},
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    return {ok: response.ok, status: response.status, data: await response.json().catch(() => ({}))};
  };
}
const validToken = token => typeof token === 'string' && /^[\w.-]{20,3800}$/.test(token);
function session(result, path = '/conta') {
  const token = result.data.access_token;
  if (!result.ok || !validToken(token) || !result.data.user?.email_confirmed_at)
    return page('/login', 'Confira o e-mail, a senha e a confirmação da conta.', 401);
  return redirect(path, cookie(accessCookie, token, 3600));
}
async function formData(request) {
  const reader = request.body?.getReader();
  if (!reader) return new URLSearchParams();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const {done, value} = await reader.read();
    if (done) return new URLSearchParams(text + decoder.decode());
    size += value.byteLength;
    if (size > 4096) { await reader.cancel(); return null; }
    text += decoder.decode(value, {stream:true});
  }
}
async function handle(request, env, transport) {
  const url = new URL(request.url);
  const path = url.pathname === '/' ? '/login' : url.pathname;
  const asset = notificationAsset(path, request, env, headers);
  if (asset) return asset;
  if (path === '/assets/customer.js' && request.method === 'GET') return new Response(`
    document.addEventListener('click', async event => {
      const button = event.target.closest('[data-copy]');
      if (!button) return;
      const field = button.parentElement.querySelector('textarea');
      try {
        await navigator.clipboard.writeText(field.value);
        button.textContent = 'Copiado';
      } catch {
        field.focus();
        field.select();
        button.textContent = 'Pressione Ctrl+C';
      }
    });
  `, { headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' } });
  if (path.startsWith('/r/')) return await publicInstallation(request, env, url) || new Response('Not found', { status: 404, headers });
  const pushApi = path === '/api/customer-notifications';
  const dashboard = ['/conta','/conta/pedidos','/conta/utms','/conta/lojas','/conta/meta','/conta/meta/callback','/conta/notificacoes','/conta/perfil'].includes(path) || pushApi;
  if (!Object.hasOwn(routes, path) && !dashboard && !['/boas-vindas','/sair'].includes(path))
    return render('Página não encontrada', '<a href="/login">Voltar para o login</a>', 404);
  if (request.method === 'POST' && (request.headers.get('Origin') !== url.origin ||
    request.headers.get('Content-Type')?.split(';')[0] !== (pushApi ? 'application/json' : 'application/x-www-form-urlencoded')))
    return render('Solicitação inválida', '', 403);
  const emailDelivery = env.AUTH_EMAIL_DELIVERY === 'true';
  if (!emailDelivery && ['/confirmar-email','/recuperar-senha','/redefinir-senha'].includes(path))
    return render('Envio de e-mail indisponível', '<a href="/login">Voltar para o login</a>', 503);
  if (request.method === 'GET' && Object.hasOwn(routes,path)) return page(path, '', 200, emailDelivery);
  if (!env.AUTH_URL || !env.AUTH_PUBLISHABLE_KEY || url.origin !== env.CUSTOMER_ORIGIN)
    return render('Acesso indisponível', '<p>A autenticação ainda precisa ser configurada.</p>', 503);
  const auth = provider(env, transport);
  if ((dashboard || path === '/boas-vindas') &&
      (request.method === 'GET' || ((pushApi || ['/boas-vindas', '/conta/lojas','/conta/meta'].includes(path)) && request.method === 'POST'))) {
    const token = readCookie(request, accessCookie);
    if (!validToken(token)) return pushApi ? Response.json({ message: 'Entre no painel.' }, { status: 401, headers }) : redirect('/login');
    const result = await auth('user', 'GET', undefined, token);
    if (!result.ok || !result.data.id || !result.data.email_confirmed_at)
      return pushApi ? Response.json({ message: 'Entre no painel.' }, { status: 401, headers }) : redirect('/login', expired(accessCookie));
    const profile = result.data.user_metadata?.verdefy_profile ?? {};
    if (path === '/boas-vindas') return redirect('/conta');
    if (pushApi) return notificationsApi(request, env, result.data);
    const form = request.method === 'POST' ? await formData(request) : undefined;
    if (form === null) return render('Solicitação grande demais', '', 413);
    return customerDashboard(env, result.data, profile, url, form, render, token);
  }
  if (path === '/sair' && request.method === 'POST') {
    const token = readCookie(request, accessCookie);
    if (validToken(token)) await auth('logout?scope=local', 'POST', undefined, token).catch(() => {});
    return redirect('/login', expired(accessCookie));
  }
  if (request.method !== 'POST' || !Object.hasOwn(routes,path))
    return render('Método indisponível', '<a href="/login">Voltar para o login</a>', 405);
  const form = await formData(request);
  if (!form) return page(path, 'Formulário excede o tamanho permitido.', 413);
  const email = (form.get('email') || '').trim().toLowerCase();
  const password = form.get('password') || '';
  const token = form.get('code') || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      password.length > 128 || (['/cadastro','/redefinir-senha'].includes(path) && password.length < 12) ||
      (['/confirmar-email','/redefinir-senha'].includes(path) && !/^\d{6,10}$/.test(token)))
    return page(path, 'Confira os campos e tente novamente.', 400);
  if (path === '/login') return session(await auth('token?grant_type=password', 'POST', {email,password}));
  if (path === '/cadastro') {
    const name = (form.get('name') || '').trim();
    if (!name || name.length > 80) return page(path, 'Informe seu nome no cadastro.', 400, emailDelivery);
    const result = await auth('signup', 'POST', {email,password,data:{verdefy_profile:{name,completed:true}}});
    if (result.status === 429) return page(path, 'Aguarde alguns minutos para tentar novamente.', 429);
    if (!result.ok && result.data.code !== 'user_already_exists' && result.data.error_code !== 'user_already_exists')
      return page(path, 'Não foi possível concluir o cadastro. Confira os dados e tente novamente.', 400);
    if (!emailDelivery) {
      if (result.ok && validToken(result.data.access_token)) return session(result);
      if (result.ok) return page(path, 'A criação de sessão está indisponível. Tente mais tarde.', 503);
      return page('/login', 'Se você já tem conta, entre com sua senha.', 400);
    }
    return page('/confirmar-email', 'Se o cadastro puder ser confirmado, você receberá um código.');
  }
  if (path === '/confirmar-email') return session(await auth('verify', 'POST', {email,token,type:'signup'}));
  if (path === '/recuperar-senha') {
    const result = await auth('recover', 'POST', {email});
    if (result.status >= 500) return page(path, 'A recuperação está temporariamente indisponível.', 503);
    return page('/redefinir-senha', 'Se houver uma conta para esse e-mail, você receberá um código.');
  }
  const verification = await auth('verify', 'POST', {email,token,type:'recovery'});
  if (!verification.ok || !validToken(verification.data.access_token)) return page(path, 'Código inválido ou expirado. Solicite um novo.', 400);
  const recoveryToken = verification.data.access_token;
  const result = await auth('user', 'PUT', {password}, recoveryToken);
  await auth('logout?scope=global', 'POST', undefined, recoveryToken).catch(() => {});
  if (!result.ok) return page('/recuperar-senha', 'A senha não foi alterada. Solicite um novo código.', 400);
  const response = page('/login', 'Senha redefinida. Entre com a nova senha.');
  response.headers.append('Set-Cookie', expired(accessCookie));
  return response;
}
export function customerAuth(request, env, transport = fetch) {
  return handle(request, env, transport).catch(() =>
    render('Acesso temporariamente indisponível', '<a href="/login">Voltar para o login</a>', 503))
    .then(response => {
      if (new URL(request.url).pathname === '/conta/meta/callback') response.headers.set('Referrer-Policy', 'no-referrer');
      return response;
    });
}
export default {fetch: (request, env) => customerAuth(request, env)};
