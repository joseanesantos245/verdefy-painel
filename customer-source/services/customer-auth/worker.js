import {panelApi,panelDocument} from './panel.js';
import {installationStatus,withInstallation} from './provisioning.js';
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
function render(title, content, status = 200, dashboard = false, styles = '') {
  if(dashboard)return new Response('<!doctype html><html lang="pt-BR" data-theme="black"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | Verdefy</title><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/icons/favicon.svg">'+
    '<link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/dashboard-theme.css"><link rel="stylesheet" href="/modern.css"><link rel="stylesheet" href="/themes.css"><link rel="stylesheet" href="/customer-setup.css">'+styles+'<script src="/theme-preference.js"></script><script src="/assets/customer.js" defer></script></head><body class="sidebar-fixed">'+content+'</body></html>',
    {status,headers:{...headers,'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; worker-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'self'; font-src 'self'; style-src 'self'; form-action 'self' https://www.facebook.com; frame-ancestors 'none'; base-uri 'none'"}});

  return new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Verdefy</title><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/icons/favicon.svg"><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at top right,#285445,#10241d 70%);color:#f4fff9;font:16px system-ui}main{background:#1b342b;border:1px solid #426459;border-radius:22px;padding:clamp(23px,6vw,42px);width:min(100%,440px);box-shadow:0 25px 70px #091c14a0}strong{color:#8ceac5}h1{font-size:clamp(25px,7vw,34px);margin:.5em 0}label{display:grid;gap:6px;margin:16px 0}input,select,button{width:100%;padding:12px;border-radius:8px;font:inherit}input,select{background:#10291f;border:1px solid #607e72;color:#fff}button{background:#81e6bc;color:#0c2a1e;font-weight:700;border:0;cursor:pointer}a{color:#a8f0d2}nav{display:flex;gap:12px;justify-content:space-between;flex-wrap:wrap;margin-top:22px;font-size:14px}p{line-height:1.45;color:#d1e8de}form+form{margin-top:12px}form+form button{background:#24483a;border:1px solid #668d7c;color:white}:focus-visible{outline:2px solid #adf3d7;outline-offset:3px}
body{background:radial-gradient(ellipse at 50% 45%,#06241a 0%,#030c08 48%,#010302 100%)!important;overflow:hidden}.login-warp{position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none}.login-aurora{position:fixed;left:50%;top:50%;width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;background:conic-gradient(from 0deg,#28e2a400,#28e2a455,#19b98400,#3df5c255,#0b6b4a00,#28e2a455,#28e2a400);filter:blur(70px);opacity:.45;mix-blend-mode:screen;pointer-events:none;z-index:0;animation:login-aurora 12s linear infinite}@keyframes login-aurora{to{transform:rotate(360deg)}}main{position:relative;z-index:1;background:rgba(18,40,31,.62)!important;-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border:1px solid #28e2a44d!important;box-shadow:0 28px 90px #000b,0 0 60px #28e2a426,inset 0 1px 0 #ffffff14!important;animation:login-in .9s cubic-bezier(.2,.8,.2,1) both}@keyframes login-in{from{opacity:0;transform:translateY(18px) scale(.97);filter:blur(6px)}}
</style></head><body><main><strong>Verdefy</strong><h1>${title}</h1>${content}</main><script src="/login-fx.js?v=1" defer></script></body></html>`, {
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
const refreshCookie = '__Host-verdefy-refresh';
const validRefresh = token => typeof token==='string' && /^[\w.-]{12,4096}$/.test(token);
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
  // Primeira abertura após entrar: abertura de pelo menos 3 s (cookie de uso único lido pelo boot.js).
  return redirect(path, cookie(accessCookie, token, 3600),
    validRefresh(result.data.refresh_token)?cookie(refreshCookie,result.data.refresh_token,2592000):expired(refreshCookie),
    'verdefy_welcome=1; Path=/; Max-Age=120; Secure; SameSite=Lax');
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
async function handle(request, env, transport, sessionState) {
  const url = new URL(request.url);
  const path = url.pathname === '/' ? '/conta' : url.pathname;
  const asset = notificationAsset(path, request, env, headers);
  if (asset) return asset;
  if (request.method === 'GET' && ['/favicon.ico','/icons/favicon.svg','/login-fx.js'].includes(path) && env.ASSETS) return env.ASSETS.fetch(request);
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
  if (request.method === 'GET' && path === '/termos') {
    return render('Termos de Serviço',
      '<div style="line-height:1.6;font-size:14px;color:#d1e8de;">' +
      '<p>Ao utilizar o Verdefy, você concorda com os termos de uso do serviço para gestão e acompanhamento de anúncios.</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">1. Uso do serviço</h2>' +
      '<p>O Verdefy é uma plataforma de gestão e análise de métricas de anúncios e vendas online.</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">2. Responsabilidade do usuário</h2>' +
      '<p>O usuário é responsável pela veracidade das informações e pela conformidade com as políticas de publicidade da Meta.</p>' +
      '<p><a href="/login">Voltar ao painel</a></p>' +
      '</div>');
  }
  if (request.method === 'GET' && path === '/privacidade') {
    return render('Política de Privacidade',
      '<div style="line-height:1.6;font-size:14px;color:#d1e8de;">' +
      '<p>A Verdefy respeita a sua privacidade e protege seus dados de tráfego e campanhas.</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">1. Informações coletadas</h2>' +
      '<p>Ao conectar sua conta da Meta (Facebook Ads), coletamos identificadores de contas de anúncios, campanhas, conjuntos de anúncios e métricas de desempenho agregadas para exibição no seu painel.</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">2. Uso dos dados</h2>' +
      '<p>Os dados são utilizados exclusivamente para consulta, métricas de ROI e gestão no painel do usuário autenticado. Não compartilhamos nem vendemos seus dados para terceiros.</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">3. Armazenamento e Segurança</h2>' +
      '<p>Tokens de acesso são armazenados de forma criptografada em banco de dados isolado e exclusivo de cada instalação.</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">4. Contato</h2>' +
      '<p>Dúvidas sobre privacidade podem ser enviadas para o suporte.</p>' +
      '<p><a href="/login">Voltar ao painel</a></p>' +
      '</div>');
  }
  if (request.method === 'GET' && path === '/exclusao-dados') {
    return render('Exclusão de Dados do Usuário',
      '<div style="line-height:1.6;font-size:14px;color:#d1e8de;">' +
      '<p>De acordo com as diretrizes da Meta e a LGPD, você pode solicitar a exclusão de seus dados do Verdefy a qualquer momento:</p>' +
      '<h2 style="font-size:16px;color:#8ceac5;margin-top:16px;">Como desconectar e excluir seus dados:</h2>' +
      '<ol style="padding-left:20px;line-height:1.6;">' +
      '<li>Acesse seu painel Verdefy e vá em <strong>Integrações &rarr; Meta Ads</strong>.</li>' +
      '<li>Clique em <strong>Desconectar perfil do Facebook</strong>. Isso remove imediatamente todos os tokens de acesso e vínculos do banco de dados.</li>' +
      '<li>Alternativamente, no seu Facebook pessoal, acesse <strong>Configurações e privacidade &rarr; Configurações &rarr; Aplicativos e sites</strong>, localize o aplicativo <strong>Verdefy</strong> e clique em <strong>Remover</strong>.</li>' +
      '</ol>' +
      '<p><a href="/login">Voltar ao painel</a></p>' +
      '</div>');
  }
  const pushApi = ['/api/customer-notifications','/api/push'].includes(path);
  const panelEndpoint = path.startsWith('/api/') && !pushApi;
  const panelAsset = /^\/(?:[\w-]+\.(?:js|css)|modules\/[\w-]+\.js|icons\/[\w.-]+|fonts\/[\w.-]+)$/.test(path);
  const panelView = ['/conta','/pedidos','/campanhas','/entregas','/configuracoes'].includes(path);
  const dashboard = ['/conta','/conta/pedidos','/conta/utms','/conta/lojas','/conta/meta','/conta/meta/callback','/conta/notificacoes','/conta/perfil'].includes(path) || pushApi || panelEndpoint || panelAsset || panelView;
  if (!Object.hasOwn(routes, path) && !dashboard && !['/boas-vindas','/sair'].includes(path))
    return render('Página não encontrada', '<a href="/login">Voltar para o login</a>', 404);
  if (request.method === 'POST' && (request.headers.get('Origin') !== url.origin ||
    request.headers.get('Content-Type')?.split(';')[0] !== (pushApi || panelEndpoint ? 'application/json' : 'application/x-www-form-urlencoded')))
    return render('Solicitação inválida', '', 403);
  const emailDelivery = env.AUTH_EMAIL_DELIVERY === 'true';
  if (!emailDelivery && ['/confirmar-email','/recuperar-senha','/redefinir-senha'].includes(path))
    return render('Envio de e-mail indisponível', '<a href="/login">Voltar para o login</a>', 503);
  if (request.method === 'GET' && Object.hasOwn(routes,path)) return page(path, '', 200, emailDelivery);
  if (!env.AUTH_URL || !env.AUTH_PUBLISHABLE_KEY || url.origin !== env.CUSTOMER_ORIGIN)
    return render('Acesso indisponível', '<p>A autenticação ainda precisa ser configurada.</p>', 503);
  const auth = provider(env, transport);
  if ((dashboard || path === '/boas-vindas') &&
      (request.method === 'GET' || ((pushApi || panelEndpoint || ['/boas-vindas', '/conta/lojas','/conta/meta'].includes(path)) && request.method === 'POST'))) {
    let token = readCookie(request, accessCookie);
    let result = validToken(token)?await auth('user', 'GET', undefined, token):{ok:false,status:401};
    const refresh = readCookie(request,refreshCookie);
    if(!result.ok && result.status===401 && validRefresh(refresh)){
      const renewed=await auth('token?grant_type=refresh_token','POST',{refresh_token:refresh});
      if(renewed.ok&&validToken(renewed.data.access_token)&&validRefresh(renewed.data.refresh_token)){
        token=renewed.data.access_token;
        result=await auth('user','GET',undefined,token);
        if(result.ok&&result.data.id&&result.data.email_confirmed_at)sessionState.cookies=[cookie(accessCookie,token,3600),cookie(refreshCookie,renewed.data.refresh_token,2592000)];
      }
    }
    if (!result.ok || !result.data.id || !result.data.email_confirmed_at)
      {sessionState.cookies=[expired(accessCookie),expired(refreshCookie)];
      return pushApi || panelEndpoint ? Response.json({ message: 'Entre no painel.' }, { status: 401, headers }) : redirect('/login');}
    if(path==='/api/installation')return Response.json(await installationStatus(env,result.data,request.method==='POST'),{headers});
    if(!panelAsset)env=await withInstallation(env,result.data);
    if(path==='/api/meta/connect'&&request.method==='GET')return customerDashboard(env,result.data,
      result.data.user_metadata?.verdefy_profile??{},new URL('/conta/meta',url),new URLSearchParams({action:'start'}),render,token);
    if(path==='/api/customer-profile'&&request.method==='POST'){
      const text=await request.text();
      if(text.length>1024)return Response.json({message:'Nome inválido.'},{status:413,headers});
      const input=JSON.parse(text),name=typeof input.name==='string'?input.name.trim():'';
      if(!name||name.length>60)return Response.json({message:'Informe seu nome.'},{status:400,headers});
      const metadata=result.data.user_metadata||{};
      const saved=await auth('user','PUT',{data:{...metadata,verdefy_profile:{...metadata.verdefy_profile,name}}},token);
      return Response.json({ok:saved.ok},{status:saved.ok?200:503,headers});
    }
    if(panelEndpoint)return panelApi(request,env,result.data);
    if(panelAsset)return env.ASSETS.fetch(request);
    if(panelView && env.ASSETS)return panelDocument(request,env,result.data);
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
    return redirect('/login', expired(accessCookie),expired(refreshCookie));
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
  const sessionState={cookies:[]};
  return handle(request, env, transport,sessionState).catch(() =>
    render('Acesso temporariamente indisponível', '<a href="/login">Voltar para o login</a>', 503))
    .then(response => {
      for(const value of sessionState.cookies)response.headers.append('Set-Cookie',value);
      if (new URL(request.url).pathname === '/conta/meta/callback') response.headers.set('Referrer-Policy', 'no-referrer');
      return response;
    });
}
export default {fetch: (request, env) => customerAuth(request, env)};
