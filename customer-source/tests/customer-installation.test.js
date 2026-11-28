import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { timingSafeEqual } from 'node:crypto';
import { customerAuth } from '../services/customer-auth/worker.js';
import runtime from '../services/customer-installation/worker.js';
import { drainPush } from '../services/sales/push.js';
import { customerCapi, metaOperation } from '../services/customer-installation/meta.js';
import { drainCapi } from '../services/sales/capi.js';
import { drainAsaas } from '../services/customer-installation/asaas.js';

function database() {
  const sql = new DatabaseSync(':memory:');
  return {
    prepare(query) {
      const statement = sql.prepare(query);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        run() { return { meta: { changes: statement.run(...args).changes } }; },
        first() { return statement.get(...args) ?? null; },
        all() { return { results: statement.all(...args) }; },
      };
    },
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const result = statements.map(statement => statement.run());
        sql.exec('COMMIT');
        return result;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

test('two customer installations isolate stores, trackers, credentials, receipts and Pix lifecycle', async () => {
  const origin = 'https://customer.example.invalid';
  const owners = [crypto.randomUUID(), crypto.randomUUID()];
  const handles = owners.map(() => crypto.randomUUID().replaceAll('-', ''));
  const accounts = owners.map((id, index) => ({
    id, token: 'isolated.test.access.token.' + index, email_confirmed_at: '2026-11-19', user_metadata: {},
  }));
  const env = {
    CUSTOMER_ORIGIN: origin, AUTH_URL: 'https://auth.example.invalid', AUTH_PUBLISHABLE_KEY: 'isolated',
    CUSTOMER_INSTALLATIONS: Object.fromEntries(owners.map((owner, index) => [owner, handles[index]])),
  };
  const pendingTasks = [];
  const installations = owners.map((owner, index) => {
    const config = { CUSTOMER_OWNER: owner, PORTAL_ORIGIN: origin, DB: database(), PUBLIC_RECEIVER: origin + '/r/' + handles[index] };
    env['INSTALLATION_' + handles[index]] = { fetch: request => runtime.fetch(request, config, {
      waitUntil: task => pendingTasks.push(task),
    }) };
    return config;
  });
  const auth = async (url, options) => {
    const input = options.body && JSON.parse(options.body);
    const account = url.endsWith('/signup') ? accounts[Number(input.email[0])] :
      accounts.find(row => options.headers.Authorization === 'Bearer ' + row.token);
    if (!account) return Response.json({}, { status: 401 });
    if (url.endsWith('/signup')) {
      account.user_metadata = input.data;
      return Response.json({ user: account, access_token: account.token });
    }
    if (options.method === 'PUT') account.user_metadata = input.data;
    return Response.json(account);
  };
  const call = (path, { method = 'GET', headers = {}, body } = {}) =>
    customerAuth(new Request(origin + path, { method, headers, body }), env, auth);
  const signup = await Promise.all(accounts.map((_, index) => call('/cadastro', {
    method: 'POST', headers: { Origin: origin },
    body: new URLSearchParams({ name: 'Cliente ' + index, email: index + '@example.invalid', password: 'isolated-password' }),
  })));
  const cookie = signup.map(response => response.headers.get('Set-Cookie').split(';')[0]);
  const page = (index, path, fields = null) => call(path, fields ?
    { method: 'POST', headers: { Cookie: cookie[index], Origin: origin }, body: new URLSearchParams(fields) } :
    { headers: { Cookie: cookie[index] } });
  const receivers = handles.map(handle => '/r/' + handle);
  assert.equal((await call('/conta/lojas', { headers: { 'X-Verdefy-Customer': owners[0] } })).headers.get('Location'), '/login');
  assert.equal((await call('/conta/perfil')).headers.get('Location'), '/login');
  for (const index of [0, 1]) {
    const empty = await (await page(index, '/conta')).text();
    assert.match(empty, /Conectar loja/);
    assert.match(empty, /Conectar Meta/);
    assert.match(empty, new RegExp('Olá, Cliente ' + index));
    const profile = await (await page(index, '/conta/perfil')).text();
    assert.ok(profile.includes(owners[index]));
    assert.ok(!profile.includes(owners[1 - index]));
    assert.equal((await page(index, '/conta/lojas', { action: 'create', name: 'Loja ' + index, domain: index + '.example.invalid' })).status, 303);
  }
  const markup = await Promise.all(owners.map(async (_, index) => (await page(index, '/conta/lojas')).text()));
  const [first, second] = markup.map(html => html.match(/tracker.js\?pixel=([a-f0-9-]{36})/)[1]);
  assert.doesNotMatch(markup[1], /Loja 0/);
  assert.equal((await page(1, '/conta?store=' + first)).status, 404);
  assert.equal((await page(1, '/conta/lojas', { action: 'rotate', store: first })).status, 404);
  assert.equal((await call(receivers[0] + '/stores', { headers: { 'X-Verdefy-Customer': owners[0] } })).status, 404);
  assert.equal((await runtime.fetch(new Request('https://installation.internal/stores', {
    headers: { 'X-Verdefy-Customer': owners[1] },
  }), installations[0])).status, 401);
  const issue = async () => (await (await page(0, '/conta/lojas', { action: 'rotate', store: first })).text()).match(/vfy_[a-f0-9]{64}/)[0];
  const old = await issue(), token = await issue();
  assert.notEqual(token, old);
  assert.doesNotMatch(await (await page(0, '/conta/lojas')).text(), /vfy_[a-f0-9]{64}/);
  const now = Date.now(), at = new Date(now).toISOString();
  const send = (index, key, payload) => call(receivers[index] + '/v1/sales', {
    method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const order = { source: first, orderId: 'isolated-order', status: 'pending', currency: 'BRL',
    confirmedByProvider: true, amount: 5900, createdAt: at, tracking: { utm_id: '123456789', verdefy_pixel: first } };
  assert.equal((await send(0, old, order)).status, 401);
  assert.equal((await send(1, token, { ...order, source: second })).status, 401);
  assert.equal((await send(0, token, { ...order, source: second })).status, 400);
  assert.equal((await send(0, token, { ...order, tracking: { verdefy_pixel: second } })).status, 400);
  assert.match(await (await page(0, '/conta/lojas')).text(), /Evento rejeitado/);
  const script = await (await call(receivers[0] + '/tracker.js?pixel=' + first)).text();
  assert.ok(script.includes(origin + receivers[0]));
  assert.doesNotMatch(script, /vfy_[a-f0-9]{64}/);
  const event = { pixel: first, eventId: crypto.randomUUID(), type: 'PageView', path: '/' };
  const signal = shop => call(receivers[0] + '/v1/events', {
    method: 'POST', headers: { Origin: shop, 'Content-Type': 'application/json' }, body: JSON.stringify(event),
  });
  assert.equal((await signal('https://1.example.invalid')).status, 403);
  assert.equal((await signal('https://0.example.invalid')).status, 200);
  assert.match(await (await page(0, '/conta/lojas')).text(), /Último sinal do rastreador: [0-9]/);
  const vapidKeys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', vapidKeys.publicKey)).toString('base64url');
  const jwk = await crypto.subtle.exportKey('jwk', vapidKeys.privateKey);
  const pushConfig = { ...installations[0], VAPID_PUBLIC_KEY: publicKey,
    WEB_PUSH_VAPID: JSON.stringify({ subject: 'mailto:isolated@example.invalid', publicKey, privateKey: jwk.d }) };
  Object.assign(installations[0], { VAPID_PUBLIC_KEY: pushConfig.VAPID_PUBLIC_KEY, WEB_PUSH_VAPID: pushConfig.WEB_PUSH_VAPID });
  env['INSTALLATION_' + handles[0]] = { fetch: req => runtime.fetch(req, installations[0]) };
  assert.equal((await call('/api/customer-notifications')).status, 401);
  assert.equal((await (await page(0, '/api/customer-notifications')).json()).publicKey, publicKey);
  assert.equal((await (await page(1, '/api/customer-notifications')).json()).publicKey, null);
  assert.match(await (await page(0, '/conta/notificacoes')).text(), /Ativar neste dispositivo/);
  const receiverKey = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = Buffer.from(await crypto.subtle.exportKey('raw', receiverKey.publicKey)).toString('base64url');
  const payload = { action: 'subscribe', id: crypto.randomUUID(), subscription: {
    endpoint: 'https://fcm.googleapis.com/fcm/send/isolated',
    keys: { p256dh, auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url') },
  } };
  const register = data => call('/api/customer-notifications', { method: 'POST', headers: {
    Cookie: cookie[0], Origin: origin, 'Content-Type': 'application/json',
  }, body: JSON.stringify(data) });
  assert.equal((await register({ ...payload, subscription: { ...payload.subscription, endpoint: 'https://foreign.invalid/events' } })).status, 400);
  assert.equal((await register(payload)).status, 200);
  await installations[0].DB.prepare('UPDATE push_devices SET created_at=? WHERE id=?').bind(now - 1000, payload.id).run();
  assert.equal((await (await send(0, token, order)).json()).state, 'pending');
  assert.equal((await send(0, token, { ...order, status: 'paid', paidAt: at, confirmedByProvider: false })).status, 400);
  const paid = { ...order, status: 'paid', paidAt: at, tracking: {}, netAmount: 5500 };
  assert.equal((await (await send(0, token, paid)).json()).state, 'paid');
  assert.equal((await (await send(0, token, paid)).json()).duplicate, true);
  assert.equal((await (await send(0, token, { ...order, status: 'expired' })).json()).state, 'paid');
  const summary = await (await page(0, '/conta')).text();
  assert.match(summary, /Vendas aprovadas<\/h2><strong>1/);
  assert.match(summary, /55,00/);
  assert.match(summary, /Faturamento líquido/);
  assert.match(await (await page(0, '/conta/pedidos')).text(), /123456789/);
  assert.doesNotMatch(await (await page(1, '/conta/pedidos')).text(), /isolated-order|123456789/);
  await Promise.all(pendingTasks);
  const push = (await installations[0].DB.prepare('SELECT body FROM push_outbox ORDER BY event_id').all()).results;
  assert.equal(push.length, 2);
  assert.deepEqual(push.map(row => JSON.parse(row.body).title), ['Venda Aprovada - Verdefy', 'Pix Gerado - Verdefy']);
  let sent = 0;
  await drainPush(pushConfig, (endpoint, options) => {
    assert.equal(endpoint, payload.subscription.endpoint);
    assert.equal(options.headers['content-encoding'], 'aes128gcm');
    sent++;
    return new Response(null, { status: 201 });
  });
  assert.equal(sent, 2);
  assert.equal((await register({ action: 'remove', id: payload.id })).status, 200);
  assert.equal((await installations[0].DB.prepare('SELECT count(*) AS total FROM push_devices').first()).total, 0);
  assert.equal((await (await send(0, token, { ...paid, status: 'refunded', refundedAt: at })).json()).state, 'refunded');
  assert.match(await (await page(0, '/conta')).text(), /Vendas aprovadas<\/h2><strong>0/);
  await installations[0].DB.prepare('INSERT INTO gateway_fees VALUES (?,?,?,?)').bind('isolated', 10, 50, at).run();
  const estimated = { ...paid, orderId: 'estimated-only', gateway: 'isolated', amount: 1000, netAmount: null };
  assert.equal((await send(0, token, estimated)).status, 200);
  assert.match(await (await page(0, '/conta')).text(), /Líquido estimado.*8,50/);
  assert.equal((await page(0, '/conta/lojas', { action: 'revoke', store: first })).status, 303);
  assert.equal((await send(0, token, paid)).status, 401);
});

test('customer Meta consumes session-bound state, enforces asset ownership, audits edits and sends only an eligible Purchase', async () => {
  const env = {
    DB: database(), PORTAL_ORIGIN: 'https://customer.example.invalid', CUSTOMER_OWNER: crypto.randomUUID(),
    META_APP_ID: '123456789', META_LOGIN_CONFIG_ID: '234567890', META_APP_SECRET: 'mock-app-secret',
    META_TOKEN_ENCRYPTION_KEY: 'ab'.repeat(32), META_CAMPAIGN_WRITES: 'true',
  };
  const store = crypto.randomUUID();
  env.PUBLIC_RECEIVER = env.PORTAL_ORIGIN + '/r/' + store.replaceAll('-', '');
  const publisher = 'mock-meta-user-token';
  const paid = [];
  let exchanges = 0, writes = 0, campaignStatus = 'ACTIVE', revoked = false;
  const graph = async (url, options) => {
    assert.equal(url.origin, 'https://graph.facebook.com');
    const path = url.pathname.replace(/^\/v\d+\.0\//, '');
    if (path === 'oauth/access_token') {
      exchanges++;
      assert.equal(url.searchParams.get('code'), 'isolated-auth-code');
      assert.equal(url.searchParams.get('redirect_uri'), env.PORTAL_ORIGIN + '/conta/meta/callback');
      return Response.json({ access_token: publisher, expires_in: 864000 });
    }
    assert.equal(options.headers.Authorization, 'Bearer ' + publisher);
    assert.equal(url.searchParams.has('access_token'), false);
    if (revoked) return Response.json({ error: { code: 190 } }, { status: 400 });
    if (path === 'me/adaccounts') return Response.json({ data: [{ id: 'act_100001', name: 'Conta isolada', currency: 'BRL' }] });
    if (path === 'me/permissions') return Response.json({ data: [{ permission: 'ads_management', status: 'granted' }] });
    if (path === 'act_100001') return Response.json({ id: 'act_100001', currency: 'BRL' });
    if (path === 'act_100001/adspixels') return Response.json({ data: [{ id: '200002', name: 'Pixel isolado' }] });
    if (path === 'act_100001/campaigns') return Response.json({ data: [{ id: '300003', account_id: '100001', name: 'Campanha isolada', status: campaignStatus }] });
    if (path === 'act_100001/insights') return Response.json({ data: [{ campaign_id: '300003', account_id: '100001', spend: '19.50', impressions: '123' }] });
    if (path === '300003') {
      if (options.method === 'POST') {
        writes++;
        campaignStatus = options.body.get('status');
        return Response.json({ success: true });
      }
      return Response.json({ id: '300003', account_id: '100001', status: campaignStatus });
    }
    if (path === '200002/events') {
      assert.equal(options.method, 'POST');
      paid.push(JSON.parse(options.body).data[0]);
      return Response.json({ events_received: 1 });
    }
    assert.fail('unexpected Meta path: ' + path);
  };
  const session = '02'.repeat(32);
  const otherSession = '03'.repeat(32);
  const op = (path, data, actor = session) => metaOperation(new URL('https://installation.internal' + path),
    env, data ? 'POST' : 'GET', actor, data || {}, graph);
  const internal = (path, payload) => runtime.fetch(new Request('https://installation.internal' + path, {
    method: 'POST', headers: { 'X-Verdefy-Customer': env.CUSTOMER_OWNER, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }), env);
  const fresh = await (await op('/meta')).json();
  assert.equal(fresh.connected, false);
  const start = await (await op('/meta/start', {})).json();
  const state = new URL(start.redirect).searchParams.get('state');
  assert.equal(new URL(start.redirect).hostname, 'www.facebook.com');
  const callback = { state, code: 'isolated-auth-code' };
  assert.equal((await op('/meta/callback', callback, otherSession)).status, 400);
  assert.equal(exchanges, 0);
  assert.equal((await op('/meta/callback', callback)).status, 200);
  assert.equal((await op('/meta/callback', callback)).status, 400);
  assert.equal(exchanges, 1);
  assert.notEqual((await env.DB.prepare('SELECT token_cipher FROM customer_meta_connection').first()).token_cipher, publisher);
  assert.equal((await op('/meta?account=999999')).status, 403);
  assert.equal((await op('/meta/select-account', { account: '999999' })).status, 403);
  assert.equal((await op('/meta/select-account', { account: '100001' })).status, 200);
  const report = await (await op('/meta')).json();
  assert.equal(report.campaigns[0].metrics.spend, 19.50);
  assert.equal(report.canManage, true);
  const mutation = { account: '100001', campaign: '300003', status: 'PAUSED', expected: 'ACTIVE', operationId: crypto.randomUUID() };
  env.META_CAMPAIGN_WRITES = 'false';
  assert.equal((await op('/meta/campaign-update', mutation)).status, 403);
  env.META_CAMPAIGN_WRITES = 'true';
  assert.equal((await op('/meta/campaign-update', { ...mutation, account: '999999' })).status, 403);
  assert.equal((await op('/meta/campaign-update', mutation)).status, 200);
  assert.equal(writes, 1);
  const audit = await env.DB.prepare('SELECT actor,account_id,campaign_id,before_value,after_value,state FROM central_campaign_audit').first();
  assert.deepEqual({ ...audit }, { actor: env.CUSTOMER_OWNER, account_id: '100001', campaign_id: '300003',
    before_value: 'ACTIVE', after_value: 'PAUSED', state: 'confirmed' });
  const created = await internal('/stores', { action: 'create', name: 'Loja isolada', domain: 'shop.example.invalid' });
  const { id: storeId } = await created.json();
  const target = { account: '100001', store: storeId, pixel: '200002', activate: true };
  assert.equal((await op('/meta/select-pixel', { ...target, store })).status, 404);
  assert.equal((await op('/meta/select-pixel', { ...target, pixel: '999999' })).status, 403);
  assert.equal((await op('/meta/test-pixel', target)).status, 200);
  assert.equal(paid.length, 0);
  assert.equal((await op('/meta/select-pixel', target)).status, 200);
  const token = (await (await internal('/stores', { action: 'rotate', store: storeId })).json()).token;
  const send = (orderId, consent) => runtime.fetch(new Request(env.PORTAL_ORIGIN + '/v1/sales', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: storeId, orderId, eventId: 'pix_' + orderId, status: 'paid', currency: 'BRL',
      amount: 1990, paidAt: new Date().toISOString(), confirmedByProvider: true, tracking: { verdefy_pixel: storeId, metaConsent: consent } }),
  }), env);
  assert.equal((await send('without-consent', false)).status, 200);
  assert.equal((await send('without-consent', true)).status, 200);
  assert.equal((await (await send('confirmed', true)).json()).capi, 'queued');
  assert.equal((await (await send('confirmed', true)).json()).capi, 'duplicate');
  const result = await drainCapi({ ...env, META_CAPI: customerCapi(env, graph) });
  assert.equal(result.accepted, 1);
  assert.equal(paid[0].event_id, 'pix_confirmed');
  assert.equal(paid[0].custom_data.value, 19.9);
  revoked = true;
  assert.equal((await op('/meta')).status, 409);
  assert.equal((await op('/meta/disconnect', {})).status, 200);
  assert.equal((await customerCapi(env, graph).status()).connected, false);
  assert.equal((await env.DB.prepare('SELECT enabled FROM capi_destinations').first()).enabled, 0);
});

test('Asaas webhook verifies the store token and canonical Pix before recording payments', async () => {
  crypto.subtle.timingSafeEqual = timingSafeEqual;
  const origin = 'https://customer.example.invalid', owner = crypto.randomUUID();
  const env = { DB: database(), PORTAL_ORIGIN: origin, CUSTOMER_OWNER: owner, ASAAS_ENV: 'sandbox' };
  const internal = (path, input) => runtime.fetch(new Request('https://installation.internal' + path, {
    method: input ? 'POST' : 'GET', headers: { 'X-Verdefy-Customer': owner, 'Content-Type': 'application/json' },
    body: input ? JSON.stringify(input) : undefined,
  }), env);
  const { id: store } = await (await internal('/stores', { action: 'create', name: 'Asaas teste', domain: 'asaas.example.invalid' })).json();
  const suffix = store.replaceAll('-', '').toUpperCase();
  const key = 'isolated-provider-key', token = 'isolated-webhook-authentication-token';
  env['ASAAS_API_KEY_' + suffix] = key;
  env['ASAAS_WEBHOOK_TOKEN_' + suffix] = token;
  const local = new Date(Date.now() - 10800000).toISOString(), date = local.slice(0, 10);
  const paymentId = 'pay_native_isolated';
  let status = 'PENDING', calls = 0;
  const gateway = (url, options) => {
    assert.equal(url, 'https://api-sandbox.asaas.com/v3/payments/' + paymentId);
    assert.equal(options.headers.access_token, key);
    assert.equal(options.redirect, 'manual');
    calls++;
    return Response.json({ id: paymentId, billingType: 'PIX', status, dateCreated: date, paymentDate: date,
      value: 99.95, netValue: 89.42, customer: 'private fixture' });
  };
  const webhook = (id, event, auth = token, target = store) => runtime.fetch(new Request(origin + '/v1/asaas/' + target, {
    method: 'POST', headers: { 'asaas-access-token': auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, event, dateCreated: local.slice(0,19).replace('T',' '),
      payment: { id: paymentId, status: 'RECEIVED', value: 900000, buyer: 'never persisted' } }),
  }), env);
  assert.equal((await webhook('evt_created_01', 'PAYMENT_CREATED', 'x'.repeat(36))).status, 401);
  assert.equal((await webhook('evt_created_01', 'PAYMENT_CREATED', token, crypto.randomUUID())).status, 401);
  assert.equal((await webhook('evt_created_01', 'PAYMENT_CREATED')).status, 200);
  await drainAsaas(env, null, undefined, gateway);
  assert.equal((await env.DB.prepare('SELECT status FROM verdefy_pix_orders').first()).status, 'pending');
  assert.equal((await webhook('evt_received_02&33', 'PAYMENT_RECEIVED')).status, 200);
  await drainAsaas(env, null, undefined, gateway);
  assert.equal((await env.DB.prepare('SELECT status FROM customer_receipts').first()).status, 'gateway_pending');
  assert.equal((await env.DB.prepare('SELECT count(*) AS total FROM verdefy_sales').first()).total, 0);
  status = 'RECEIVED';
  await env.DB.prepare('UPDATE customer_asaas_events SET next_at=0 WHERE state=\'pending\'').run();
  await drainAsaas(env, null, undefined, gateway);
  assert.equal((await webhook('evt_received_02&33', 'PAYMENT_RECEIVED')).status, 200);
  await drainAsaas(env, null, undefined, gateway);
  const report = await (await internal('/sales?store=' + store)).json();
  assert.equal(report.paid, 1);
  assert.equal(report.gross, 9995);
  assert.equal(report.net, 8942);
  assert.equal(report.orders[0].campaignId, null);
  const before = await env.DB.prepare('SELECT body FROM verdefy_sales').first();
  assert.doesNotMatch(before.body, /private fixture|never persisted/);
  status = 'REFUNDED';
  assert.equal((await webhook('evt_refunded_03', 'PAYMENT_REFUNDED')).status, 200);
  await drainAsaas(env, null, undefined, gateway);
  assert.equal((await (await internal('/sales?store=' + store)).json()).paid, 0);
  assert.equal(calls, 4);
});

test('customer Meta connects directly via access token without Meta app and loads ad accounts', async () => {
  const env = {
    DB: database(), PORTAL_ORIGIN: 'https://customer.example.invalid', CUSTOMER_OWNER: crypto.randomUUID(),
    META_TOKEN_ENCRYPTION_KEY: 'cd'.repeat(32), META_CAMPAIGN_WRITES: 'true',
  };
  const token = 'mock-direct-user-token-12345';
  const graph = async (url, options) => {
    assert.equal(url.origin, 'https://graph.facebook.com');
    const path = url.pathname.replace(/^\/v\d+\.0\//, '');
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    if (path === 'me/adaccounts') return Response.json({ data: [{ id: 'act_777888', name: 'Conta Token Direto', currency: 'BRL' }] });
    if (path === 'act_777888') return Response.json({ id: 'act_777888', currency: 'BRL' });
    if (path === 'act_777888/adspixels') return Response.json({ data: [{ id: '888999', name: 'Pixel Token' }] });
    if (path === 'act_777888/campaigns') return Response.json({ data: [{ id: '999000', account_id: '777888', name: 'Campanha Token', status: 'ACTIVE' }] });
    if (path === 'act_777888/insights') return Response.json({ data: [{ campaign_id: '999000', account_id: '777888', spend: '45.00', impressions: '500' }] });
    assert.fail('unexpected Meta path: ' + path);
  };
  const session = '04'.repeat(32);
  const op = (path, data) => metaOperation(new URL('https://installation.internal' + path), env, data ? 'POST' : 'GET', session, data || {}, graph);

  const initial = await (await op('/meta')).json();
  assert.equal(initial.configured, true);
  assert.equal(initial.connected, false);

  const bad = await op('/meta/connect-token', { token: 'short' });
  assert.equal(bad.status, 400);

  const res = await op('/meta/connect-token', { token });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.account, '777888');

  const overview = await (await op('/meta?account=777888')).json();
  assert.equal(overview.connected, true);
  assert.equal(overview.accounts[0].name, 'Conta Token Direto');
  assert.equal(overview.campaigns[0].name, 'Campanha Token');
  assert.equal(overview.campaigns[0].metrics.spend, 45.00);

  const disc = await op('/meta/disconnect', {});
  assert.equal(disc.status, 200);
  const after = await (await op('/meta')).json();
  assert.equal(after.connected, false);
});
