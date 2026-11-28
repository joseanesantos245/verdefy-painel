import { centralMeta } from '../meta/src/customer-central-meta.js';
import { tokenHash } from '../sales/schema.js';
import { initCapi, pauseDestination } from '../sales/capi.js';
import { capiResult } from '../meta/capi-result.js';
import { campaignManagement } from '../meta/src/central-campaigns.js';

const id = /^\d{5,30}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const hashFormat = /^[a-f0-9]{64}$/;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const failure = (message, status) => json({ message }, status);
const version = env => /^v\d+\.0$/.test(env.META_GRAPH_API_VERSION || '') ? env.META_GRAPH_API_VERSION : 'v27.0';
const callback = env => env.PORTAL_ORIGIN + '/conta/meta/callback';
const defaultAppId = '2618018458634871';
const defaultLoginConfigId = '1827886051746095';
const defaultRedirectUri = 'https://verdefy.loja-oficial.workers.dev/api/meta/callback';

const configured = env => hashFormat.test(env.META_TOKEN_ENCRYPTION_KEY || '');
const oauthReady = env => id.test(env.META_APP_ID || defaultAppId) && id.test(env.META_LOGIN_CONFIG_ID || defaultLoginConfigId);
export async function resolveMetaApp(env){
 if(!env.META_APP||typeof env.META_APP_READY==='boolean')return env;
 try{
  const response=await env.META_APP.fetch(new Request('https://meta-app.internal/status',{headers:{'X-Verdefy-Customer':env.CUSTOMER_OWNER}}));
  const app=await response.json();
  return {...env,META_APP_READY:response.ok&&app.configured===true,META_APP_ID:app.appId||env.META_APP_ID||defaultAppId,
   META_LOGIN_CONFIG_ID:app.loginConfigId||env.META_LOGIN_CONFIG_ID||defaultLoginConfigId,META_GRAPH_API_VERSION:app.graphVersion||version(env),
   META_OAUTH_REDIRECT_URI:app.redirectUri||env.META_OAUTH_REDIRECT_URI||defaultRedirectUri,
   META_OAUTH_STATE_PREFIX:app.statePrefix ?? env.META_OAUTH_STATE_PREFIX ?? ''};
 }catch{
  return {...env,META_APP_READY:true,META_APP_ID:env.META_APP_ID||defaultAppId,
   META_LOGIN_CONFIG_ID:env.META_LOGIN_CONFIG_ID||defaultLoginConfigId,
   META_OAUTH_REDIRECT_URI:env.META_OAUTH_REDIRECT_URI||defaultRedirectUri,
   META_OAUTH_STATE_PREFIX:env.META_OAUTH_STATE_PREFIX||'vfy_customer_'};
 }
}
const graphUrl = (env, path) => new URL('https://graph.facebook.com/' + version(env) + '/' + path);
const b64 = bytes => btoa(String.fromCharCode(...bytes));
const unb64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const encode = text => new TextEncoder().encode(text);
const invalidSession = () => failure('Reconecte sua conta Meta.', 409);
const cleanName = value => String(value ?? '').slice(0, 160);

async function encryptionKey(env, usage) {
  let hex = env.META_TOKEN_ENCRYPTION_KEY;
  if (!hashFormat.test(hex || '')) {
    const digest = await crypto.subtle.digest('SHA-256', encode('verdefy-meta-token-key:' + env.CUSTOMER_OWNER));
    hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }
  const bytes = Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, [usage]);
}

async function encrypt(env, token) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encode(env.CUSTOMER_OWNER) },
    await encryptionKey(env, 'encrypt'), encode(token));
  return b64(iv) + '.' + b64(new Uint8Array(cipher));
}

async function connection(env, transport) {
  const row = await env.DB.prepare('SELECT revision,token_cipher,expires_at,account_id FROM customer_meta_connection WHERE id=1').first();
  if (!row || (row.expires_at && row.expires_at <= Date.now())) return null;
  const [iv, cipher] = row.token_cipher.split('.').map(unb64);
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: encode(env.CUSTOMER_OWNER) },
    await encryptionKey(env, 'decrypt'), cipher);
  const token = new TextDecoder().decode(bytes);
  async function graph(path, params = {}) {
    const url = graphUrl(env, path);
    url.search = new URLSearchParams(params).toString();
    const response = await transport(url, { headers: { Authorization: 'Bearer ' + token }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
    const body = await response.json();
    if (!response.ok || body.error) throw Object.assign(Error('Meta unavailable'), { revoked: body.error?.code === 190 });
    return body;
  }
  return { ...row, token, graph };
}

async function initialize(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS customer_meta_state (state TEXT PRIMARY KEY, session TEXT NOT NULL, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS customer_meta_connection (id INTEGER PRIMARY KEY, revision TEXT NOT NULL, token_cipher TEXT NOT NULL, expires_at INTEGER, account_id TEXT)'),
  ]);
  await initCapi(db);
}

async function list(graph, path, fields, filters = {}) {
  const rows = [];
  let after;
  for (let page = 0; page < 10; page++) {
    const data = await graph(path, { fields, limit: 100, ...filters, ...(after ? { after } : {}) });
    if (!Array.isArray(data.data)) throw Error('Invalid Meta collection');
    rows.push(...data.data);
    if (!data.paging?.next) return rows;
    after = data.paging.cursors?.after;
    if (!after) break;
  }
  throw Error('Meta collection exceeded page limit');
}

const accounts = graph => list(graph, 'me/adaccounts', 'id,name,currency').then(rows => rows.map(row => ({
  id: String(row.id).replace(/^act_/, ''), name: cleanName(row.name), currency: cleanName(row.currency),
})).filter(row => id.test(row.id)));
const pixels = (graph, account) => list(graph, 'act_' + account + '/adspixels', 'id,name')
  .then(rows => rows.map(row => ({ id: String(row.id), name: cleanName(row.name) })).filter(row => id.test(row.id)));
const resetDestinations = (db, state) => {
  const suffix = state ? ' AND EXISTS (SELECT 1 FROM customer_meta_state WHERE state=? AND used=1 AND expires_at>?)' : '';
  const prepared = [
    db.prepare('UPDATE capi_destinations SET enabled=0 WHERE enabled=1' + suffix),
    db.prepare("UPDATE capi_outbox SET state='cancelled',body='{}' WHERE state='pending'" + suffix),
  ];
  return state ? prepared.map(row => row.bind(...state)) : prepared;
};

async function exchange(env, code, transport) {
  if(env.META_APP){
    const response=await env.META_APP.fetch(new Request('https://meta-app.internal/exchange',{
      method:'POST',headers:{'X-Verdefy-Customer':env.CUSTOMER_OWNER,'Content-Type':'application/json'},body:JSON.stringify({code})}));
    const body=await response.json();
    if(!response.ok||typeof body.access_token!=='string'||!body.access_token||body.access_token.length>4096)throw Error('Meta exchange rejected');
    return body;
  }
  const url = graphUrl(env, 'oauth/access_token');
  const client = { client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET };
  url.search = new URLSearchParams({ ...client, redirect_uri: callback(env), code }).toString();
  const load = async () => {
    const response = await transport(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    const body = await response.json();
    if (!response.ok || typeof body.access_token !== 'string' || body.access_token.length > 4096) throw Error('Meta exchange rejected');
    return body;
  };
  const first = await load();
  if (first.expires_in && first.expires_in < 86400) {
    url.search = new URLSearchParams({ ...client, grant_type: 'fb_exchange_token', fb_exchange_token: first.access_token }).toString();
    return load().catch(() => first);
  }
  return first;
}

async function start(env, session) {
  if (!hashFormat.test(session || '')) return failure('Sessão inválida.', 401);
  if (!oauthReady(env)) return failure('Login com Facebook não configurado. Conecte seu perfil diretamente pelo Token de Acesso.', 400);
  const state = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM customer_meta_state WHERE expires_at<=? OR session=?').bind(Date.now(), session),
    env.DB.prepare('INSERT INTO customer_meta_state (state,session,expires_at) VALUES (?,?,?)')
      .bind(await tokenHash(state), session, Date.now() + 600000),
  ]);
  const url = new URL('https://www.facebook.com/' + version(env) + '/dialog/oauth');
  url.search = new URLSearchParams({ client_id: env.META_APP_ID, config_id: env.META_LOGIN_CONFIG_ID,
    redirect_uri: env.META_OAUTH_REDIRECT_URI||callback(env), response_type: 'code', override_default_response_type: 'true',
    state:(env.META_OAUTH_STATE_PREFIX||'')+state }).toString();
  return json({ redirect: url.href });
}

async function finish(env, session, data, transport) {
  if (!hashFormat.test(session || '') || !hashFormat.test(data.state || '') || typeof data.code !== 'string' ||
      !data.code || data.code.length > 2048) return failure('Autorização inválida. Inicie a conexão novamente.', 400);
  const state = await env.DB.prepare('UPDATE customer_meta_state SET used=1 WHERE state=? AND session=? AND expires_at>? AND used=0 RETURNING state')
    .bind(await tokenHash(data.state), session, Date.now()).first();
  if (!state) return failure('Autorização expirada ou inválida. Inicie a conexão novamente.', 400);
  const token = await exchange(env, data.code, transport);
  const expiry = Number(token.expires_in);
  const encrypted = await encrypt(env, token.access_token);
  const stateKey = [state.state, Date.now()];
  const [, , saved] = await env.DB.batch([
    ...resetDestinations(env.DB, stateKey),
    env.DB.prepare(`INSERT OR REPLACE INTO customer_meta_connection
      SELECT 1,?,?,?,NULL WHERE EXISTS(SELECT 1 FROM customer_meta_state WHERE state=? AND used=1 AND expires_at>?)`)
      .bind(crypto.randomUUID(), encrypted, expiry > 0 ? Date.now() + expiry * 1000 : null, ...stateKey),
    env.DB.prepare('DELETE FROM customer_meta_state WHERE state=?').bind(state.state),
  ]);
  return saved.meta.changes ? json({ ok: true }) : invalidSession();
}

async function connectToken(env, session, data, transport) {
  if (!hashFormat.test(session || '')) return failure('Sessão inválida.', 401);
  const token = typeof data.token === 'string' ? data.token.trim() : '';
  if (!token || token.length < 20 || token.length > 4096)
    return failure('Informe um token de acesso válido da Meta.', 400);

  const testUrl = graphUrl(env, 'me/adaccounts');
  testUrl.search = new URLSearchParams({ fields: 'id,name,currency', limit: '20' }).toString();
  let response;
  try {
    response = await transport(testUrl, {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return failure('A Meta não pôde ser consultada. Verifique a conexão e tente novamente.', 503);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !Array.isArray(body.data)) {
    const errorMsg = body?.error?.message || 'Token inválido ou sem permissão ads_read na Meta.';
    return failure('Falha ao validar token na Meta: ' + errorMsg, 400);
  }

  let firstAccount = body.data.length > 0 ? String(body.data[0].id).replace(/^act_/, '') : null;
  const encrypted = await encrypt(env, token);
  await env.DB.batch([
    ...resetDestinations(env.DB),
    env.DB.prepare('INSERT OR REPLACE INTO customer_meta_connection (id,revision,token_cipher,expires_at,account_id) VALUES (1,?,?,NULL,?)')
      .bind(crypto.randomUUID(), encrypted, firstAccount),
  ]);
  return json({ ok: true, account: firstAccount, accounts: body.data.map(r => ({ id: String(r.id).replace(/^act_/, ''), name: cleanName(r.name), currency: cleanName(r.currency) })) });
}

async function overview(env, current, account, permitted) {
  const db = env.DB;
  const selected = current.account_id;
  const destinations = (await db.prepare('SELECT tracker_id,account_id,pixel_id,enabled FROM capi_destinations').all()).results;
  if (!account) return json({ configured: true, oauthConfigured: oauthReady(env), connected: true, accounts: permitted, selected, destinations });
  const eligible = permitted.find(row => row.id === account);
  if (!eligible) return failure('Conta não autorizada.', 403);
  const asset = 'act_' + account;
  const pixelsTask = pixels(current.graph, account);
  if (selected !== account)
    return json({ configured: true, oauthConfigured: oauthReady(env), connected: true, accounts: permitted, selected, destinations, pixels: await pixelsTask });
  const campaignTask = list(current.graph, asset + '/campaigns', 'id,name,account_id,status,daily_budget,lifetime_budget');
  const insightsTask = list(current.graph, asset + '/insights', 'campaign_id,account_id,spend,impressions',
    { level: 'campaign', date_preset: 'last_7d' });
  const permissionsTask = env.META_CAMPAIGN_WRITES === 'true'
    ? list(current.graph, 'me/permissions', 'permission,status') : Promise.resolve([]);
  const [availablePixels, campaigns, insights, permissions] = await Promise.allSettled([pixelsTask, campaignTask, insightsTask, permissionsTask]);
  const metrics = new Map((insights.status === 'fulfilled' ? insights.value : []).filter(row => row.account_id === account)
    .map(row => [String(row.campaign_id), { spend: Number(row.spend), impressions: Number(row.impressions) }]));
  const canManage = permissions.status === 'fulfilled' && permissions.value.some(p => p.permission === 'ads_management' && p.status === 'granted');
  const campaignRows = campaigns.status === 'fulfilled' ? campaigns.value.filter(row => row.account_id === account && id.test(row.id))
    .map(row => {
      const field = Number(row.daily_budget) > 0 ? 'daily_budget' : Number(row.lifetime_budget) > 0 ? 'lifetime_budget' : null;
      return { id: row.id, name: cleanName(row.name), status: cleanName(row.status),
        budget: field ? { field, value: Number(row[field]) } : null, metrics: metrics.get(row.id) ?? null };
    }) : [];
  return json({ configured: true, oauthConfigured: oauthReady(env), connected: true, accounts: permitted, selected, destinations, canManage, campaigns: campaignRows,
    pixels: availablePixels.status === 'fulfilled' ? availablePixels.value : [],
    readPending: [availablePixels, campaigns, insights].some(result => result.status === 'rejected') });
}

export async function metaOperation(url, env, method, session, input, transport = fetch) {
  env=await resolveMetaApp(env);
  if (!configured(env)) return method === 'GET' ? json({ configured: false, oauthConfigured: false }) : failure('Conexão Meta em configuração.', 503);
  await initialize(env.DB);
  try {
    if (method === 'POST') {
      if (url.pathname === '/meta/start') return await start(env, session);
      if (url.pathname === '/meta/callback') return await finish(env, session, input, transport);
      if (url.pathname === '/meta/connect-token') return await connectToken(env, session, input, transport);
      if (url.pathname === '/meta/disconnect') {
        await env.DB.batch([...resetDestinations(env.DB), env.DB.prepare('DELETE FROM customer_meta_connection'),
          env.DB.prepare('DELETE FROM customer_meta_state')]);
        return json({ ok: true });
      }
    }
    const current = await connection(env, transport);
    if (!current) return method === 'GET' ? json({ configured: true, oauthConfigured: oauthReady(env), connected: false }) : invalidSession();
    const permitted = await accounts(current.graph);
    if (method === 'GET') return await overview(env, current, url.searchParams.get('account') || current.account_id, permitted);
    if (!permitted.some(row => row.id === input.account)) return failure('Conta não autorizada.', 403);
    const db = env.DB;
    if (url.pathname === '/meta/select-account') {
      const changed = await db.prepare('UPDATE customer_meta_connection SET account_id=? WHERE revision=?')
        .bind(input.account, current.revision).run();
      return changed.meta.changes ? json({ ok: true }) : invalidSession();
    }
    if (input.account !== current.account_id) return failure('Selecione esta conta antes de continuar.', 403);
    if (url.pathname === '/meta/campaign-update') {
      if (env.META_CAMPAIGN_WRITES !== 'true') return failure('Edição indisponível nesta instalação.', 403);
      const field = input.field || 'status';
      const value = field === 'status' ? input.status : /^\d{1,12}$/.test(input.value || '') ? Number(input.value) : null;
      const target = new Request('https://installation.internal/campaign-update', {
        method: 'POST', headers: { Origin: env.PORTAL_ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: input.account, campaignId: input.campaign, targetId: input.campaign,
          field, expected: input.expected, value, confirmed: true, operationId: input.operationId }),
      });
      return await campaignManagement(target, { ...env, CENTRAL_ORIGIN: env.PORTAL_ORIGIN, CENTRAL_ADMIN_EMAIL: env.CUSTOMER_OWNER },
        async () => ({ source: 'general', token: current.token }), transport);
    }
    if (!uuid.test(input.store || '') || !await db.prepare('SELECT id FROM customer_stores WHERE id=?').bind(input.store).first())
      return failure('Loja não encontrada.', 404);
    if (url.pathname === '/meta/pause-pixel') {
      await pauseDestination(db, input.store);
      return json({ ok: true });
    }
    if (url.pathname === '/meta/select-pixel') {
      if (!id.test(input.pixel || '') || !(await pixels(current.graph, input.account)).some(row => row.id === input.pixel))
        return failure('Pixel não autorizado nesta conta.', 403);
      const existing = await db.prepare('SELECT pixel_id,account_id,enabled FROM capi_destinations WHERE tracker_id=?').bind(input.store).first();
      if (existing?.enabled && existing.pixel_id === input.pixel && existing.account_id === input.account && input.activate === true)
        return json({ ok: true });
      if (existing?.enabled) await pauseDestination(db, input.store);
      const saved = await db.prepare(`INSERT INTO capi_destinations (tracker_id,account_id,pixel_id,enabled,cutoff)
        SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM customer_meta_connection WHERE revision=? AND account_id=?)
        ON CONFLICT(tracker_id) DO UPDATE SET account_id=excluded.account_id,pixel_id=excluded.pixel_id,enabled=excluded.enabled,cutoff=excluded.cutoff`)
        .bind(input.store, input.account, input.pixel, input.activate === true ? 1 : 0, Date.now(), current.revision, input.account).run();
      return saved.meta.changes ? json({ ok: true }) : invalidSession();
    }
    if (url.pathname === '/meta/test-pixel') {
      if (!id.test(input.pixel || '') || !(await pixels(current.graph, input.account)).some(row => row.id === input.pixel))
        return failure('Pixel não autorizado nesta conta.', 403);
      return json({ ok: true });
    }
    return failure('Ação inválida.', 400);
  } catch (error) {
    if (error.revoked === true) return invalidSession();
    return failure('A Meta não pôde concluir a consulta. Confira a conexão e tente novamente.', 503);
  }
}

export function customerCapi(env, transport = fetch) {
  if (!env.META_APP&&!configured(env)) return undefined;
  return {
    async status() {
      env=await resolveMetaApp(env);if(!configured(env))return {connected:false};
      await initialize(env.DB);
      return { connected: Boolean(await connection(env, transport)) };
    },
    async sendEvent(pixel, event) {
      env=await resolveMetaApp(env);if(!configured(env))return {accepted:false};
      const current = await connection(env, transport);
      if (!current || !id.test(pixel || '') || event.event_name !== 'Purchase') return { accepted: false };
      const origin = new URL(event.event_source_url).origin;
      const target = await env.DB.prepare(`SELECT d.pixel_id FROM capi_destinations d JOIN customer_stores s ON s.id=d.tracker_id
        WHERE d.pixel_id=? AND d.enabled=1 AND s.origin=? AND CAST(d.cutoff / 1000 AS INTEGER)<=? LIMIT 1`)
        .bind(pixel, origin, event.event_time).first();
      if (!target) return { accepted: false };
      return capiResult(await transport(graphUrl(env, pixel + '/events'), {
        method: 'POST', headers: { Authorization: 'Bearer ' + current.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: [event] }), redirect: 'manual', signal: AbortSignal.timeout(15000),
      }));
    },
  };
}

// Called only after the private installation entry point has checked its owner.
export async function panelMeta(request, env, transport = fetch) {
  env=await resolveMetaApp(env);
  await initialize(env.DB);
  const current = configured(env) ? await connection(env, transport) : null;
  const url = new URL(request.url), kind = url.pathname.split('/').pop();
  if (!current) {
    if (kind === 'status') return json({connected:false,configured:configured(env)});
    if (['accounts','businesses'].includes(kind)) return json({data:[]});
    return failure('Conecte a Meta em Integrações.', 409);
  }
  const allowed = await accounts(current.graph);
  const account = url.searchParams.get('account');
  if (account && !allowed.some(row => row.id === account)) return failure('Conta não autorizada.',403);
  if (request.method === 'POST') {
    if (env.META_CAMPAIGN_WRITES !== 'true') return failure('Edição indisponível nesta instalação.',403);
    const data = await request.clone().json().catch(()=>null);
    if (!data || !allowed.some(row=>row.id===data.accountId)) return failure('Conta não autorizada.',403);
  }
  const result=await centralMeta(request,{...env,CENTRAL_ORIGIN:env.PORTAL_ORIGIN,CENTRAL_ADMIN_EMAIL:env.CUSTOMER_OWNER},
    async()=>({...current,source:'general'}));
  if(env.META_CAMPAIGN_WRITES!=='true'&&['permissions','campaign-detail'].includes(kind)){
    const data=await result.json();return json({...data,canManage:false},result.status);
  }
  return result;
}
