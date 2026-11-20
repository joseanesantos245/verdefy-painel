import { installationRequest } from './installations.js';

const apiPath = '/api/customer-notifications';
const handleFormat = /^[a-f0-9]{32}$/;
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const registrationScript = `
const section = document.querySelector('[data-notifications]');
if (section) {
  const status = section.querySelector('[role="status"]');
  const start = section.querySelector('[data-enable]');
  const stop = section.querySelector('[data-disable]');
  const handle = section.dataset.notifications;
  const deviceKey = 'verdefy:push:' + handle;
  const scope = '/conta/notificacoes/' + handle + '/';
  async function api(data) {
    const response = await fetch('${apiPath}', {
      method: data ? 'POST' : 'GET',
      headers: data ? { 'Content-Type': 'application/json' } : {},
      body: data ? JSON.stringify(data) : undefined
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(body.message || 'Entre novamente no painel.');
    return body;
  }
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    start.hidden = false;
    stop.hidden = false;
    start.onclick = async () => {
      start.disabled = true;
      try {
        if (await Notification.requestPermission() !== 'granted') throw Error('Permissão de notificações não concedida.');
        const { publicKey } = await api();
        if (!publicKey) throw Error('Notificações em configuração.');
        const registration = await navigator.serviceWorker.register(scope + 'sw.js', { scope, updateViaCache: 'none' });
        const installing = registration.installing || registration.waiting;
        if (!registration.active && installing) await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(Error('O aplicativo ainda está carregando.')), 8000);
          const ready = () => {
            if (installing.state === 'activated') { clearTimeout(timeout); resolve(); }
            if (installing.state === 'redundant') { clearTimeout(timeout); reject(Error('Não foi possível registrar o aplicativo.')); }
          };
          installing.addEventListener('statechange', ready);
          ready();
        });
        const device = localStorage.getItem(deviceKey) || crypto.randomUUID();
        localStorage.setItem(deviceKey, device);
        const key = Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
        let subscription = await registration.pushManager.getSubscription();
        const oldKey = subscription?.options.applicationServerKey;
        if (subscription && (subscription.expirationTime && subscription.expirationTime <= Date.now() ||
            oldKey && (oldKey.byteLength !== key.length || new Uint8Array(oldKey).some((byte, index) => byte !== key[index])))) {
          await subscription.unsubscribe();
          subscription = null;
        }
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        }
        await api({ action: 'subscribe', id: device, subscription: subscription.toJSON() });
        status.textContent = 'Notificações ativas neste dispositivo.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        start.disabled = false;
      }
    };
    stop.onclick = async () => {
      stop.disabled = true;
      try {
        const device = localStorage.getItem(deviceKey);
        if (device) await api({ action: 'remove', id: device });
        const registration = await navigator.serviceWorker.getRegistration(scope);
        if (registration?.scope === location.origin + scope) {
          const subscription = await registration.pushManager.getSubscription();
          await subscription?.unsubscribe();
          await registration.unregister();
        }
        localStorage.removeItem(deviceKey);
        status.textContent = 'Notificações desativadas neste dispositivo.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        stop.disabled = false;
      }
    };
  } else {
    status.textContent = 'Este navegador não oferece notificações. No iPhone, abra pelo ícone na tela de início.';
  }
}
`;
const serviceWorker = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const data = event.data?.json();
    if (!data || !['Pix Gerado - Verdefy', 'Venda Aprovada - Verdefy'].includes(data.title)) return;
    await self.registration.showNotification(data.title, { body: data.body, tag: data.tag, icon: '/assets/customer-icon.svg' });
  })().catch(() => {}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/conta'));
});
`;
const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="36" fill="#1b342b"/><path d="M47 56h24l25 59 25-59h24l-38 81H85z" fill="#8ceac5"/></svg>';

export function notificationAsset(path, request, env, headers) {
  if (request.method !== 'GET' || new URL(request.url).origin !== env.CUSTOMER_ORIGIN) return null;
  const script = body => new Response(body, { headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' } });
  if (path === '/assets/customer-notifications.js') return script(registrationScript);
  if (/^\/conta\/notificacoes\/[a-f0-9]{32}\/sw\.js$/.test(path)) return script(serviceWorker);
  if (path === '/assets/customer-icon.svg') return new Response(icon, { headers: { ...headers, 'Content-Type': 'image/svg+xml' } });
  if (path === '/manifest.webmanifest') return new Response(JSON.stringify({
    name: 'Verdefy', short_name: 'Verdefy', start_url: '/conta', scope: '/', display: 'standalone',
    background_color: '#10241d', theme_color: '#1b342b',
    icons: [{ src: '/assets/customer-icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }), { headers: { ...headers, 'Content-Type': 'application/manifest+json' } });
  return null;
}

export async function notificationsPage(env, user, page) {
  const handle = env.CUSTOMER_INSTALLATIONS?.[user.id];
  const config = await installationRequest(env, user, '/push');
  if (!config?.ok || !handleFormat.test(handle || '') || !(await config.json()).publicKey)
    return page('Notificações', '<p>As notificações deste painel ainda precisam ser configuradas.</p>');
  return page('Notificações', '<section data-notifications="' + handle + '">' +
    '<p>Receba avisos separados para Pix gerado e venda aprovada.</p><p role="status"></p>' +
    '<button type="button" data-enable hidden>Ativar neste dispositivo</button>' +
    '<button type="button" data-disable hidden>Desativar neste dispositivo</button>' +
    '</section><script src="/assets/customer-notifications.js" defer></script>');
}

export async function notificationsApi(request, env, user) {
  if (request.method === 'GET') return await installationRequest(env, user, '/push') || reply({ publicKey: null });
  const reader = request.body?.getReader();
  if (!reader) return reply({ message: 'Assinatura inválida.' }, 400);
  const decoder = new TextDecoder();
  let size = 0, body = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      return reply({ message: 'Assinatura grande demais.' }, 413);
    }
    body += decoder.decode(value, { stream: true });
  }
  let data;
  try { data = JSON.parse(body + decoder.decode()); } catch { return reply({ message: 'Assinatura inválida.' }, 400); }
  if (!data || typeof data !== 'object') return reply({ message: 'Assinatura inválida.' }, 400);
  return await installationRequest(env, user, '/push', data) || reply({ message: 'Notificações em configuração.' }, 503);
}
