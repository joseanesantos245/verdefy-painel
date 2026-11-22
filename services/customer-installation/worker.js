import {customerPanel} from './panel.js';
import { initSales, validateSale } from '../sales/order-storage.js';
import { publicTracking } from '../sales/public-tracking.js';
import { drainCapi } from '../sales/capi.js';
import { initIntegrations, tokenHash } from '../sales/schema.js';
import { drainPush } from '../sales/push.js';
import { customerCapi, metaOperation, panelMeta } from './meta.js';
import { manageCustomerPush } from './push.js';
import { readJson, recordReceipt, persistReceipt } from './receipt.js';
import { asaasConfigured, drainAsaas, receiveAsaas } from './asaas.js';

const pattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const options = { headers: { 'Cache-Control': 'no-store' } };
const json = (data, status = 200) => Response.json(data, { ...options, status });
const message = (status, text) => json({ message: text }, status);

async function initialize(db) {
  await initIntegrations(db);
  await initSales(db);
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS customer_stores(id TEXT PRIMARY KEY, source TEXT NOT NULL UNIQUE, name TEXT NOT NULL, origin TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS customer_receipts(store_id TEXT PRIMARY KEY, received_at INTEGER NOT NULL, status TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS gateway_fees(gateway TEXT PRIMARY KEY,percent REAL NOT NULL,fixed_cents INTEGER NOT NULL,updated_at TEXT NOT NULL)'),
  ]);
}

async function stores(db) {
  const result = await db.prepare(`SELECT s.*,
    (SELECT max(at) FROM tracking_events WHERE pixel_id=s.id) AS last_visit,
    r.received_at AS last_receipt, r.status AS receipt_status,
    (SELECT count(*) FROM api_credentials WHERE source=s.source AND revoked_at IS NULL) AS active_keys
    FROM customer_stores s LEFT JOIN customer_receipts r ON r.store_id=s.id ORDER BY s.created_at`).all();
  return result.results;
}

async function createStore(db, input) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  let origin;
  try {
    const domain = input.domain.trim();
    const url = new URL(domain.includes('://') ? domain : 'https://' + domain);
    if (url.protocol !== 'https:' || url.pathname !== '/' || url.username || url.password || url.port ||
        url.search || url.hash || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(url.hostname)) throw Error();
    origin = url.origin;
  } catch {
    return message(400, 'Informe apenas o domínio HTTPS da loja.');
  }
  if (!name || name.length > 80) return message(400, 'Informe um nome de até 80 caracteres.');
  const id = crypto.randomUUID(), at = Date.now();
  try {
    await db.batch([
      db.prepare('INSERT INTO customer_stores (id,source,name,origin,created_at) VALUES (?,?,?,?,?)').bind(id, id, name, origin, at),
      db.prepare('INSERT INTO tracking_pixels (id,name,origin,created_at) VALUES (?,?,?,?)').bind(id, name, origin, at),
    ]);
  } catch (error) {
    if (await db.prepare('SELECT id FROM customer_stores WHERE origin=?').bind(origin).first())
      return message(409, 'Este domínio já está cadastrado no seu painel.');
    throw error;
  }
  return json({ id }, 201);
}

async function credentials(db, store, action) {
  const at = Date.now();
  const revoke = db.prepare('UPDATE api_credentials SET revoked_at=? WHERE source=? AND revoked_at IS NULL').bind(at, store.source);
  if (action === 'revoke') {
    await revoke.run();
    return json({ ok: true });
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = 'vfy_' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  await db.batch([
    revoke,
    db.prepare('INSERT INTO api_credentials (id,name,source,token_hash,created_at) VALUES (?,?,?,?,?)')
      .bind(crypto.randomUUID(), store.name, store.source, await tokenHash(token), at),
  ]);
  return json({ token }, 201);
}

async function dashboard(db, id) {
  const store = pattern.test(id || '') && await db.prepare('SELECT source FROM customer_stores WHERE id=?').bind(id).first();
  if (!store) return message(404, 'Loja não encontrada.');
  const source = store.source;
  const queries = await Promise.all([
    db.prepare(`WITH approved AS (
      SELECT CAST(json_extract(body,'$.amount') AS INTEGER) AS amount,
        CAST(json_extract(body,'$.netAmount') AS INTEGER) AS net, json_extract(body,'$.gateway') AS gateway
      FROM verdefy_sales WHERE source=? AND coalesce(json_extract(body,'$.status'),'paid')='paid'
      ), amounts AS (
        SELECT amount,net,CASE WHEN net IS NULL AND f.gateway IS NOT NULL
          THEN max(0,amount-CAST(round(amount*f.percent/100) AS INTEGER)-f.fixed_cents) END AS estimate
        FROM approved LEFT JOIN gateway_fees f USING(gateway)
      )
      SELECT count(*) AS paid,sum(amount) AS gross,count(net) AS confirmed,
        count(estimate) AS estimated,sum(coalesce(net,estimate)) AS net FROM amounts`).bind(source).first(),
    db.prepare(`SELECT body,status FROM (SELECT coalesce(s.body,p.body) AS body,
      CASE WHEN s.body IS NULL THEN p.status ELSE json_extract(s.body,'$.status') END AS status
      FROM verdefy_pix_orders p LEFT JOIN verdefy_sales s USING(source,order_id) WHERE p.source=?
      UNION ALL SELECT body, json_extract(body,'$.status') FROM verdefy_sales s WHERE source=?
      AND NOT EXISTS (SELECT 1 FROM verdefy_pix_orders p WHERE p.source=s.source AND p.order_id=s.order_id))
      ORDER BY julianday(json_extract(body,'$.createdAt')) DESC LIMIT 30`).bind(source, source).all(),
  ]);
  const [stats, rows] = queries;
  return json({
    paid: stats.paid, gross: stats.gross ?? 0,
    net: stats.paid && stats.confirmed === stats.paid ? stats.net : null,
    estimatedNet: stats.estimated > 0 && stats.estimated + stats.confirmed === stats.paid ? stats.net : null,
    orders: rows.results.map(row => {
      const order = JSON.parse(row.body);
      const utmId = order.tracking?.utm_id;
      return { id: order.orderId, status: row.status, amount: order.amount,
        campaignId: /^\d{5,30}$/.test(utmId || '') ? utmId : null };
    }),
  });
}

async function incoming(request, env, ctx) {
  const token = /^Bearer (vfy_[a-f0-9]{64})$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) return message(401, 'Credencial inválida ou revogada.');
  await initialize(env.DB);
  const store = await env.DB.prepare(`SELECT s.id,s.source,s.origin FROM customer_stores s JOIN api_credentials c ON c.source=s.source
    WHERE c.token_hash=? AND c.revoked_at IS NULL`).bind(await tokenHash(token)).first();
  if (!store) return message(401, 'Credencial inválida ou revogada.');
  if (request.method === 'GET') return json({ ok: true, source: store.source });
  let order, browser;
  try {
    const input = await readJson(request, 65536);
    if (input?.confirmedByProvider !== true) throw Error();
    order = validateSale(input, store.source);
    if (order.tracking.verdefy_pixel && order.tracking.verdefy_pixel !== store.id) throw Error();
    order.capiAllowed = input.tracking?.metaConsent === true && typeof input.eventId === 'string' && input.eventId.length > 0;
    if (order.capiAllowed) order.tracking.verdefy_pixel = store.id;
    const signal = input.tracking?._browser || {};
    if (signal.source_url && new URL(signal.source_url).origin === store.origin) {
      browser = { source_url: signal.source_url, fbp: signal.fbp, fbc: signal.fbc, ip: signal.ip, user_agent: signal.user_agent };
    }
  } catch {
    await recordReceipt(env.DB, store.id, 'invalid');
    return message(400, 'Confira origem, confirmação do gateway, evento e valores em centavos.');
  }
  const result = await persistReceipt(env, ctx, store.id, order, browser);
  if (result.state === 'refund_without_paid_record') return message(409, 'Estorno sem registro de pagamento. Inclua paidAt confirmado.');
  return json({ ok: true, ...result });
}

export default {
  scheduled(event, env, ctx) {
    return Promise.allSettled([drainCapi({ ...env, META_CAPI: customerCapi(env) }), drainPush(env), drainAsaas(env, ctx)]);
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!pattern.test(env.CUSTOMER_OWNER || '') || !env.DB) return message(503, 'Instalação em configuração.');
    try {
      if (url.origin === env.PORTAL_ORIGIN) {
        if (url.pathname === '/tracker.js' || url.pathname === '/v1/events')
          return await publicTracking(request, env, url);
        const gateway = /^\/v1\/asaas\/([a-f0-9-]{36})$/.exec(url.pathname);
        if (gateway && request.method === 'POST') return await receiveAsaas(request, env, ctx, gateway[1]);
        if (url.pathname === '/v1/sales' && request.method === 'POST' ||
            url.pathname === '/v1/connection' && request.method === 'GET') return await incoming(request, env, ctx);
      }
      if (url.origin !== 'https://installation.internal' || request.headers.get('X-Verdefy-Customer') !== env.CUSTOMER_OWNER)
        return message(401, 'Acesso restrito à instalação.');
      if (url.pathname === '/push' && request.method === 'GET') return await manageCustomerPush(env);
      if (url.pathname === '/push' && request.method === 'POST') {
        const data = await readJson(request, 4096).catch(() => null);
        return data ? await manageCustomerPush(env, data) : message(400, 'Assinatura inválida.');
      }
      await initialize(env.DB);
      if (url.pathname.startsWith('/api/')) {
        const status = await panelMeta(new Request('https://meta.internal/api/central-meta/status'),env);
        const state = await status.json();
        const customerName = request.headers.get('X-Verdefy-Name') || '';
        return await customerPanel(request,{
          ...env,CENTRAL_DB:env.DB,ADMIN_EMAIL:env.CUSTOMER_OWNER,CUSTOMER_NAME:customerName,
          CUSTOMER_STORES:await stores(env.DB),CUSTOMER_META_CONNECTED:state.connected===true,
          META_CONNECTOR:{fetch:query=>panelMeta(query,env)}
        });
      }
      if (url.pathname === '/meta' && request.method === 'GET' ||
          /^\/meta\/(?:start|callback|disconnect|connect-token|select-account|select-pixel|test-pixel|pause-pixel|campaign-update)$/.test(url.pathname) && request.method === 'POST') {
        const payload = request.method === 'POST' ? await readJson(request, 4096).catch(() => null) : {};
        if (!payload) return message(400, 'Solicitação inválida.');
        return await metaOperation(url, env, request.method, request.headers.get('X-Verdefy-Session'), payload);
      }
      if (url.pathname === '/stores' && request.method === 'GET') return json({
        stores: (await stores(env.DB)).map(store => ({ ...store, asaasConfigured: asaasConfigured(env, store.id) })),
        receiver: env.PUBLIC_RECEIVER,
      });
      if (url.pathname === '/sales' && request.method === 'GET') return await dashboard(env.DB, url.searchParams.get('store'));
      if (url.pathname === '/stores' && request.method === 'POST') {
        const input = await readJson(request, 4096).catch(() => null);
        if (!input) return message(400, 'Solicitação inválida.');
        if (input.action === 'create') return await createStore(env.DB, input);
        if (!['rotate', 'revoke'].includes(input.action) || !pattern.test(input.store || ''))
          return message(400, 'Ação inválida.');
        const store = await env.DB.prepare('SELECT source,name FROM customer_stores WHERE id=?').bind(input.store).first();
        return store ? await credentials(env.DB, store, input.action) : message(404, 'Loja não encontrada.');
      }
      return message(404, 'Página não encontrada.');
    } catch {
      return message(503, 'Integração temporariamente indisponível.');
    }
  },
};
