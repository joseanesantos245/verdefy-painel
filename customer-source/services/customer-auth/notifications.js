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
  // O navegador só mostra o pedido de permissão uma vez: com a permissão bloqueada, o pedido volta negado na hora.
  const blocked = 'As notificações estão bloqueadas neste navegador. Abra o cadeado ao lado do endereço, permita as notificações e recarregue a página.';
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
  // O estado vem do servidor: limpar os dados do site no navegador não remove o aparelho registrado.
  async function activeDevice() {
    const device = localStorage.getItem(deviceKey);
    if (!device) return null;
    try {
      const state = await api({ action: 'test-device', id: device });
      return state.ok ? device : null;
    } catch { return null; }
  }
  async function syncStatus() {
    if (Notification.permission === 'denied') { status.textContent = blocked; return; }
    if (await activeDevice()) { status.textContent = 'Notificações ativas neste dispositivo.'; return; }
    status.textContent = Notification.permission === 'granted'
      ? 'A permissão está liberada, mas este dispositivo ainda não está ativo. Use Ativar neste dispositivo.'
      : 'Ative as notificações neste dispositivo para receber os avisos.';
  }
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    start.hidden = false;
    stop.hidden = false;
    syncStatus();
    start.onclick = async () => {
      start.disabled = true;
      try {
        const granted = await Notification.requestPermission();
        if (granted !== 'granted') throw Error(granted === 'denied' ? blocked : 'Permissão de notificações não concedida.');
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
    // Modo de teste: so envia para aparelhos marcados e a marcacao [TESTE] vem do servidor.
    const testBox = section.querySelector('[data-push-test]');
    if (testBox) {
      const testKey = testBox.querySelector('[data-test-device]');
      const testAmount = testBox.querySelector('[data-test-amount]');
      const testStatus = testBox.querySelector('[data-test-status]');
      // O campo é dinheiro em reais: aceita "0,01", "50", "50,00", "1.234,56" e "R$ 25,50". O valor vai
      // ao servidor em centavos inteiros, que é o formato que ele valida (1 a 10000000).
      // Os regexes usam [0-9] de propósito: dentro deste template literal o escape \\d perde a barra e
      // vira a letra "d", e o campo passava a apagar os dígitos e a zerar qualquer valor digitado.
      const testMinCents = 1;
      const testMaxCents = 10000000;
      const reaisText = 'Informe um valor em reais entre R$ 0,01 e R$ 100.000,00.';
      const onlyDigits = text => String(text).replace(/[^0-9]/g, '');
      // Formato do real: 123456 centavos -> "1.234,56" (ponto de milhar, vírgula de centavos).
      const formatReais = cents => {
        const reais = String(Math.floor(cents / 100)).replace(/[0-9](?=([0-9]{3})+$)/g, '$&.');
        return reais + ',' + String(cents % 100).padStart(2, '0');
      };
      // Máscara de dinheiro: cada dígito entra pela direita e a vírgula aparece sozinha, como em banco:
      // "1" vira "0,01", "11" vira "0,11" e "111" vira "1,11". Sem a máscara era possível digitar
      // "111,1111111"; agora o campo nunca mostra um valor quebrado e o limite é 100.000,00.
      const maskReais = text => {
        const digits = onlyDigits(text).replace(/^0+/, '');
        if (!digits) return '';
        const cents = Number(digits);
        if (!Number.isSafeInteger(cents) || cents > testMaxCents) return formatReais(testMaxCents);
        return formatReais(cents);
      };
      const parseReais = text => {
        // Sem dígito nenhum não há valor para enviar.
        let value = String(text).replace(/[^0-9.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
        if (!value) return 0;
        const comma = value.lastIndexOf(',');
        if (comma >= 0) {
          // Com vírgula, ela é o decimal do real e os pontos são milhares: "1.234,56".
          value = value.slice(0, comma).replace(/[.,]/g, '') + '.' + value.slice(comma + 1).replace(/[.,]/g, '');
        } else if ((value.match(/[.]/g) || []).length > 1 || /[.][0-9][0-9][0-9]$/.test(value)) {
          // Sem vírgula, ponto seguido de três dígitos é milhar: "1.000" é mil reais, não um real.
          value = value.replace(/[.]/g, '');
        }
        const cents = Math.round(Number(value) * 100);
        return Number.isSafeInteger(cents) ? cents : 0;
      };
      // Digitar, colar ou sair do campo passa pela máscara: "R$ 25,50" colado vira "25,50".
      const applyMask = () => {
        const masked = maskReais(testAmount.value);
        if (masked !== testAmount.value) testAmount.value = masked;
      };
      testAmount.addEventListener('input', applyMask);
      testAmount.addEventListener('change', applyMask);
      // O campo abre com 0,01 selecionado: o primeiro dígito digitado substitui o valor padrão.
      testAmount.addEventListener('focus', () => { if (testAmount.select) testAmount.select(); });
      const syncTest = async () => {
        const device = localStorage.getItem(deviceKey);
        if (!device) return;
        try {
          const state = await api({ action: 'test-device', id: device });
          testKey.checked = state.testDevice === true;
        } catch {}
      };
      testBox.hidden = false;
      syncTest();
      testKey.onchange = async () => {
        const device = localStorage.getItem(deviceKey);
        if (!device) {
          testKey.checked = false;
          testStatus.textContent = 'Ative as notificações neste aparelho primeiro.';
          return;
        }
        try {
          const state = await api({ action: 'test-device', id: device, enabled: testKey.checked });
          testStatus.textContent = state.testDevice ? 'Este aparelho recebe notificações de teste.' : 'Este aparelho não recebe mais testes.';
        } catch (error) {
          testKey.checked = !testKey.checked;
          testStatus.textContent = error.message;
        }
      };
      const sendTest = async kind => {
        const device = localStorage.getItem(deviceKey);
        if (!device) { testStatus.textContent = 'Ative as notificações neste aparelho primeiro.'; return; }
        // O servidor recebe centavos inteiros: 0,01 -> 1. Fora da faixa, o aviso diz o limite real.
        const amount = parseReais(testAmount.value);
        if (amount < testMinCents || amount > testMaxCents) { testStatus.textContent = reaisText; return; }
        testAmount.value = formatReais(amount);
        testStatus.textContent = 'Enviando...';
        try {
          const result = await api({ action: 'test', id: device, kind: kind, amount: amount });
          testStatus.textContent = 'Teste enviado para ' + result.queued + ' aparelho(s) de teste.';
        } catch (error) {
          testStatus.textContent = error.message;
        }
      };
      testBox.querySelector('[data-test-pix]').onclick = () => sendTest('pix');
      testBox.querySelector('[data-test-paid]').onclick = () => sendTest('paid');
    }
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
    if (!data || !['Pix Gerado - Verdefy', 'Venda Aprovada - Verdefy', '[TESTE] Pix gerado', '[TESTE] Venda aprovada'].includes(data.title)) return;
    await self.registration.showNotification(data.title, { body: data.body, tag: data.tag, icon: '/assets/customer-icon.svg' });
  })().catch(() => {}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/conta'));
});
`;
const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="36" fill="#1b342b"/><path d="M47 56h24l25 59 25-59h24l-38 81H85z" fill="#8ceac5"/></svg>';
// A página é servida dentro do painel (app.css/modern.css) e o CSP é style-src 'self': o CSS precisa ser
// um asset próprio, senão o checkbox herda padding/width do painel e vira uma caixa larga.
const pushStyles = `
.vf-push p{margin:0 0 10px;line-height:1.5}
.vf-push [role="status"]{min-height:1.4em}
.vf-push h2{font-size:17px;margin:22px 0 8px}
.vf-push .vf-actions,.vf-push .vf-test{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}
.vf-push .vf-actions button,.vf-push .vf-test button{width:auto;min-width:0}
.vf-push label.vf-check{display:flex;align-items:center;gap:10px;margin:14px 0;font-weight:600}
.vf-push label.vf-check input{width:18px;height:18px;min-height:0;padding:0;margin:0;flex:none;accent-color:#81e6bc}
.vf-push label.vf-field{display:block;margin:14px 0}
.vf-push label.vf-field input{display:block;width:100%;max-width:220px;margin-top:6px}
`;


export function notificationAsset(path, request, env, headers) {
  if (request.method !== 'GET' || new URL(request.url).origin !== env.CUSTOMER_ORIGIN) return null;
  const script = body => new Response(body, { headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' } });
  if (path === '/assets/customer-notifications.js') return script(registrationScript);
  if (path === '/assets/customer-notifications.css')
    return new Response(pushStyles, { headers: { ...headers, 'Content-Type': 'text/css; charset=utf-8' } });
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
  return page('Notificações', '<section class="vf-push" data-notifications="' + handle + '">' +
    '<p>Receba avisos separados para Pix gerado e venda aprovada.</p><p role="status"></p>' +
    '<div class="vf-actions"><button type="button" data-enable hidden>Ativar neste dispositivo</button>' +
    '<button type="button" data-disable hidden>Desativar neste dispositivo</button></div>' +
    '<section data-push-test hidden><h2>Teste de notificação</h2>' +
    '<p>Envia uma notificação marcada como <strong>[TESTE]</strong> apenas para os aparelhos marcados como teste. Nenhuma venda é registrada e os números do painel não mudam.</p>' +
    '<label class="vf-check"><input type="checkbox" data-test-device> Este aparelho é de teste</label>' +
    '<label class="vf-field">Valor do teste (R$)<input type="text" inputmode="numeric" value="0,01" placeholder="0,00" autocomplete="off" required data-test-amount></label>' +
    '<div class="vf-test"><button type="button" data-test-pix>Enviar Pix gerado de teste</button>' +
    '<button type="button" data-test-paid>Enviar venda aprovada de teste</button></div>' +
    '<p role="status" data-test-status></p></section>' +
    '</section><script src="/assets/customer-notifications.js?v=3" defer></script>',
    200, '/assets/customer-notifications.css');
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
