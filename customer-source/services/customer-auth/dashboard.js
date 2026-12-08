import { installationRequest } from './installations.js';
import { metaPage } from './meta-page.js';
import { notificationsPage } from './notifications.js';

const dates = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' });
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const states = { pending: 'Pix gerado', paid: 'Venda aprovada', expired: 'Pix expirado', refunded: 'Estornado',
  invalid: 'Evento rejeitado. Confira a confirmação do gateway e o contrato JSON.',
  gateway_pending: 'Aguardando confirmação da API do Asaas.', gateway_failed: 'A API do Asaas não confirmou o evento. Confira a credencial e o pagamento.',
  gateway_ignored: 'O Asaas retornou um tipo de pagamento ou estado fora do fluxo Pix.',
  refund_without_paid_record: 'Estorno sem pagamento registrado. Inclua paidAt.' };
const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const formatDate = at => at ? dates.format(at) : 'Aguardando';
const logout = '<form method="post" action="/sair"><button>Sair</button></form>';
const navigation = [
  ['/conta','Resumo','▦'], ['/conta/meta','Campanhas','▥'], ['/conta/pedidos','Pedidos','▤'],
  ['/conta/meta?view=ads','Meta Ads','◁'], ['/conta/lojas','Integrações','⚙'],
  ['/conta/utms','UTMs','↗'], ['/conta/notificacoes','Notificações','♧'],
];
const logo = '<svg width="34" height="34" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#28e2a4"/><stop offset="1" stop-color="#19b984"/></linearGradient></defs><path d="M4 7h12l9 24-6 14z" fill="#f7fefb"/><path d="M30 7h14L28 45H19z" fill="url(#a)"/><path d="M30 7h14L34 17z" fill="#c4f5e4"/></svg>';
const amount = value => Number.isFinite(value) ? money.format(value / 100) : '—';
function overview(report, setup = '') {
  const metrics = [
    ['Faturamento',amount(report?.gross)], ['Gastos com anúncios','—'], ['ROI','—'], ['Lucro','—'],
    [Number.isFinite(report?.estimatedNet) ? 'Líquido estimado' : 'Faturamento líquido', amount(report?.net ?? report?.estimatedNet)],
    ['Vendas pendentes','—'], ['Margem de lucro','—'], ['Vendas aprovadas',report?.paid ?? '—'],
  ];
  return '<div class="metrics-grid">' + metrics.map(([label, value]) =>
    '<section class="metric"><h2>' + label + '</h2><strong>' + value + '</strong></section>').join('') + '</div>' +
    '<section class="funnel"><h2>Funil de conversão</h2><div class="funnel-stages">' +
    ['Cliques','Vis. Página','ICs','Vendas inic.','Vendas apr.'].map((label, index) =>
      '<div>' + label + '<strong>' + (index === 4 ? report?.paid ?? '—' : '—') + '</strong></div>').join('') + '</div>' + setup + '</section>';
}
const copyField = (label, text) => '<div><label>' + label + '<textarea rows="2" readonly spellcheck="false">' +
  escape(text) + '</textarea></label><button type="button" data-copy>Copiar ' + label.toLowerCase() + '</button></div>';

export async function customerDashboard(env, user, profile, url, form, render, token) {
  const name = typeof profile.name === 'string' ? profile.name.slice(0, 80) : '';
  const originalNavigation=[
    ['overview','Resumo','◫'],['explorer','Campanhas','▤'],['orders','Pedidos','▣'],
    ['campaigns','Meta Ads','⚑'],['settings','Integrações','⚙'],['utms','UTMs','↗'],['fees','Taxas','%']
  ];
  const nav='<nav aria-label="Menu principal">'+originalNavigation.map(([view,label,icon])=>
    '<a href="/conta?view='+view+'"><span class="nav-icon">'+icon+'</span><span class="nav-text">'+label+'</span></a>').join('')+
    '<a href="/conta/notificacoes"><span class="nav-icon">♧</span><span class="nav-text">Notificações</span></a></nav>';
  const initials=(name||'Meu painel').split(/\s+/).slice(0,2).map(value=>value[0]).join('').toUpperCase();
  const page=(title,content,status=200,stylesheet)=>render(title,
    '<header><div class="dashboard-heading">'+escape(title)+'</div><div class="account-box">'+
    '<span class="header-locale"><img class="lang-flag-img" src="/icons/flag-br.svg" width="20" height="14" alt="Brasil"> PT-BR</span>'+
    '<a class="profile-button" href="/conta/perfil"><span class="profile-copy"><strong>'+escape(name||'Meu painel')+'</strong><small>Usuário</small></span><span class="profile-avatar">'+escape(initials)+'</span></a></div></header>'+
    '<div class="shell"><aside class="pinned"><div class="sidebar-brand-row"><a class="brand" href="/conta">'+
    '<img class="brand-mark" src="/icons/verdefy-mark.svg" width="34" height="34" alt=""><strong class="brand-word">Verdefy</strong></a></div>'+nav+'</aside>'+
    '<main><article class="panel customer-form"><h1>'+escape(title)+'</h1>'+content+logout+'</article></main></div>',status,true,
    /^\/[\w./-]+\.css$/.test(stylesheet||'')?'<link rel="stylesheet" href="'+stylesheet+'">':'');
  if (url.pathname === '/conta/utms') return page('UTMs', '<section class="empty-panel"><p>Use o ID da campanha para atribuir os pedidos à campanha certa.</p>' +
    copyField('Parâmetros Meta Ads', 'utm_source=facebook&utm_medium=paid&utm_id={{campaign.id}}&utm_campaign={{campaign.name}}&utm_term={{adset.id}}&utm_content={{ad.id}}') + '</section>');
  const storeId = url.searchParams.get('store') || '';
  if (url.pathname.startsWith('/conta/meta'))
    return metaPage(env, user, url, form, token, page, escape);
  if (url.pathname === '/conta/notificacoes') return notificationsPage(env, user, page);
  if (url.pathname === '/conta/perfil')
    return page('Minha conta', '<p>Identificador da conta</p><p><code id="customer-identity">' +
      escape(user.id) + '</code></p>' + (env.AUTH_EMAIL_DELIVERY !== 'true' ? '<p>A posse do seu e-mail ainda não foi verificada.</p>' : ''));
  const response = await installationRequest(env, user, '/stores');
  if (response && !response.ok)
    return page('Integrações indisponíveis', '<p>Tente novamente em alguns instantes.</p>', 503);
  const { stores = [], receiver } = response ? await response.json() : {};
  if (url.pathname === '/conta/lojas') {
    if (!response) return page('Conectar loja', '<p>Seu painel está disponível. Aguarde a configuração da instalação para cadastrar uma loja.</p>');
    if (form) {
      const action = form.get('action');
      const result = await installationRequest(env, user, '/stores', {
        action, store: form.get('store'), name: form.get('name'), domain: form.get('domain'),
      });
      const data = await result.json();
      if (!result.ok) return page('Conectar loja', '<p role="alert">' + escape(data.message) + '</p><a href="/conta/lojas">Voltar às lojas</a>', result.status);
      if (data.token) return page('Credencial da loja', '<p>Copie agora a credencial e guarde-a como segredo no backend da loja. Ela só é exibida nesta tela.</p>' +
        copyField('Token da API', data.token) + '<p><a href="/conta/lojas">Voltar às lojas</a></p>');
      return new Response(null, { status: 303, headers: { Location: '/conta/lojas', 'Cache-Control': 'no-store' } });
    }
    const create = '<form method="post" action="/conta/lojas"><input type="hidden" name="action" value="create">' +
      '<label>Nome<input name="name" maxlength="80" required></label><label>Domínio HTTPS<input name="domain" placeholder="sualoja.com.br" maxlength="253" required></label>' +
      '<button>Cadastrar loja</button></form>';
    const storeCards = stores.map(store => {
      const snippet = '<script defer src="' + receiver + '/tracker.js?pixel=' + store.id + '"></script>';
      const example = JSON.stringify({ source: store.source, orderId: 'pedido-123', eventId: 'pix_pedido-123', status: 'paid', currency: 'BRL',
        confirmedByProvider: true, amount: 5990, paidAt: '2026-11-19T15:00:00Z', tracking: { utm_id: '1234567890', verdefy_pixel: store.id } }, null, 2);
      return '<details><summary>' + escape(store.name) + ' · ' + escape(store.origin) + '</summary>' +
        '<p>Último sinal do rastreador: ' + formatDate(store.last_visit) + '<br>Último webhook autenticado: ' + formatDate(store.last_receipt) +
        (store.receipt_status ? ' · ' + escape(states[store.receipt_status] || 'Processado') : '') + '</p>' +
        copyField('Script público', snippet) + '<p>Instale na loja e abra uma página no domínio cadastrado. No checkout, salve <code>window.Verdefy.getTracking()</code> no pedido.</p>' +
        copyField('URL do webhook', receiver + '/v1/sales') + '<p>Envie via POST do servidor, com <code>Content-Type: application/json</code> e <code>Authorization: Bearer SEU_TOKEN</code>. Confirme o evento na API do gateway antes do envio.</p>' +
        '<details><summary>Exemplo JSON para backend próprio</summary>' + copyField('Corpo JSON', example) +
        '<p>Use o mesmo orderId em pending, expired, paid e refunded. Para Pix gerado e expiração, inclua createdAt. Use a data confirmada pelo gateway.</p></details>' +
        '<details><summary>Webhook direto do Asaas</summary>' +
        '<p>' + (store.asaasConfigured ? 'Configuração disponível para Pix.' : 'Aguardando credenciais do Asaas para esta loja.') + '</p>' +
        copyField('URL para Pix no Asaas', receiver + '/v1/asaas/' + store.id) +
        '<p>Em Integrações do Asaas, configure o URL e o token de autenticação. Selecione os eventos de criação, vencimento, confirmação, recebimento e estorno. Use uma conta Asaas dedicada a esta loja.</p></details>' +
        '<form method="post" action="/conta/lojas"><input type="hidden" name="store" value="' + escape(store.id) + '">' +
        '<p>' + (store.active_keys ? 'Credencial ativa. Gerar outra revoga a atual imediatamente.' : 'Sem credencial ativa.') + '</p>' +
        '<button name="action" value="rotate">' + (store.active_keys ? 'Girar credencial' : 'Gerar credencial') + '</button>' +
        (store.active_keys ? '<button name="action" value="revoke">Revogar credencial</button>' : '') + '</form></details>';
    }).join('');
    return page('Conectar loja', create + (storeCards ? '<h2>Minhas lojas</h2>' + storeCards : ''));
  }
  const greeting = name ? '<p class="welcome">Olá, ' + escape(name) + '.</p>' : '';
  const ordersPage = url.pathname === '/conta/pedidos';
  const destination = ordersPage ? '/conta/pedidos' : '/conta';
  const controls = (select = '') => '<section class="summary-controls"><div class="summary-toolbar">' + greeting +
    '<a class="start-link" href="' + escape(url.pathname + url.search) + '">Atualizar dados</a></div>' + select + '</section>';
  const setup = '<div class="setup"><p>Cadastre uma loja para começar a acompanhar seus Pix e vendas.</p>' +
    '<a class="start-link" href="/conta/lojas">Conectar loja</a> <a class="secondary-link" href="/conta/meta">Conectar Meta</a></div>';
  if (!stores.length) return page(ordersPage ? 'Pedidos' : 'Resumo', controls() + (ordersPage ? setup : overview(null, setup)));
  const selected = storeId || stores[0].id;
  if (!stores.some(store => store.id === selected)) return page('Loja não encontrada', '<a href="/conta">Voltar ao resumo</a>', 404);
  const report = await installationRequest(env, user, '/sales?store=' + encodeURIComponent(selected));
  if (!report.ok) return page('Vendas indisponíveis', '<p>Tente novamente em alguns instantes.</p>', report.status);
  const { paid, gross, net, estimatedNet, orders } = await report.json();
  const select = '<form method="get" action="' + destination + '"><label>Loja<select name="store">' + stores.map(store =>
    '<option value="' + escape(store.id) + '"' + (store.id === selected ? ' selected' : '') + '>' + escape(store.name) + '</option>').join('') +
    '</select></label><button>Consultar loja</button></form>';
  const body = orders.length ? '<div class="table-wrap"><table><thead><tr><th>Pedido</th><th>Status</th><th>Valor</th><th>ID UTM</th></tr></thead><tbody>' +
    orders.map(order => '<tr><td>' + escape(order.id) + '</td><td>' + escape(states[order.status]) + '</td><td>' + money.format(order.amount / 100) +
      '</td><td>' + escape(order.campaignId || 'Origem desconhecida') + '</td></tr>').join('') + '</tbody></table></div>' :
    '<p>Aguardando os primeiros pedidos desta loja.</p>';
  return page(ordersPage ? 'Pedidos' : 'Resumo', controls(select) +
    (ordersPage ? body : overview({ paid, gross, net, estimatedNet })));
}
