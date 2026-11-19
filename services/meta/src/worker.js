import {centralMeta} from './central-meta.js';
/**
 * Painel de Vendas & Leads - Consulta de Benefício
 * Worker API com Cloudflare D1
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Event-Signature, X-Webhook-Secret, X-Cakto-Timestamp, X-Cakto-Signature, X-Requested-With',
  'Cache-Control': 'no-store'
};

const EVENT_TYPES = new Set(['visit', 'lead', 'checkout_started', 'payment_pending', 'payment_paid', 'payment_refused', 'payment_refunded', 'chargeback']);
const UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'];
const encoder = new TextEncoder();
let caktoTokenCache = null;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function sha256(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function validSignature(raw, supplied, secret) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(supplied || '')) return false;
  try {
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const expected = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(raw)));
    return expected.length === supplied.length && [...expected].reduce((n, c, i) => n | (c.charCodeAt(0) ^ supplied[i].toLowerCase().charCodeAt(0)), 0) === 0;
  } catch {
    return false;
  }
}

function safeEqual(a = '', b = '') {
  const left = encoder.encode(String(a));
  const right = encoder.encode(String(b));
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

async function validCaktoSignature(raw, timestamp, supplied, secret) {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${raw}`)));
  return String(supplied || '').split(',').some(signature => safeEqual(signature.trim(), `v1=${digest}`));
}

async function getCaktoAccessToken(env) {
  if (!env.CAKTO_CLIENT_ID || !env.CAKTO_CLIENT_SECRET) throw new Error('Cakto API não configurada.');
  if (caktoTokenCache && caktoTokenCache.expiresAt > Date.now() + 60000) return caktoTokenCache.value;
  const body = new URLSearchParams({ client_id: env.CAKTO_CLIENT_ID, client_secret: env.CAKTO_CLIENT_SECRET });
  const response = await fetch('https://api.cakto.com.br/public_api/token/', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error(`Autenticação Cakto falhou (HTTP ${response.status}).`);
  caktoTokenCache = { value: data.access_token, expiresAt: Date.now() + Number(data.expires_in || 36000) * 1000 };
  return caktoTokenCache.value;
}

async function listCaktoProducts(env) {
  const token = await getCaktoAccessToken(env);
  let next = 'https://api.cakto.com.br/public_api/products/';
  const products = [];
  while (next && products.length < 2000) {
    const pageUrl = new URL(next);
    if (pageUrl.hostname !== 'api.cakto.com.br' || !pageUrl.pathname.startsWith('/public_api/products/')) throw new Error('Paginação Cakto inválida.');
    const response = await fetch(pageUrl, { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`Consulta de produtos Cakto falhou (HTTP ${response.status}).`);
    const rows = Array.isArray(data) ? data : data.results || data.data || [];
    products.push(...rows.map(product => ({ product_id: String(product.id || ''), product_name: cleanString(product.name || product.title, 200) })).filter(product => product.product_id));
    next = Array.isArray(data) ? null : data.next || null;
  }
  return products;
}

function cleanString(val, max = 150) {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, max);
}

function normalizePhone(val) {
  if (!val) return '';
  return String(val).replace(/\D/g, '').slice(0, 20);
}

function normalizeCpf(val) {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '');
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  return String(val).trim().slice(0, 20);
}

function mapEventType(type, status) {
  const normType = String(type || '').toLowerCase();
  const normStatus = String(status || '').toUpperCase();

  if (['payment_paid', 'purchase_approved', 'subscription_renewed'].includes(normType) || ['PAID', 'APPROVED', 'CONFIRMED'].includes(normStatus)) return 'payment_paid';
  if (['payment_pending', 'pix_gerado', 'boleto_gerado', 'picpay_gerado'].includes(normType) || ['PENDING', 'WAITING_PAYMENT', 'PENDENTE', 'AGUARDANDO'].includes(normStatus)) return 'payment_pending';
  if (['payment_refunded', 'refund'].includes(normType) || ['REFUNDED', 'REEMBOLSADO'].includes(normStatus)) return 'payment_refunded';
  if (['chargeback', 'dispute_defense_requested'].includes(normType) || ['CHARGEBACK', 'CHARGEDBACK', 'MED'].includes(normStatus)) return 'chargeback';
  if (['payment_refused', 'purchase_refused', 'subscription_canceled'].includes(normType) || ['REFUSED', 'CANCELED', 'CANCELLED', 'EXPIRED', 'RECUSADO'].includes(normStatus)) return 'payment_refused';
  if (normType === 'checkout_started' || normType === 'checkout') return 'checkout_started';
  if (normType === 'lead' || normType === 'quiz_completed' || normType === 'checkout_abandonment') return 'lead';
  if (normType === 'visit') return 'visit';

  return 'lead';
}

function getStatusLabel(type, status) {
  if (status && typeof status === 'string' && status.trim()) {
    const s = status.trim().toUpperCase();
    if (s === 'PENDING' || s === 'WAITING_PAYMENT' || s === 'WAITING_PAYMENT' || s === 'PENDENTE' || s === 'AGUARDANDO') return 'AGUARDANDO';
    if (s === 'PAID' || s === 'APPROVED' || s === 'CONFIRMED' || s === 'PAGO') return 'PAGO';
    if (s === 'REFUSED' || s === 'CANCELED' || s === 'CANCELLED' || s === 'EXPIRED' || s === 'RECUSADO') return 'RECUSADO';
    if (s === 'CHARGEDBACK') return 'CHARGEBACK';
    return s;
  }
  switch (type) {
    case 'payment_paid': return 'PAGO';
    case 'payment_pending': return 'AGUARDANDO';
    case 'payment_refunded': return 'REEMBOLSADO';
    case 'chargeback': return 'CHARGEBACK';
    case 'payment_refused': return 'RECUSADO';
    case 'checkout_started': return 'CHECKOUT';
    case 'lead': return 'LEAD';
    case 'visit': return 'VISITA';
    default: return 'REGISTRADO';
  }
}

// POST /api/events
async function handleRecordEvent(request, env) {
  const raw = await request.text();
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: 'JSON inválido.' }, 400);
  }

  const configuredSecret = env.EVENT_SECRET;
  if (!configuredSecret) return json({ error: 'Webhook não configurado.' }, 503);
  const suppliedSignature = request.headers.get('X-Event-Signature');
  const suppliedSecret = request.headers.get('X-Webhook-Secret');
  const signatureOk = suppliedSignature ? await validSignature(raw, suppliedSignature, configuredSecret) : false;
  const caktoSignatureOk = await validCaktoSignature(raw, request.headers.get('X-Cakto-Timestamp'), request.headers.get('X-Cakto-Signature'), configuredSecret).catch(() => false);
  const bodySecretOk = typeof input.secret === 'string' && safeEqual(input.secret, configuredSecret);
  if (!signatureOk && !caktoSignatureOk && !bodySecretOk && !safeEqual(suppliedSecret, configuredSecret)) return json({ error: 'Webhook não autorizado.' }, 401);

  const rawType = input.type || input.eventType || input.event || (input.data && input.data.status) || input.status;
  const rawStatus = input.status || (input.data && input.data.status);
  const type = mapEventType(rawType, rawStatus);
  const status = getStatusLabel(type, rawStatus);

  const customer = input.customer || input.data?.customer || {};
  const customerName = cleanString(customer.name || customer.nome || input.customer_name || input.name || input.nome);
  const customerCpf = normalizeCpf(customer.document || customer.cpf || input.customer_cpf || input.cpf);
  const customerEmail = cleanString(customer.email || input.customer_email || input.email);
  const customerPhone = normalizePhone(customer.phone || customer.cellphone || input.customer_phone || input.phone || input.telefone);
  const product = input.product || input.data?.product || input.offer || {};
  const productId = cleanString(product.id || input.product_id || input.productId || input.data?.product_id, 120);
  const productName = cleanString(product.name || product.title || input.product_name || input.productName || input.data?.product_name || input.offer_name, 200);
  const paymentMethod = cleanString(input.payment_method || input.paymentMethod || input.data?.payment_method || input.data?.paymentMethod || input.method, 40).toLowerCase();

  let amountCents = 0;
  if (input.amountCents !== undefined) amountCents = Number(input.amountCents);
  else if (input.amount_cents !== undefined) amountCents = Number(input.amount_cents);
  else if (input.amount !== undefined) amountCents = Math.round(Number(input.amount) * 100);
  else if (input.value !== undefined) amountCents = Math.round(Number(input.value) * 100);
  else if (input.data?.amount !== undefined) amountCents = Math.round(Number(input.data.amount) * 100);
  else if (input.data?.amount_cents !== undefined) amountCents = Number(input.data.amount_cents);

  if (!Number.isSafeInteger(amountCents) || amountCents < 0) amountCents = 0;

  const transactionId = cleanString(input.transactionId || input.transaction_id || input.id || input.data?.id || '');
  const netAmountCents = Number.isSafeInteger(Number(input.net_amount_cents ?? input.netAmountCents)) ? Number(input.net_amount_cents ?? input.netAmountCents) : amountCents;

  // Extract UTMs
  const utmObj = (input.utm && typeof input.utm === 'object' && !Array.isArray(input.utm)) ? input.utm : {};
  const utmSource = cleanString(utmObj.source || input.utm_source || input.src || '');
  const utmMedium = cleanString(utmObj.medium || input.utm_medium || '');
  const utmCampaign = cleanString(utmObj.campaign || input.utm_campaign || '');
  const utmContent = cleanString(utmObj.content || input.utm_content || '');
  const utmTerm = cleanString(utmObj.term || input.utm_term || '');
  const src = cleanString(input.src || utmSource);

  const now = new Date();
  const eventDay = now.toISOString().slice(0, 10);
  const receivedAt = now.toISOString();

  // Deduplication hash
  let eventHash;
  if (transactionId) {
    eventHash = `tx_${transactionId}`;
  } else if (input.eventId) {
    eventHash = await sha256(String(input.eventId));
  } else {
    eventHash = `evt_${crypto.randomUUID()}`;
  }

  // Look up existing record to update (by transactionId OR by customerCpf on the same day)
  let existing = null;
  if (transactionId) {
    existing = await env.DB.prepare('SELECT id, event_type, status FROM conversion_events WHERE transaction_id = ?').bind(transactionId).first();
  }
  if (!existing && customerCpf) {
    existing = await env.DB.prepare('SELECT id, event_type, status FROM conversion_events WHERE customer_cpf = ? AND event_day = ?').bind(customerCpf, eventDay).first();
  }

  if (existing) {
    await env.DB.prepare(`
      UPDATE conversion_events
      SET event_type = ?, status = ?,
          product_id = CASE WHEN ? != '' THEN ? ELSE product_id END,
          product_name = CASE WHEN ? != '' THEN ? ELSE product_name END,
          payment_method = CASE WHEN ? != '' THEN ? ELSE payment_method END,
          amount_cents = CASE WHEN ? > 0 THEN ? ELSE amount_cents END,
          net_amount_cents = CASE WHEN ? > 0 THEN ? ELSE net_amount_cents END,
          transaction_id = CASE WHEN ? != '' THEN ? ELSE transaction_id END,
          customer_name = CASE WHEN ? != '' THEN ? ELSE customer_name END,
          customer_cpf = CASE WHEN ? != '' THEN ? ELSE customer_cpf END,
          customer_email = CASE WHEN ? != '' THEN ? ELSE customer_email END,
          customer_phone = CASE WHEN ? != '' THEN ? ELSE customer_phone END,
          utm_source = CASE WHEN ? != '' THEN ? ELSE utm_source END,
          utm_campaign = CASE WHEN ? != '' THEN ? ELSE utm_campaign END,
          received_at = ?
      WHERE id = ?
    `).bind(
      type, status,
      productId, productId, productName, productName, paymentMethod, paymentMethod,
      amountCents, amountCents,
      netAmountCents, netAmountCents,
      transactionId, transactionId,
      customerName, customerName,
      customerCpf, customerCpf,
      customerEmail, customerEmail,
      customerPhone, customerPhone,
      utmSource, utmSource,
      utmCampaign, utmCampaign,
      receivedAt, existing.id
    ).run();

    return json({ received: true, updated: true, event_hash: eventHash, type, status });
  }

  // Insert new event
  await env.DB.prepare(`
    INSERT OR REPLACE INTO conversion_events (
      event_hash, event_day, event_type, status,
      product_id, product_name, payment_method,
      customer_name, customer_cpf, customer_email, customer_phone,
      amount_cents, transaction_id,
      net_amount_cents,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term, src,
      received_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    eventHash, eventDay, type, status,
    productId, productName, paymentMethod,
    customerName, customerCpf, customerEmail, customerPhone,
    amountCents, transactionId, netAmountCents,
    utmSource, utmMedium, utmCampaign, utmContent, utmTerm, src,
    receivedAt
  ).run();

  return json({ received: true, inserted: true, event_hash: eventHash, type, status });
}

function getSinceDate(daysParam) {
  if (daysParam === 'all') return '1970-01-01';
  const numDays = Math.min(Math.max(parseInt(daysParam, 10) || 30, 1), 365);
  if (numDays === 1) {
    // 1 dia = Hoje (UTC-3 Brasil)
    const brazilNow = new Date(Date.now() - 3 * 3600000);
    return brazilNow.toISOString().slice(0, 10);
  }
  return new Date(Date.now() - numDays * 86400000).toISOString().slice(0, 10);
}

function validDateParam(value) { return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)); }

// Integration credentials must be configured as Cloudflare Worker secrets.

function base64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromHex(value) {
  if (!/^[a-f0-9]{64}$/i.test(value || '')) throw new Error('META_TOKEN_ENCRYPTION_KEY precisa ter 64 caracteres hexadecimais.');
  const bytes = new Uint8Array(32);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function encryptMetaToken(token, env) {
  const rawKey = fromHex(env.META_TOKEN_ENCRYPTION_KEY);
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(token));
  return `${base64Url(iv)}.${base64Url(new Uint8Array(ciphertext))}`;
}

async function decryptMetaToken(ciphertext, env) {
  const [ivPart, dataPart] = String(ciphertext || '').split('.');
  if (!ivPart || !dataPart) throw new Error('Token Meta armazenado em formato inválido.');
  const decode = part => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - part.length % 4) % 4)), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', fromHex(env.META_TOKEN_ENCRYPTION_KEY), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(ivPart) }, key, decode(dataPart));
  return new TextDecoder().decode(plain);
}

function metaGraphVersion(env) {
  return /^v\d+\.0$/.test(env.META_GRAPH_API_VERSION || '') ? env.META_GRAPH_API_VERSION : 'v21.0';
}

function metaGraphUrl(env, path) {
  return `https://graph.facebook.com/${metaGraphVersion(env)}/${path}`;
}

function getMetaRedirectUri(request, env) {
  return env.META_REDIRECT_URI || `${new URL(request.url).origin}/api/meta/callback`;
}

async function handleMetaConnectStart(request, env) {
  if (!env.META_APP_ID || !env.META_LOGIN_CONFIG_ID) return json({ error: 'Configuração de Login da Meta incompleta.' }, 503);
  const stateBytes = crypto.getRandomValues(new Uint8Array(32));
  const state = base64Url(stateBytes);
  const redirectUri = getMetaRedirectUri(request, env);
  const params = new URLSearchParams({
    client_id: env.META_APP_ID,
    redirect_uri: redirectUri,
    config_id: env.META_LOGIN_CONFIG_ID,
    response_type: 'code',
    override_default_response_type: 'true',
    state
  });
  const response = new Response(null, { status: 302, headers: { Location: `https://www.facebook.com/${metaGraphVersion(env)}/dialog/oauth?${params}` } });
  response.headers.set('Set-Cookie', `meta_oauth_state=${state}; Path=/api/meta/callback; HttpOnly; SameSite=Lax; Max-Age=600; Secure`);
  return response;
}

function redirectMetaResult(request, result) {
  console.log('Meta OAuth result:', result);
  const url = new URL('/', request.url);
  url.searchParams.set('meta', result);
  return new Response(null, { status: 302, headers: { Location: url.toString(), 'Set-Cookie': 'meta_oauth_state=; Path=/api/meta/callback; HttpOnly; SameSite=Lax; Max-Age=0; Secure' } });
}

async function handleMetaCallback(request, env) {
  const url = new URL(request.url);
  if (url.searchParams.has('error')) return redirectMetaResult(request, 'cancelled');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state') || '';
  const cookies = parseCookies(request.headers.get('Cookie'));
  if (!code || !state || !safeEqual(state, cookies.meta_oauth_state || '')) return redirectMetaResult(request, 'invalid_state');
  if (!env.META_APP_SECRET || !env.META_TOKEN_ENCRYPTION_KEY) {
    console.error('Meta configuration missing', { appSecret: Boolean(env.META_APP_SECRET), encryptionKey: Boolean(env.META_TOKEN_ENCRYPTION_KEY) });
    return redirectMetaResult(request, 'server_not_configured');
  }

  try {
    const exchangeUrl = new URL(metaGraphUrl(env, 'oauth/access_token'));
    exchangeUrl.search = new URLSearchParams({
      client_id: env.META_APP_ID,
      client_secret: env.META_APP_SECRET,
      redirect_uri: getMetaRedirectUri(request, env),
      code
    }).toString();
    const tokenResponse = await fetch(exchangeUrl);
    let tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error('Meta authorization code exchange failed', { status: tokenResponse.status, error: tokenData.error?.type || 'OAuth exchange rejected' });
      return redirectMetaResult(request, 'exchange_failed');
    }

    if(env.META_CONNECTION_SLOT===2&&Number(tokenData.expires_in||0)<86400){try{const target=new URL(metaGraphUrl(env,'oauth/access_token'));target.search=new URLSearchParams({grant_type:'fb_exchange_token',client_id:env.META_APP_ID,client_secret:env.META_APP_SECRET,fb_exchange_token:tokenData.access_token}).toString();const r=await fetch(target,{signal:AbortSignal.timeout(15000)}),extended=await r.json();if(r.ok&&extended.access_token)tokenData={...extended,expires_in:extended.expires_in||extended.expires};}catch{}}
    const accounts = [];
    let cursor = '';
    for (let page = 0; page < 10; page++) {
      const accountsUrl = new URL(metaGraphUrl(env, 'me/adaccounts'));
      const accountsParams = new URLSearchParams({ fields: 'id,account_id,name,account_status,currency,timezone_name', limit: '200' });
      if (cursor) accountsParams.set('after', cursor);
      accountsUrl.search = accountsParams.toString();
      const accountsResponse = await fetch(accountsUrl, { headers: { Authorization: `Bearer ${tokenData.access_token}` } });
      const accountsData = await accountsResponse.json().catch(() => ({}));
      if (!accountsResponse.ok || accountsData.error) {
        console.error('Meta ad accounts lookup failed', { status: accountsResponse.status, error: accountsData.error?.type || 'Account lookup rejected' });
        return redirectMetaResult(request, 'accounts_failed');
      }
      if (Array.isArray(accountsData.data)) accounts.push(...accountsData.data);
      cursor = accountsData.paging?.next && accountsData.paging?.cursors?.after ? String(accountsData.paging.cursors.after) : '';
      if (!cursor) break;
    }
    const uniqueAccounts = [...new Map(accounts.filter(account => account.id).map(account => [String(account.id), account])).values()];
    if (!uniqueAccounts.length) return redirectMetaResult(request, 'no_ad_accounts');

    const encryptedToken = await encryptMetaToken(tokenData.access_token, env);
    const now = new Date().toISOString();
    const expiresAt = Number(tokenData.expires_in) > 0 ? new Date(Date.now() + Number(tokenData.expires_in) * 1000).toISOString() : null;
    if(env.META_CONNECTION_SLOT===2){await env.DB.prepare('INSERT INTO meta_general_connection(id,access_token_ciphertext,expires_at,created_at,updated_at) VALUES(1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET access_token_ciphertext=excluded.access_token_ciphertext,expires_at=excluded.expires_at,updated_at=excluded.updated_at').bind(encryptedToken,expiresAt,now,now).run();return redirectMetaResult(request,'connected');}
    const currentSelection = await env.DB.prepare('SELECT account_id FROM meta_ad_accounts WHERE selected = 1 LIMIT 1').first();
    await env.DB.prepare(`
      INSERT INTO meta_connection (id, access_token_ciphertext, expires_at, created_at, updated_at)
      VALUES (1, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET access_token_ciphertext = excluded.access_token_ciphertext, expires_at = excluded.expires_at, updated_at = excluded.updated_at
    `).bind(encryptedToken, expiresAt, now, now).run();

    await env.DB.prepare('DELETE FROM meta_ad_accounts').run();
    for (const account of uniqueAccounts) {
      const accountId = cleanString(account.id || '', 80);
      if (!accountId) continue;
      await env.DB.prepare(`
        INSERT INTO meta_ad_accounts (account_id, name, currency, timezone_name, account_status, selected, updated_at)
        VALUES (?, ?, ?, ?, ?, 0, ?)
        ON CONFLICT(account_id) DO UPDATE SET name = excluded.name, currency = excluded.currency, timezone_name = excluded.timezone_name, account_status = excluded.account_status, updated_at = excluded.updated_at
      `).bind(accountId, cleanString(account.name, 160), cleanString(account.currency, 12), cleanString(account.timezone_name, 80), Number.isInteger(account.account_status) ? account.account_status : null, now).run();
    }

    const preservedId = currentSelection?.account_id && uniqueAccounts.some(account => String(account.id) === currentSelection.account_id)
      ? currentSelection.account_id
      : String(uniqueAccounts[0].id);
    await env.DB.prepare('UPDATE meta_ad_accounts SET selected = 1 WHERE account_id = ?').bind(preservedId).run();
    return redirectMetaResult(request, 'connected');
  } catch (err) {
    console.error('Meta OAuth callback failed', err);
    return redirectMetaResult(request, 'connection_failed');
  }
}

async function handleMetaStatus(env) {
  const connection = await env.DB.prepare('SELECT expires_at FROM meta_connection WHERE id = 1').first();
  const result = await env.DB.prepare(`
    SELECT account_id, name, currency, timezone_name, account_status, selected
    FROM meta_ad_accounts ORDER BY name COLLATE NOCASE
  `).all();
  return json({
    connected: Boolean(connection),
    expires_at: connection?.expires_at || null,
    accounts: result.results || [],
    selected_account_id: (result.results || []).find(account => account.selected)?.account_id || null
  });
}

async function handleMetaSelectAccount(request, env) {
  const body = await request.json().catch(() => ({}));
  const accountId = cleanString(body.account_id, 80);
  if (!accountId) return json({ error: 'Selecione uma conta de anúncios.' }, 400);
  const account = await env.DB.prepare('SELECT account_id, name FROM meta_ad_accounts WHERE account_id = ?').bind(accountId).first();
  if (!account) return json({ error: 'Essa conta não está conectada ao painel.' }, 404);
  await env.DB.prepare('UPDATE meta_ad_accounts SET selected = CASE WHEN account_id = ? THEN 1 ELSE 0 END').bind(accountId).run();
  return json({ success: true, selected_account_id: accountId, account_name: account.name });
}

export async function getGeneralMetaToken(env){const row=await env.DB.prepare('SELECT access_token_ciphertext,expires_at FROM meta_general_connection WHERE id=1').first();if(row){if(row.expires_at&&Date.parse(row.expires_at)<=Date.now())throw Error('GENERAL_META_TOKEN_EXPIRED');return {token:await decryptMetaToken(row.access_token_ciphertext,env),expiresAt:row.expires_at,source:'general'};}return getMetaTokenAndAccount(env);}
async function getMetaTokenAndAccount(env) {
  if (env.META_TOKEN_ENCRYPTION_KEY) {
    const connection = await env.DB.prepare(`
      SELECT c.access_token_ciphertext, a.account_id, a.name
      FROM meta_connection c LEFT JOIN meta_ad_accounts a ON a.selected = 1
      WHERE c.id = 1
    `).first();
    if (connection) return {
      token: await decryptMetaToken(connection.access_token_ciphertext, env),
      accountId: connection.account_id || '',
      accountName: connection.name || ''
    };
  }
  return { token: env.META_ACCESS_TOKEN || '', accountId: env.META_AD_ACCOUNT_ID || '', accountName: '' };
}

// GET /api/summary
async function handleSummary(request, env) {
  const url = new URL(request.url);
  const daysParam = url.searchParams.get('days') || '1';
  const productId = cleanString(url.searchParams.get('product_id') || '', 120);
  const rangeFrom = url.searchParams.get('from');
  const rangeTo = url.searchParams.get('to');
  const since = validDateParam(rangeFrom) ? rangeFrom : getSinceDate(daysParam);
  const until = validDateParam(rangeTo) ? rangeTo : '9999-12-31';

  // KPIs
  const kpisQuery = await env.DB.prepare(`
    SELECT
      COUNT(*) AS total_events,
      SUM(CASE WHEN event_type = 'payment_paid' THEN 1 ELSE 0 END) AS paid_count,
      SUM(CASE WHEN event_type = 'payment_paid' THEN amount_cents ELSE 0 END) AS paid_cents,
      SUM(CASE WHEN event_type = 'payment_pending' THEN 1 ELSE 0 END) AS pending_count,
      SUM(CASE WHEN event_type = 'payment_pending' THEN amount_cents ELSE 0 END) AS pending_cents,
      SUM(CASE WHEN event_type = 'payment_refunded' OR status = 'REFUNDED' OR status = 'REEMBOLSADO' THEN 1 ELSE 0 END) AS refunded_count,
      SUM(CASE WHEN event_type = 'payment_refunded' OR status = 'REFUNDED' OR status = 'REEMBOLSADO' THEN amount_cents ELSE 0 END) AS refunded_cents,
      SUM(CASE WHEN event_type = 'chargeback' OR status = 'CHARGEBACK' THEN 1 ELSE 0 END) AS chargeback_count,
      SUM(CASE WHEN event_type = 'payment_refused' THEN 1 ELSE 0 END) AS refused_count,
      SUM(CASE WHEN event_type = 'lead' THEN 1 ELSE 0 END) AS leads_count,
      SUM(CASE WHEN event_type = 'checkout_started' THEN 1 ELSE 0 END) AS checkout_count,
      SUM(CASE WHEN event_type = 'visit' THEN 1 ELSE 0 END) AS visits_count
    FROM conversion_events
    WHERE event_day >= ? AND event_day <= ? AND (? = '' OR product_id = ?)
  `).bind(since, until, productId, productId).first();

  // Daily activity
  const dailyQuery = await env.DB.prepare(`
    SELECT
      event_day,
      event_type,
      COUNT(*) as count,
      SUM(amount_cents) as total_cents
    FROM conversion_events
    WHERE event_day >= ? AND event_day <= ? AND (? = '' OR product_id = ?)
    GROUP BY event_day, event_type
    ORDER BY event_day ASC
  `).bind(since, until, productId, productId).all();

  // Campaigns / UTMs
  const campaignsQuery = await env.DB.prepare(`
    SELECT
      utm_source,
      utm_campaign,
      utm_medium,
      COUNT(*) AS total,
      SUM(CASE WHEN event_type = 'payment_paid' THEN 1 ELSE 0 END) AS paid,
      SUM(CASE WHEN event_type = 'payment_paid' THEN amount_cents ELSE 0 END) AS paid_cents,
      SUM(CASE WHEN event_type = 'payment_pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN event_type = 'lead' THEN 1 ELSE 0 END) AS leads,
      SUM(CASE WHEN event_type = 'checkout_started' THEN 1 ELSE 0 END) AS checkouts,
      SUM(CASE WHEN event_type = 'visit' THEN 1 ELSE 0 END) AS visits
    FROM conversion_events
    WHERE event_day >= ? AND event_day <= ? AND (? = '' OR product_id = ?)
    GROUP BY utm_source, utm_campaign, utm_medium
    ORDER BY paid_cents DESC, total DESC
    LIMIT 100
  `).bind(since, until, productId, productId).all();

  // Meta Ads Campaigns & Spend Integration
  let metaSpendCents = 0;
  let metaLandingPageViews = 0;
  let metaCampaignsMap = {};
  let metaCampaignsList = [];
  let metaError = null;
  let metaAccountName = '';

  try {
    let metaPreset = 'today';
    if (daysParam === '7') metaPreset = 'last_7d';
    else if (daysParam === '30') metaPreset = 'last_30d';
    else if (daysParam === '90') metaPreset = 'last_90d';
    else if (daysParam === 'all') metaPreset = 'maximum';
    const { token, accountId, accountName } = await getMetaTokenAndAccount(env);
    metaAccountName = accountName;
    if (!token || !accountId) throw new Error('Meta Ads ainda não foi conectado. Abra Conexões e conecte uma conta de anúncios.');
    const graphBase = `https://graph.facebook.com/${metaGraphVersion(env)}`;

    // 1. Fetch all campaigns in account
    const campUrl = new URL(`${graphBase}/${accountId}/campaigns`);
    campUrl.search = new URLSearchParams({ fields: 'id,name,status,objective', limit: '50' }).toString();
    const campRes = await fetch(campUrl, { headers: { Authorization: `Bearer ${token}` } });
    let rawCampaigns = [];
    if (campRes.ok) {
      const campJson = await campRes.json();
      rawCampaigns = campJson.data || [];
    } else {
      const campErr = await campRes.json().catch(() => ({}));
      metaError = campErr.error?.message || `Erro HTTP ${campRes.status} no Meta Ads`;
    }

    // 2. Fetch insights with full fields (Gerenciador de Anúncios style)
    const insightsMap = {};
    const insightsUrl = new URL(`${graphBase}/${accountId}/insights`);
    insightsUrl.search = new URLSearchParams({ level: 'campaign', fields: 'campaign_id,campaign_name,spend,impressions,clicks,inline_link_clicks,reach,cpc,cpm,ctr,frequency,actions', ...(validDateParam(rangeFrom) && validDateParam(rangeTo) ? { time_range: JSON.stringify({ since: rangeFrom, until: rangeTo }) } : { date_preset: metaPreset }) }).toString();
    const metaRes = await fetch(insightsUrl, { headers: { Authorization: `Bearer ${token}` } });
    if (metaRes.ok) {
      const metaJson = await metaRes.json();
      const insights = metaJson.data || [];
      for (const item of insights) {
        const spend = parseFloat(item.spend || 0);
        const spendCents = Math.round(spend * 100);
        metaSpendCents += spendCents;
        const cid = item.campaign_id;

        // Extrai visualizações da página de destino das ações da Meta
        let landingPageViews = 0;
        if (Array.isArray(item.actions)) {
          const lpv = item.actions.find(a => a.action_type === 'landing_page_view' || a.action_type === 'omni_landing_page_view');
          if (lpv) {
            landingPageViews = parseInt(lpv.value || 0, 10);
          }
        }
        metaLandingPageViews += landingPageViews;

        insightsMap[cid] = {
          spend_cents: spendCents,
          impressions: parseInt(item.impressions || 0, 10),
          clicks: parseInt(item.inline_link_clicks ?? 0, 10),
          landing_page_views: landingPageViews,
          reach: parseInt(item.reach || 0, 10),
          cpc: parseFloat(item.cpc || 0),
          cpm: parseFloat(item.cpm || 0),
          ctr: parseFloat(item.ctr || 0),
          frequency: parseFloat(item.frequency || 1)
        };
        if (item.campaign_name) {
          metaCampaignsMap[item.campaign_name.toLowerCase().trim()] = spendCents;
        }
      }
    } else if (!metaError) {
      const metaErr = await metaRes.json().catch(() => ({}));
      metaError = metaErr.error?.message || `Erro HTTP ${metaRes.status} no Meta Insights`;
    }

    // 3. Combine campaigns with insights
    metaCampaignsList = rawCampaigns.map(c => {
      const insight = insightsMap[c.id] || { spend_cents: 0, impressions: 0, clicks: 0, landing_page_views: 0, reach: 0, cpc: 0, cpm: 0, ctr: 0, frequency: 1 };
      return {
        id: c.id,
        name: c.name,
        status: c.status,
        objective: c.objective,
        spend_cents: insight.spend_cents,
        impressions: insight.impressions,
        clicks: insight.clicks,
        landing_page_views: insight.landing_page_views,
        reach: insight.reach,
        cpc: insight.cpc,
        cpm: insight.cpm,
        ctr: insight.ctr,
        frequency: insight.frequency
      };
    });
  } catch (err) {
    console.error('Meta API Insights Error:', err);
    metaError = err.message || 'Falha ao consultar Meta Ads.';
  }

  const productAttributionUnavailable = Boolean(productId);
  return json({
    days: daysParam,
    kpis: kpisQuery || {},
    meta: {
      account_name: metaAccountName || null,
      spend_cents: productAttributionUnavailable ? null : metaSpendCents,
      landing_page_views: metaLandingPageViews,
      campaigns: metaCampaignsMap,
      campaigns_list: metaCampaignsList,
      error: productAttributionUnavailable
        ? 'Gasto de anúncios por produto ainda não pode ser atribuído. Configure a relação entre produto e campanha.'
        : metaError || null
    },
    daily: dailyQuery.results || [],
    campaigns: campaignsQuery.results || []
  });
}

// GET /api/leads
async function handleLeads(request, env) {
  const url = new URL(request.url);
  const search = cleanString(url.searchParams.get('search') || '', 100);
  const status = cleanString(url.searchParams.get('status') || '', 50);
  const daysParam = url.searchParams.get('days') || '1';
  const productId = cleanString(url.searchParams.get('product_id') || '', 120);
  const rangeFrom = url.searchParams.get('from');
  const rangeTo = url.searchParams.get('to');
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit'), 10) || 50, 1), 200);
  const offset = Math.max(parseInt(url.searchParams.get('offset'), 10) || 0, 0);

  let whereClauses = ["event_type != 'visit'"];
  let params = [];

  if (productId) { whereClauses.push('product_id = ?'); params.push(productId); }

  if (validDateParam(rangeFrom)) { whereClauses.push('event_day >= ?'); params.push(rangeFrom); }
  else if (daysParam !== 'all') { whereClauses.push('event_day >= ?'); params.push(getSinceDate(daysParam)); }
  if (validDateParam(rangeTo)) { whereClauses.push('event_day <= ?'); params.push(rangeTo); }

  if (status && status !== 'all') {
    if (status === 'payment_pending' || status.toUpperCase() === 'AGUARDANDO') {
      whereClauses.push("(event_type = 'payment_pending' OR status IN ('PENDING', 'WAITING_PAYMENT', 'PENDENTE', 'AGUARDANDO'))");
    } else if (status === 'payment_paid' || status.toUpperCase() === 'PAGO') {
      whereClauses.push("(event_type = 'payment_paid' OR status IN ('PAID', 'APPROVED', 'CONFIRMED', 'PAGO'))");
    } else if (status === 'payment_refused' || status.toUpperCase() === 'RECUSADO') {
      whereClauses.push("(event_type = 'payment_refused' OR status IN ('REFUSED', 'CANCELED', 'EXPIRED', 'RECUSADO'))");
    } else {
      whereClauses.push('(event_type = ? OR status = ?)');
      params.push(status);
      params.push(status.toUpperCase());
    }
  }

  if (search) {
    const pattern = `%${search}%`;
    whereClauses.push('(customer_name LIKE ? OR customer_cpf LIKE ? OR customer_email LIKE ? OR customer_phone LIKE ? OR transaction_id LIKE ? OR utm_campaign LIKE ?)');
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }

  const whereSql = whereClauses.join(' AND ');

  const countQuery = await env.DB.prepare(`
    SELECT COUNT(*) as count FROM conversion_events WHERE ${whereSql}
  `).bind(...params).first();

  const leadsQuery = await env.DB.prepare(`
    SELECT
      id, event_hash, event_day, event_type, status, product_id, product_name, payment_method,
      customer_name, customer_cpf, customer_email, customer_phone,
      amount_cents, transaction_id,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term, src,
      received_at
    FROM conversion_events
    WHERE ${whereSql}
    ORDER BY received_at DESC
    LIMIT ? OFFSET ?
  `).bind(...params, limit, offset).all();

  return json({
    total: countQuery?.count || 0,
    limit,
    offset,
    leads: leadsQuery.results || []
  });
}

async function handleProducts(env) {
  const result = await env.DB.prepare(`
    SELECT product_id, MAX(product_name) AS product_name
    FROM conversion_events
    WHERE product_id != ''
    GROUP BY product_id
    ORDER BY product_name COLLATE NOCASE
  `).all();
  return json({ products: result.results || [] });
}

async function handleCaktoProducts(env) {
  const products = await listCaktoProducts(env);
  return json({ products });
}

// GET /api/export (CSV)
async function handleExportCsv(request, env) {
  const url = new URL(request.url);
  const daysParam = url.searchParams.get('days') || '1';
  const since = getSinceDate(daysParam);

  const results = await env.DB.prepare(`
    SELECT
      received_at, event_type, status,
      customer_name, customer_cpf, customer_email, customer_phone,
      amount_cents, transaction_id,
      utm_source, utm_medium, utm_campaign, utm_content
    FROM conversion_events
    WHERE event_day >= ?
    ORDER BY received_at DESC
    LIMIT 2000
  `).bind(since).all();

  const headers = ['Data e Hora', 'Tipo', 'Status', 'Nome', 'CPF', 'Email', 'Telefone', 'Valor (R$)', 'Transação ID', 'UTM Source', 'UTM Medium', 'UTM Campaign', 'UTM Content'];

  const rows = (results.results || []).map(r => {
    const dateFormatted = new Date(r.received_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const valorReais = (Number(r.amount_cents || 0) / 100).toFixed(2).replace('.', ',');
    return [
      `"${dateFormatted}"`,
      `"${r.event_type || ''}"`,
      `"${r.status || ''}"`,
      `"${(r.customer_name || '').replace(/"/g, '""')}"`,
      `"${r.customer_cpf || ''}"`,
      `"${r.customer_email || ''}"`,
      `"${r.customer_phone || ''}"`,
      `"${valorReais}"`,
      `"${r.transaction_id || ''}"`,
      `"${r.utm_source || ''}"`,
      `"${r.utm_medium || ''}"`,
      `"${r.utm_campaign || ''}"`,
      `"${r.utm_content || ''}"`
    ].join(';');
  });

  const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="leads_conversoes_${new Date().toISOString().slice(0, 10)}.csv"`,
      ...CORS_HEADERS
    }
  });
}

async function generateSessionToken(secret) {
  const ts = Date.now();
  const raw = `${ts}:${secret}`;
  const h = await sha256(raw);
  return `${ts}.${h}`;
}

async function verifySessionToken(token, secret) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [tsStr, expectedHash] = parts;
  const ts = parseInt(tsStr, 10);
  if (isNaN(ts)) return false;
  
  // 7 dias de validade
  if (Date.now() - ts > 7 * 24 * 3600 * 1000) return false;
  
  const raw = `${ts}:${secret}`;
  const actualHash = await sha256(raw);
  return actualHash === expectedHash;
}

function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(c => {
    let [k, ...v] = c.split('=');
    k = k?.trim();
    if (!k) return;
    list[k] = decodeURIComponent(v.join('=').trim());
  });
  return list;
}

async function checkAuth(request, env) {
  // 1. Suporte a Cloudflare Access (Zero Trust)
  const cfUserEmail = request.headers.get('Cf-Access-Authenticated-User-Email');
  if (cfUserEmail) {
    return { authenticated: true, user: cfUserEmail, source: 'cloudflare-access' };
  }

  // 2. Cookie de Sessão
  const cookies = parseCookies(request.headers.get('Cookie'));
  const sessionToken = cookies['painel_session'];
  const secret = env.SESSION_SECRET;
  if (!secret) return { authenticated: false };
  const isValid = await verifySessionToken(sessionToken, secret);
  if (isValid) {
    return { authenticated: true, user: 'admin', source: 'session-cookie' };
  }

  return { authenticated: false };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    try {
      if(url.pathname.startsWith('/api/central-meta/'))return centralMeta(request,env,()=>getGeneralMetaToken(env),{connect:r=>handleMetaConnectStart(new Request('https://verdefy-painel.pages.dev/api/meta/connect',r),{...env,META_LOGIN_CONFIG_ID:env.META_GENERAL_LOGIN_CONFIG_ID,META_REDIRECT_URI:'https://verdefy-painel.pages.dev/api/meta/callback'}),callback:r=>{const target=new URL('https://verdefy-painel.pages.dev/api/meta/callback');target.search=new URL(r.url).search;return handleMetaCallback(new Request(target,r),{...env,META_CONNECTION_SLOT:2,META_REDIRECT_URI:'https://verdefy-painel.pages.dev/api/meta/callback'});}});
      // 1. Endpoint público de webhook e rastreamento (Umbrella, CAPI, visitas)
      if (url.pathname === '/api/events' && request.method === 'POST') {
        return await handleRecordEvent(request, env);
      }

      // 2. Endpoints de autenticação
      if (url.pathname === '/api/auth/login' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const pass = String(body.password || '').trim();
        const master = String(env.DASHBOARD_PASSWORD || '').trim();
        if (!master || !env.SESSION_SECRET) return json({ error: 'Login não configurado no ambiente.' }, 503);
        if (pass === master) {
          const token = await generateSessionToken(env.SESSION_SECRET);
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Set-Cookie': `painel_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800; Secure`,
              ...CORS_HEADERS
            }
          });
        } else {
          return json({ error: 'Senha incorreta.' }, 401);
        }
      }

      if (url.pathname === '/api/auth/logout') {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Set-Cookie': `painel_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure`,
            ...CORS_HEADERS
          }
        });
      }

      if (url.pathname === '/api/auth/me') {
        const auth = await checkAuth(request, env);
        return json(auth);
      }

      // Meta Login for Business callback is public, protected by a one-time state cookie.
      if (url.pathname === '/api/meta/callback' && request.method === 'GET') {
        return await handleMetaCallback(request, env);
      }

      // 3. Verificação de autenticação para todas as demais APIs (/api/summary, /api/leads, etc.)
      const auth = await checkAuth(request, env);
      if (!auth.authenticated && url.pathname.startsWith('/api/')) {
        return json({ error: 'Não autorizado. Faça login primeiro.', authenticated: false }, 401);
      }

      // 4. APIs protegidas
      if (url.pathname === '/api/meta/connect' && request.method === 'GET') {
        return await handleMetaConnectStart(request, env);
      }
      if (url.pathname === '/api/meta/status' && request.method === 'GET') {
        return await handleMetaStatus(env);
      }
      if (url.pathname === '/api/meta/account' && request.method === 'POST') {
        return await handleMetaSelectAccount(request, env);
      }
      if (url.pathname === '/api/summary' && request.method === 'GET') {
        return await handleSummary(request, env);
      }
      if (url.pathname === '/api/products' && request.method === 'GET') {
        return await handleProducts(env);
      }
      if (url.pathname === '/api/cakto/products' && request.method === 'GET') {
        return await handleCaktoProducts(env);
      }
      if (url.pathname === '/api/leads' && request.method === 'GET') {
        return await handleLeads(request, env);
      }
      if (url.pathname === '/api/export' && request.method === 'GET') {
        return await handleExportCsv(request, env);
      }
      if (url.pathname.startsWith('/api/')) {
        return json({ error: 'Rota não encontrada.' }, 404);
      }
    } catch (err) {
      return json({ error: 'Erro interno no servidor.', details: err.message }, 500);
    }

    return env.ASSETS.fetch(request);
  }
};
