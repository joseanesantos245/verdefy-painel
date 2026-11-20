import { installationRequest } from './installations.js';

const actions = new Set(['start', 'disconnect', 'select-account', 'select-pixel', 'test-pixel', 'pause-pixel', 'campaign-update']);
const statusName = { ACTIVE: 'Ativa', PAUSED: 'Pausada' };

export async function metaPage(env, user, url, form, token, page, escape) {
  const heading = 'Conectar Meta';
  const account = url.searchParams.get('account') || '';
  const formStart = '<form method="post" action="/conta/meta">';
  const hidden = (name, value) => '<input type="hidden" name="' + name + '" value="' + escape(value) + '">';
  const button = (action, label) => '<button name="action" value="' + action + '">' + label + '</button>';
  const redirect = (location, status = 303) => new Response(null, { status,
    headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });

  if (form || url.pathname.endsWith('/callback')) {
    const callback = url.pathname.endsWith('/callback');
    if (callback && url.searchParams.has('error')) return redirect('/conta/meta?status=cancelado');
    const action = callback ? 'callback' : form.get('action');
    if (!callback && !actions.has(action)) return page(heading, '<p>Ação inválida.</p>', 400);
    const session = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
    const sessionHash = Array.from(session, byte => byte.toString(16).padStart(2, '0')).join('');
    const payload = callback ? { code: url.searchParams.get('code'), state: url.searchParams.get('state') } : {
      account: form.get('account'), store: form.get('store'), pixel: form.get('pixel'), campaign: form.get('campaign'),
      status: form.get('status'), field: form.get('field'), value: form.get('value'),
      expected: form.get('expected'), operationId: form.get('operationId'),
      activate: form.get('activate') === '1',
    };
    const result = await installationRequest(env, user, '/meta/' + action, payload, sessionHash);
    if (!result) return redirect('/conta/meta');
    const data = await result.json();
    if (!result.ok && callback) return redirect('/conta/meta?status=falha');
    if (!result.ok) return page(heading, '<p role="alert">' + escape(data.message) + '</p>', result.status);
    if (action === 'start') return redirect(data.redirect);
    if (callback) return redirect('/conta?view=settings');
    if (action === 'test-pixel') return redirect('/conta/meta?status=pixel-verificado');
    return redirect('/conta/meta');
  }

  const result = await installationRequest(env, user, '/meta' + (account ? '?account=' + encodeURIComponent(account) : ''));
  if (!result) return page(heading, '<p>A conexão Meta da sua instalação ainda precisa ser configurada.</p>');
  const data = await result.json();
  if (!result.ok && result.status !== 409) return page(heading, '<p role="alert">' + escape(data.message) + '</p>', result.status);
  const oauthStatus = { cancelado: 'Autorização cancelada.', falha: 'Conexão indisponível. Inicie uma nova autorização.',
    'pixel-verificado': 'A Meta confirmou acesso ao Pixel para consulta. Nenhum evento foi enviado.' };
  const key = url.searchParams.get('status');
  const notice = Object.hasOwn(oauthStatus, key) ? oauthStatus[key] : '';
  const connect = formStart + button('start', data.connected ? 'Reconectar Meta' : 'Autorizar com a Meta') + '</form>';
  const disconnect = formStart + button('disconnect', 'Desconectar desta instalação') + '</form>';
  if (result.status === 409) return page(heading, '<p>Permissão expirada ou revogada na Meta.</p>' + connect + disconnect);
  const message = notice ? '<p role="status">' + notice + '</p>' : '';
  if (!data.configured) return page(heading, '<p>A conexão Meta da sua instalação ainda precisa ser configurada.</p>');
  if (!data.connected) return page(heading, message + '<p>Autorize o Verdefy a consultar suas contas de anúncios.</p>' + connect);

  const option = (value, name, selected) => '<option value="' + escape(value) + '"' + (selected ? ' selected' : '') + '>' + escape(name) + '</option>';
  const accountForm = data.accounts.length ? formStart + '<label>Conta de anúncios<select name="account">' +
    data.accounts.map(row => option(row.id, row.name + ' · ' + row.currency, row.id === data.selected)).join('') +
    '</select></label>' + button('select-account', 'Selecionar conta') + '</form>' : '<p>Nenhuma conta autorizada.</p>';
  const stores = await installationRequest(env, user, '/stores').then(r => r?.ok ? r.json() : { stores: [] });
  const pixelForm = data.pixels?.length && stores.stores.length && data.selected && (!account || account === data.selected)
    ? formStart + hidden('account', data.selected) + '<label>Loja<select name="store">' +
      stores.stores.map(row => option(row.id, row.name)).join('') + '</select></label><label>Pixel ou conjunto de dados<select name="pixel">' +
      data.pixels.map(row => option(row.id, row.name + ' · ' + row.id)).join('') + '</select></label>' +
      '<label class="check"><input name="activate" type="checkbox" value="1">Ativar Purchase apenas para pagamentos novos com consentimento. Confirme que outro emissor usa o mesmo event_id ou foi desligado.</label>' +
      button('test-pixel', 'Verificar acesso ao Pixel') + button('select-pixel', 'Salvar destino') + '</form>' : '';
  const destinations = (data.destinations || []).filter(row => row.account_id === data.selected).map(row => {
    const store = stores.stores.find(item => item.id === row.tracker_id);
    return store ? '<p>' + escape(store.name) + ' · Pixel ' + escape(row.pixel_id) + ' · ' + (row.enabled ? 'Ativo' : 'Pausado') + '</p>' +
      (row.enabled ? formStart + hidden('account', data.selected) + hidden('store', store.id) + button('pause-pixel', 'Pausar envio') + '</form>' : '') : '';
  }).join('');
  const currency = data.accounts.find(row => row.id === data.selected)?.currency;
  const metric = (row, name) => Number.isFinite(row.metrics?.[name]) ? row.metrics[name].toLocaleString('pt-BR') : '—';
  const rows = (data.campaigns || []).map(row => {
    const next = row.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    const edit = data.canManage && Object.hasOwn(statusName, row.status) ? formStart + hidden('account', data.selected) + hidden('campaign', row.id) +
      hidden('expected', row.status) + hidden('status', next) + hidden('operationId', crypto.randomUUID()) +
      button('campaign-update', next === 'PAUSED' ? 'Pausar' : 'Ativar') + '</form>' : '';
    const budget = edit && row.budget && Number.isSafeInteger(row.budget.value) ? '<details><summary>Alterar orçamento</summary>' +
      formStart + hidden('account', data.selected) + hidden('campaign', row.id) + hidden('field', row.budget.field) +
      hidden('expected', row.budget.value) + hidden('operationId', crypto.randomUUID()) +
      '<label>Orçamento ' + (row.budget.field === 'daily_budget' ? 'diário' : 'vitalício') +
      ' em unidades mínimas de ' + escape(currency) + '<input name="value" inputmode="numeric" pattern="[0-9]{1,12}" value="' +
      escape(row.budget.value) + '" required></label>' + button('campaign-update', 'Salvar orçamento') + '</form></details>' : '';
    return '<tr><td>' + escape(row.name) + '</td><td>' + escape(statusName[row.status] || row.status) + '</td><td>' +
      escape(metric(row, 'spend')) + '</td><td>' + escape(metric(row, 'impressions')) + '</td><td>' + edit + budget + '</td></tr>';
  }).join('');
  const table = rows ? '<h2>Campanhas · últimos 7 dias</h2><div class="table-wrap"><table><thead><tr><th>Campanha</th><th>Status</th><th>Gasto (' +
    escape(currency) + ')</th><th>Impressões</th><th>Ações</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  return page('Meta Ads', message + accountForm + (data.readPending ? '<p role="status">Algumas consultas Meta estão pendentes. Tente atualizar.</p>' : '') +
    table + (pixelForm || destinations ? '<h2>Pixel da loja</h2>' + destinations + pixelForm : '') + connect + disconnect);
}
