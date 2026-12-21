import panel from './dist/_worker.js';
import meta from './services/meta/entry.js';
import sales from './services/sales/worker.js';
import { createCapi } from './services/meta/capi-entry.js';
import { customerApp,customerCallback } from './services/meta/customer-app.js';
import { createSession } from './dist/modules/app-session.js';
import { profitAlerts } from './dist/modules/profit-alerts.js';
import { runAdRules } from './services/meta/src/ad-rules.js';
import { getGeneralMetaToken } from './services/meta/src/worker.js';

const salesRoutes = new Set(['/tracker.js', '/consent.js', '/verdefy.js', '/v1/events', '/v1/connection', '/v1/sales']);

function panelEnvironment(env, ctx) {
  const metaEnv = { ...env, DB: env.META_DB };
  return { ...env, META_CONNECTOR: { fetch: (internalRequest) => meta.fetch(internalRequest, metaEnv, ctx) } };
}

// Resumo de hoje calculado pelo próprio painel (mesmas regras do card Lucro), só dentro do Worker.
// A sessão interna dura 2 minutos e nunca sai do servidor.
async function todayDashboard(env, ctx) {
  const token = await createSession(env, 120000);
  const origin = env.CANONICAL_ORIGIN || 'https://verdefy.internal';
  const r = await panel.fetch(new Request(origin + '/api/dashboard?preset=today', { headers: { Cookie: 'verdefy_session=' + token } }), panelEnvironment(env, ctx));
  if (!r.ok) throw Error('Resumo indisponível (HTTP ' + r.status + ').');
  return r.json();
}

function salesEnvironment(env) {
  return { ...env, DB: env.CENTRAL_DB, META_CAPI: createCapi({ ...env, DB: env.META_DB }) };
}

export default {
  async fetch(request, env, ctx) {
    if(new URL(request.url).origin==='https://meta-app.internal')return customerApp(request,env);
    const relay=customerCallback(request);if(relay)return relay;
    const path = new URL(request.url).pathname;
    if (salesRoutes.has(path)) {
      if (env.ENABLE_SALES_INGEST !== 'true') return new Response('Unavailable', { status: 503 });
      return sales.fetch(request, salesEnvironment(env), ctx);
    }
    if (!env.ADMIN_PASSWORD || !env.SESSION_SIGNING_KEY) {
      return new Response('Verdefy em configuração.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    return panel.fetch(request, panelEnvironment(env, ctx));
  },

  async scheduled(event, env, ctx) {
    if (env.ADMIN_PASSWORD && env.SESSION_SIGNING_KEY && env.WEB_PUSH_VAPID && env.CENTRAL_DB) {
      try { await profitAlerts(env.CENTRAL_DB, () => todayDashboard(env, ctx), event?.scheduledTime || Date.now()); }
      catch (e) { console.log('profit-alerts', e?.message || 'falha'); }
    }
    // Regras automatizadas a cada minuto; antes do drain de vendas para o push
    // enfileirado pela regra sair na mesma rodada. Falha aqui não derruba o resto.
    if (env.CENTRAL_DB && env.META_DB) {
      try {
        const metaEnv = { ...env, DB: env.META_DB };
        await runAdRules(metaEnv, () => getGeneralMetaToken(metaEnv), { now: event?.scheduledTime || Date.now() });
      } catch (e) { console.log('ad-rules', e?.message || 'falha'); }
    }
    if (env.ENABLE_SALES_DRAIN === 'true') {
      await sales.scheduled(event, salesEnvironment(env));
    }
  },
};
