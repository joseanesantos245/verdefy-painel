import { initPush, validSubscription } from '../sales/push-storage.js';

const idFormat = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const respond = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function manageCustomerPush(env, data) {
  let publicKey = null;
  if (/^[A-Za-z0-9_-]{87}=?$/.test(env.VAPID_PUBLIC_KEY || '')) {
    const keys = JSON.parse(env.WEB_PUSH_VAPID || '{}');
    if (keys.publicKey === env.VAPID_PUBLIC_KEY && keys.privateKey) publicKey = env.VAPID_PUBLIC_KEY;
  }
  if (data === undefined) return respond({ publicKey });
  if (!idFormat.test(data.id || '')) return respond({ message: 'Dispositivo inválido.' }, 400);
  const db = env.DB;
  await initPush(db);
  if (data.action === 'remove') {
    await db.prepare('DELETE FROM push_devices WHERE id=?').bind(data.id).run();
    return respond({ ok: true });
  }
  if (!publicKey) return respond({ message: 'Notificações em configuração.' }, 503);
  if (data.action !== 'subscribe' || !validSubscription(data.subscription))
    return respond({ message: 'Assinatura de notificações inválida.' }, 400);
  const { endpoint, keys } = data.subscription;
  const body = JSON.stringify({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
  const available = (await db.prepare(`SELECT count(*) AS total FROM push_devices
    WHERE id<>? AND json_extract(body,'$.endpoint')<>?`).bind(data.id, endpoint).first()).total;
  if (available >= 20) return respond({ message: 'Limite de dispositivos atingido.' }, 409);
  await db.batch([
    db.prepare("DELETE FROM push_devices WHERE id<>? AND json_extract(body,'$.endpoint')=?").bind(data.id, endpoint),
    db.prepare('INSERT INTO push_devices VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body')
      .bind(data.id, body, Date.now()),
  ]);
  return respond({ ok: true });
}
