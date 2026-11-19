import panel from './dist/_worker.js';
import meta from './services/meta/entry.js';
import sales from './services/sales/worker.js';
import { Capi } from './services/meta/capi-entry.js';

const salesRoutes = new Set(['/tracker.js', '/v1/events', '/v1/connection', '/v1/sales']);

function salesEnvironment(env, ctx) {
  return { ...env, DB: env.CENTRAL_DB, META_CAPI: new Capi(ctx, { ...env, DB: env.META_DB }) };
}

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (salesRoutes.has(path)) {
      if (env.ENABLE_SALES_INGEST !== 'true') return new Response('Unavailable', { status: 503 });
      return sales.fetch(request, salesEnvironment(env, ctx));
    }
    if (!env.ADMIN_PASSWORD || !env.SESSION_SIGNING_KEY) {
      return new Response('Verdefy em configuração.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    const metaEnv = { ...env, DB: env.META_DB };
    return panel.fetch(request, {
      ...env,
      META_CONNECTOR: { fetch: (internalRequest) => meta.fetch(internalRequest, metaEnv, ctx) },
    });
  },

  async scheduled(event, env, ctx) {
    if (env.ENABLE_SALES_DRAIN === 'true') {
      await sales.scheduled(event, salesEnvironment(env, ctx));
    }
  },
};
