import { storeOrder } from '../sales/order-storage.js';
import { queuePush, drainPush } from '../sales/push.js';

export async function readJson(request, limit) {
  const reader = request.body?.getReader();
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' || !reader) return null;
  const decoder = new TextDecoder();
  let size = 0, body = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode());
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

export function recordReceipt(db, id, state) {
  return db.prepare(`INSERT INTO customer_receipts VALUES (?,?,?)
    ON CONFLICT(store_id) DO UPDATE SET received_at=excluded.received_at,status=excluded.status
    WHERE excluded.received_at >= customer_receipts.received_at`).bind(id, Date.now(), state).run();
}

export async function persistReceipt(env, ctx, store, order, browser) {
  const result = await storeOrder(env.DB, order, browser);
  await recordReceipt(env.DB, store, result.state);
  if (result.state === order.status && await queuePush(env.DB, order).catch(() => false) && ctx?.waitUntil)
    ctx.waitUntil(drainPush(env, fetch, order.source + ':' + order.orderId + ':' + order.status).catch(() => {}));
  return result;
}
