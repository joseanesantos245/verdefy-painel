import { tokenHash } from '../sales/schema.js';
import { validateSale } from '../sales/order-storage.js';
import { readJson, recordReceipt, persistReceipt } from './receipt.js';

const storeId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const paymentId = /^pay_[A-Za-z0-9_-]{6,90}$/;
const eventId = /^evt_[A-Za-z0-9_&-]{6,180}$/;
const events = new Map([
  ['PAYMENT_CREATED', 'pending'], ['PAYMENT_OVERDUE', 'expired'], ['PAYMENT_CONFIRMED', 'paid'],
  ['PAYMENT_RECEIVED', 'paid'], ['PAYMENT_REFUNDED', 'refunded'],
]);
const canonical = new Map([['PENDING','pending'],['OVERDUE','expired'],['CONFIRMED','paid'],['RECEIVED','paid'],['REFUNDED','refunded']]);
const rank = { pending: 1, expired: 2, paid: 3, refunded: 4 };
const respond = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const toMs = value => {
  if (typeof value !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return Date.parse(value + 'T00:00:00-03:00');
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(value)) return Date.parse(value.replace(' ', 'T') + '-03:00');
  return null;
};
const day = ms => new Date(ms - 10800000).toISOString().slice(0, 10);
const iso = ms => Number.isFinite(ms) ? new Date(ms).toISOString() : undefined;
const cents = value => typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 100) : undefined;

function credentials(env, store) {
  if (!storeId.test(store || '') || !['sandbox','production'].includes(env.ASAAS_ENV)) return null;
  const suffix = store.replaceAll('-', '').toUpperCase();
  const key = env['ASAAS_API_KEY_' + suffix], token = env['ASAAS_WEBHOOK_TOKEN_' + suffix];
  return typeof key === 'string' && /^[\S]{32,255}$/.test(token || '') && token !== key ? { key, token } : null;
}

export const asaasConfigured = (env, store) => Boolean(credentials(env, store));

function init(db) {
  return db.prepare(`CREATE TABLE IF NOT EXISTS customer_asaas_events (
    store_id TEXT NOT NULL,event_id TEXT NOT NULL,payment_id TEXT NOT NULL,intended TEXT NOT NULL,
    occurred_at INTEGER,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL,
    state TEXT NOT NULL DEFAULT 'pending',lease_until INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(store_id,event_id)
  )`).run();
}

export async function receiveAsaas(request, env, ctx, store) {
  const settings = credentials(env, store), token = request.headers.get('asaas-access-token') || '';
  if (!settings || !/^[\S]{32,255}$/.test(token)) return respond({ message: 'Webhook não autorizado.' }, 401);
  const [received, expected] = await Promise.all([tokenHash(token), tokenHash(settings.token)]);
  const encoder = new TextEncoder();
  if (!crypto.subtle.timingSafeEqual(encoder.encode(received), encoder.encode(expected)))
    return respond({ message: 'Webhook não autorizado.' }, 401);
  if (!(await env.DB.prepare('SELECT id FROM customer_stores WHERE id=?').bind(store).first()))
    return respond({ message: 'Webhook não autorizado.' }, 401);
  const data = await readJson(request, 65536).catch(() => null);
  if (!eventId.test(data?.id || '') || !paymentId.test(data?.payment?.id || ''))
    return respond({ message: 'Evento inválido.' }, 400);
  const intended = events.get(data.event);
  if (!intended) return respond({ ok: true, ignored: true });
  const occurred = toMs(data.dateCreated);
  await init(env.DB);
  const saved = await env.DB.prepare(`INSERT INTO customer_asaas_events (store_id,event_id,payment_id,intended,occurred_at,next_at)
    VALUES (?,?,?,?,?,?) ON CONFLICT(store_id,event_id) DO NOTHING`)
    .bind(store, data.id, data.payment.id, intended, Number.isFinite(occurred) ? occurred : null, Date.now()).run();
  if (saved.meta.changes && ctx?.waitUntil)
    ctx.waitUntil(drainAsaas(env, ctx, { store, event: data.id }).catch(() => {}));
  return respond({ ok: true });
}

async function lookup(env, row, key, transport) {
  const host = env.ASAAS_ENV === 'sandbox' ? 'api-sandbox.asaas.com' : 'api.asaas.com';
  const response = await transport('https://' + host + '/v3/payments/' + row.payment_id, {
    headers: { access_token: key, 'User-Agent': 'Verdefy/1.0', Accept: 'application/json' },
    redirect: 'manual', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error('Gateway unavailable');
  const payment = await response.json();
  if (payment.id !== row.payment_id) throw Error('Gateway ID mismatch');
  return payment;
}

function orderFrom(payment, row, source) {
  if (payment.billingType !== 'PIX') return null;
  const status = canonical.get(payment.status);
  if (!status) return null;
  if (rank[status] < rank[row.intended]) throw Error('Awaiting canonical state');
  const sameDay = date => Number.isFinite(date) && Number.isFinite(row.occurred_at) && day(date) === day(row.occurred_at);
  const created = toMs(payment.dateCreated);
  const paid = toMs(payment.paymentDate) ?? toMs(payment.confirmedDate);
  const createdAt = iso(row.intended === 'pending' && sameDay(created) ? row.occurred_at : created);
  const paidAt = iso(row.intended === 'paid' && sameDay(paid) ? row.occurred_at : paid);
  const refundedAt = row.intended === 'refunded' ? iso(row.occurred_at) : undefined;
  return { ...validateSale({ source, orderId: payment.id, gateway: 'asaas', status, confirmedByProvider: true,
    currency: 'BRL', amount: cents(payment.value), netAmount: cents(payment.netValue), createdAt, paidAt, refundedAt }, source),
    capiAllowed: false };
}

export async function drainAsaas(env, ctx, target, transport = fetch) {
  if (!['sandbox','production'].includes(env.ASAAS_ENV)) return;
  await init(env.DB);
  const db = env.DB, now = Date.now();
  const query = db.prepare(`SELECT * FROM customer_asaas_events WHERE state IN ('pending','processing') AND next_at<=?
    AND lease_until<=?${target ? ' AND store_id=? AND event_id=?' : ''} ORDER BY next_at LIMIT 8`);
  const { results } = await query.bind(now, now, ...(target ? [target.store, target.event] : [])).all();
  for (const row of results) {
    const lease = Date.now() + 45000;
    const args = [row.store_id, row.event_id];
    const claimed = await db.prepare(`UPDATE customer_asaas_events SET state='processing',lease_until=?,attempts=attempts+1
      WHERE store_id=? AND event_id=? AND state IN ('pending','processing') AND lease_until<=?`).bind(lease, ...args, Date.now()).run();
    if (!claimed.meta.changes) continue;
    let state = 'processed', next = Date.now();
    try {
      const settings = credentials(env, row.store_id);
      const store = await db.prepare('SELECT source FROM customer_stores WHERE id=?').bind(row.store_id).first();
      if (!settings || !store) throw Error('Connector unavailable');
      const payment = await lookup(env, row, settings.key, transport);
      const order = orderFrom(payment, row, store.source);
      if (order) await persistReceipt(env, ctx, row.store_id, order);
      else await recordReceipt(db, row.store_id, 'gateway_ignored');
    } catch {
      state = row.attempts < 5 ? 'pending' : 'failed';
      next += 60000 * 2 ** row.attempts;
      await recordReceipt(db, row.store_id, state === 'failed' ? 'gateway_failed' : 'gateway_pending');
    }
    await db.prepare('UPDATE customer_asaas_events SET state=?,next_at=?,lease_until=0 WHERE store_id=? AND event_id=? AND lease_until=?')
      .bind(state, next, ...args, lease).run();
  }
}
