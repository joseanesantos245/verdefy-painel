import { initPush, validSubscription } from '../sales/push-storage.js';
import { drainPush, queueTestPush } from '../sales/push.js';

const idFormat = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const respond = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
// Modo de teste: limite curto e valor maximo evitam rajada acidental de notificacoes no aparelho.
const testLimit = 5;
const testWindow = 60000;
const testMaxAmount = 10000000;

// Envia a notificacao de teste marcada pelo servidor. Nunca registra venda, nunca aceita titulo do cliente.
async function testPush(env, db, publicKey, data, send) {
  if (!publicKey) return respond({ message: 'Notificações em configuração.' }, 503);
  if (!['pix', 'paid'].includes(data.kind) || !Number.isSafeInteger(data.amount) ||
      data.amount < 1 || data.amount > testMaxAmount)
    return respond({ message: 'Informe o valor do teste em reais, entre R$ 0,01 e R$ 100.000,00.' }, 400);
  const now = Date.now();
  const recent = (await db.prepare('SELECT count(*) AS total FROM push_test_log WHERE at>?')
    .bind(now - testWindow).first()).total;
  if (recent >= testLimit) return respond({ message: 'Aguarde um minuto para enviar outro teste.' }, 429);
  const { queued, eventId } = await queueTestPush(db, { kind: data.kind, amount: data.amount });
  if (!queued) return respond({ message: 'Marque este aparelho como dispositivo de teste primeiro.' }, 409);
  await db.batch([
    db.prepare('INSERT INTO push_test_log(at,kind) VALUES(?,?)').bind(now, data.kind),
    db.prepare('DELETE FROM push_test_log WHERE at<?').bind(now - 86400000),
  ]);
  await drainPush(env, send, eventId).catch(() => {});
  return respond({ ok: true, simulated: true, queued });
}

export async function manageCustomerPush(env, data, send = fetch) {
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
  if (data.action === 'test-device') {
    const device = await db.prepare('SELECT test_device FROM push_devices WHERE id=?').bind(data.id).first();
    if (!device) return respond({ message: 'Ative as notificações neste aparelho primeiro.' }, 409);
    if (typeof data.enabled !== 'boolean') return respond({ ok: true, testDevice: Boolean(device.test_device) });
    await db.prepare('UPDATE push_devices SET test_device=? WHERE id=?').bind(data.enabled ? 1 : 0, data.id).run();
    return respond({ ok: true, testDevice: data.enabled });
  }
  if (data.action === 'test') return await testPush(env, db, publicKey, data, send);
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
    db.prepare("INSERT INTO push_devices (id,body,created_at,test_device) VALUES (?,?,?,0) ON CONFLICT(id) DO UPDATE SET body=excluded.body")
      .bind(data.id, body, Date.now()),
  ]);
  return respond({ ok: true });
}

