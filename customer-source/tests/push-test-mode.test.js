import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { initPush } from '../services/sales/push-storage.js';
import { queuePush, queueTestPush, testNotice } from '../services/sales/push.js';
import { initSales } from '../services/sales/order-storage.js';
import { manageCustomerPush } from '../services/customer-installation/push.js';
import runtime from '../services/customer-installation/worker.js';
import { notificationAsset, notificationsPage } from '../services/customer-auth/notifications.js';

function database() {
  const sql = new DatabaseSync(':memory:');
  return {
    prepare(query) {
      const statement = sql.prepare(query);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async run() { return { meta: { changes: Number(statement.run(...args).changes) } }; },
        async first() { return statement.get(...args) ?? null; },
        async all() { return { results: statement.all(...args) }; },
      };
    },
    async batch(statements) { return statements.map(statement => statement.run()); },
  };
}

const b64 = value => Buffer.from(value).toString('base64url');

async function subscription() {
  const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return {
    endpoint: 'https://fcm.googleapis.com/fcm/send/isolated',
    keys: { p256dh: b64(await crypto.subtle.exportKey('raw', keys.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) },
  };
}

async function vapid() {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publicKey = b64(await crypto.subtle.exportKey('raw', keys.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', keys.privateKey);
  return { publicKey, secret: JSON.stringify({ subject: 'mailto:test@example.invalid', publicKey, privateKey: jwk.d }) };
}

test('notificação de teste só alcança aparelhos marcados e nunca é gravada como venda', async () => {
  const db = database();
  await initPush(db);
  await initSales(db);
  const now = Date.now();
  const body = JSON.stringify(await subscription());
  await db.prepare('INSERT INTO push_devices (id,body,created_at,test_device) VALUES (?,?,?,1)').bind('test-device', body, now - 1000).run();
  await db.prepare('INSERT INTO push_devices (id,body,created_at,test_device) VALUES (?,?,?,0)').bind('real-device', body, now - 1000).run();
  await queuePush(db, { source: 'isolated', orderId: '1', status: 'paid', amount: 5500, currency: 'BRL', paidAt: new Date(now).toISOString() });
  const { queued, eventId } = await queueTestPush(db, { kind: 'paid', amount: 12345 });
  assert.equal(queued, 1);
  assert.match(eventId, /^test:[a-f0-9-]{36}$/);
  const rows = (await db.prepare('SELECT event_id,device_id,body FROM push_outbox').all()).results;
  assert.equal(rows.length, 3, 'venda real alcança os dois aparelhos e o teste só o aparelho marcado');
  const only = rows.filter(row => row.event_id === eventId);
  assert.deepEqual(only.map(row => row.device_id), ['test-device']);
  const notice = JSON.parse(only[0].body);
  assert.equal(notice.title, '[TESTE] Venda aprovada');
  assert.equal(notice.body.replace(/\s/g, ' '), 'R$ 123,45 · simulação, sem venda real');
  assert.equal(notice.tag, eventId);
  assert.equal((await db.prepare('SELECT count(*) AS total FROM verdefy_sales').first()).total, 0);
  assert.equal((await db.prepare('SELECT count(*) AS total FROM verdefy_pix_orders').first()).total, 0);
  assert.equal(testNotice('pix', 5).body.replace(/\s/g, ' '), 'R$ 0,05 · simulação, sem venda real');
});

test('valor, tipo e aparelho são validados e o cliente não troca o rótulo do teste', async () => {
  const db = database();
  const keys = await vapid();
  const env = { DB: db, VAPID_PUBLIC_KEY: keys.publicKey, WEB_PUSH_VAPID: keys.secret };
  const id = crypto.randomUUID();
  let sent = 0;
  const send = async () => { sent++; return new Response(null, { status: 201 }); };
  const post = data => manageCustomerPush(env, { id, ...data }, send);
  assert.equal((await manageCustomerPush({ DB: db }, { id, action: 'test', kind: 'paid', amount: 100 })).status, 503);
  assert.equal((await post({ action: 'test', kind: 'refunded', amount: 1000 })).status, 400);
  assert.equal((await post({ action: 'test', kind: 'paid', amount: 0 })).status, 400);
  assert.equal((await post({ action: 'test', kind: 'paid', amount: 10.5 })).status, 400);
  assert.equal((await post({ action: 'test', kind: 'paid', amount: 10000001 })).status, 400);
  assert.equal((await post({ action: 'test', kind: 'paid', amount: 1000 })).status, 409);
  assert.equal((await post({ action: 'test-device', enabled: true })).status, 409);
  assert.equal(sent, 0);
  assert.equal((await post({ action: 'subscribe', subscription: await subscription() })).status, 200);
  assert.equal((await (await post({ action: 'test-device' })).json()).testDevice, false);
  assert.equal((await (await post({ action: 'test-device', enabled: true })).json()).testDevice, true);
  assert.equal((await (await post({ action: 'test-device' })).json()).testDevice, true);
  let delivered = null;
  const capture = async () => {
    delivered = JSON.parse((await db.prepare('SELECT body FROM push_outbox').first()).body);
    return new Response(null, { status: 201 });
  };
  const response = await manageCustomerPush(env,
    { id, action: 'test', kind: 'paid', amount: 2500, title: 'Venda Aprovada - Verdefy', body: 'Valor: R$ 9.999,00' }, capture);
  assert.deepEqual(await response.json(), { ok: true, simulated: true, queued: 1 });
  assert.equal(delivered.title, '[TESTE] Venda aprovada');
  assert.equal(delivered.body.replace(/\s/g, ' '), 'R$ 25,00 · simulação, sem venda real');
  assert.equal((await db.prepare('SELECT state FROM push_outbox').first()).state, 'accepted');
  assert.equal((await (await post({ action: 'test-device', enabled: false })).json()).testDevice, false);
  assert.equal((await post({ action: 'test', kind: 'paid', amount: 1000 })).status, 409);
});

test('modo de teste limita a rajada de notificações no aparelho', async () => {
  const db = database();
  const keys = await vapid();
  const env = { DB: db, VAPID_PUBLIC_KEY: keys.publicKey, WEB_PUSH_VAPID: keys.secret };
  const id = crypto.randomUUID();
  let sent = 0;
  const send = async () => { sent++; return new Response(null, { status: 201 }); };
  const post = data => manageCustomerPush(env, { id, ...data }, send);
  assert.equal((await post({ action: 'subscribe', subscription: await subscription() })).status, 200);
  assert.equal((await post({ action: 'test-device', enabled: true })).status, 200);
  for (let index = 0; index < 5; index++) assert.equal((await post({ action: 'test', kind: 'pix', amount: 100 })).status, 200);
  const blocked = await post({ action: 'test', kind: 'pix', amount: 100 });
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).message, /Aguarde um minuto/);
  assert.equal(sent, 5);
});

test('rota interna do teste exige o dono e responde como simulação', async () => {
  const db = database();
  const keys = await vapid();
  const owner = crypto.randomUUID();
  const env = {
    DB: db, CUSTOMER_OWNER: owner, VAPID_PUBLIC_KEY: keys.publicKey, WEB_PUSH_VAPID: keys.secret,
    PORTAL_ORIGIN: 'https://customer.example.invalid',
    PUBLIC_RECEIVER: 'https://customer.example.invalid/r/' + 'd'.repeat(32),
  };
  const id = crypto.randomUUID();
  const request = body => new Request('https://installation.internal/push', {
    method: 'POST',
    headers: { 'X-Verdefy-Customer': owner, 'Content-Type': 'application/json', Origin: 'https://installation.internal' },
    body: JSON.stringify({ id, ...body }),
  });
  const other = { ...env, CUSTOMER_OWNER: crypto.randomUUID() };
  assert.equal((await runtime.fetch(request({ action: 'test', kind: 'pix', amount: 100 }), other)).status, 401);
  const original = globalThis.fetch;
  let sent = 0;
  globalThis.fetch = async () => { sent++; return new Response(null, { status: 201 }); };
  try {
    assert.equal((await runtime.fetch(request({ action: 'subscribe', subscription: await subscription() }), env)).status, 200);
    assert.equal((await runtime.fetch(request({ action: 'test-device', enabled: true }), env)).status, 200);
    const response = await runtime.fetch(request({ action: 'test', kind: 'pix', amount: 4990 }), env);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, simulated: true, queued: 1 });
    assert.equal(sent, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test('página e service worker anunciam o teste marcado antes de qualquer envio', async () => {

  const owner = crypto.randomUUID();
  const handle = 'c'.repeat(32);
  const env = {
    CUSTOMER_ORIGIN: 'https://customer.example.invalid',
    CUSTOMER_INSTALLATIONS: { [owner]: handle },
    ['INSTALLATION_' + handle]: { fetch: async () => Response.json({ publicKey: 'isolated' }) },
  };
  let html = '', stylesheet = '';
  const response = await notificationsPage(env, { id: owner },
    (title, content, status, styles) => { html = content; stylesheet = styles; return new Response(content); });
  assert.equal(response.status, 200);
  assert.equal(stylesheet, '/assets/customer-notifications.css', 'o CSS vai no head, porque o CSP é style-src self');
  assert.match(html, /data-push-test/);
  assert.match(html, /\[TESTE\]/);
  assert.match(html, /Nenhuma venda é registrada/);
  assert.match(html, /data-test-amount/);
  assert.match(html, /class="vf-push"/);
  assert.match(html, /label class="vf-check"><input type="checkbox" data-test-device>/);
  assert.doesNotMatch(html, /<style>|style=/, 'CSP da página é style-src self: nenhum estilo inline');
  const asset = path => notificationAsset(path, new Request('https://customer.example.invalid' + path), env, {});
  const css = await (await asset('/assets/customer-notifications.css')).text();
  assert.match(css, /\.vf-push label\.vf-check input\{[^}]*width:18px/);
  const worker = await (await asset('/conta/notificacoes/' + handle + '/sw.js')).text();
  for (const title of ['Pix Gerado - Verdefy', 'Venda Aprovada - Verdefy', '[TESTE] Pix gerado', '[TESTE] Venda aprovada'])
    assert.ok(worker.includes("'" + title + "'"), 'service worker reconhece ' + title);
  const client = await (await asset('/assets/customer-notifications.js')).text();
  assert.match(client, /action: 'test'/);
  assert.match(client, /action: 'test-device'/);
  assert.match(client, /Notification\.permission === 'denied'/);
  assert.match(client, /cadeado ao lado do endereço/, 'permissão bloqueada explica onde liberar');
  assert.match(client, /syncStatus\(\)/, 'estado do dispositivo é conferido ao abrir a página');
});
