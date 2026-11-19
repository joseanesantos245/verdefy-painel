/**
 * Painel de Performance para Infoprodutos
 */

// State
let currentPeriod = '1'; // Default: 1 Dia (Hoje)
let currentStatus = 'all';
let currentSearch = '';
let currentPage = 0;
let currentDailyMetric = 'revenue';
let currentDailyData = [];
let currentSaleStatus = 'all';
let currentSaleSearch = '';
let currentSalesPage = 0;
let currentCampaignId = 'all';
let currentCampaignName = '';
let currentProductId = 'all';
let customDateFrom = '';
let customDateTo = '';
const salesPageSize = 25;
let salesSearchTimer = null;
const pageSize = 50;
let searchDebounceTimer = null;

// Helpers
const $ = id => document.getElementById(id);
const formatMoney = cents => (Number(cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function escapeHtml(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatDate(isoStr) {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    return d.toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return isoStr;
  }
}

function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return escapeHtml(isoStr);
  return date.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function cleanPhoneDigits(phone) {
  if (!phone) return '';
  return String(phone).replace(/\D/g, '');
}

// Status Badges (Pago verde, Aguardando amarelo, Recusado vermelho)
function renderStatusBadge(type, status) {
  const normType = String(type || '').toLowerCase();
  const normStatus = String(status || '').toUpperCase();

  if (normType === 'payment_paid' || normType === 'purchase_approved' || normStatus === 'PAGO' || normStatus === 'PAID' || normStatus === 'APPROVED') {
    return `<span class="badge badge-green">Pago</span>`;
  }
  if (normType === 'payment_pending' || normType === 'pix_gerado' || normType === 'boleto_gerado' || normStatus === 'AGUARDANDO' || normStatus === 'PENDENTE' || normStatus === 'PENDING' || normStatus === 'WAITING_PAYMENT' || normStatus === 'PIX_GERADO' || normStatus === 'BOLETO_GERADO') {
    return `<span class="badge badge-yellow">Aguardando</span>`;
  }
  if (normType === 'refund' || normType === 'payment_refunded' || normStatus === 'REFUNDED' || normStatus === 'REEMBOLSADO') {
    return `<span class="badge badge-outline">Reembolsado</span>`;
  }
  if (normType === 'chargeback' || normStatus === 'CHARGEBACK') {
    return `<span class="badge badge-red">Chargeback</span>`;
  }
  if (normType === 'payment_refused' || normType === 'purchase_refused' || normStatus === 'RECUSADO' || normStatus === 'REFUSED' || normStatus === 'CANCELED' || normStatus === 'EXPIRED') {
    return `<span class="badge badge-red">Recusado</span>`;
  }
  if (normType === 'lead' || normStatus === 'LEAD') {
    return `<span class="badge badge-outline">Lead</span>`;
  }
  if (normType === 'checkout_started' || normStatus === 'CHECKOUT') {
    return `<span class="badge badge-blue">Checkout</span>`;
  }
  return `<span class="badge badge-outline">${escapeHtml(status || normType)}</span>`;
}

function populateCampaignSelector(campaigns) {
  const select = $('campaign-select');
  if (!select) return;
  const current = currentCampaignId;
  const options = ['<option value="all">Todas as campanhas</option>', ...(campaigns || []).map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name || 'Campanha sem nome')}</option>`)];
  select.innerHTML = options.join('');
  if (current !== 'all' && (campaigns || []).some(c => String(c.id) === current)) select.value = current;
  else { currentCampaignId = 'all'; currentCampaignName = ''; select.value = 'all'; }
  currentCampaignName = select.value === 'all' ? '' : select.options[select.selectedIndex]?.text || '';
}

function applyCampaignSelection(sourceData) {
  if (currentCampaignId === 'all') return sourceData;
  const selected = (sourceData.meta?.campaigns_list || []).find(c => String(c.id) === currentCampaignId);
  if (!selected) return sourceData;
  const norm = value => String(value || '').trim().toLowerCase();
  const campaignRows = (sourceData.campaigns || []).filter(row => norm(row.utm_campaign) === norm(selected.name));
  const sum = field => campaignRows.reduce((total, row) => total + Number(row[field] || 0), 0);
  const kpis = {
    ...(sourceData.kpis || {}),
    paid_count: sum('paid'), paid_cents: sum('paid_cents'),
    pending_count: sum('pending'), pending_cents: null,
    checkout_count: sum('checkouts'),
    visits_count: Number(selected.landing_page_views || sum('visits')),
    refunded_count: null, refunded_cents: null, refused_count: null
  };
  return {
    ...sourceData,
    kpis,
    campaigns: campaignRows,
    meta: { ...sourceData.meta, spend_cents: Number(selected.spend_cents || 0), landing_page_views: Number(selected.landing_page_views || 0), campaigns_list: [selected] }
  };
}

function renderCampaignFunnel(campaigns, utmRows, summaryKpis = {}) {
  const list = $('campaign-funnel-stages');
  if (!list) return;
  const selectedCampaign = currentCampaignId === 'all' ? null : (campaigns || [])[0];
  const name = selectedCampaign ? (selectedCampaign.name || 'Campanha selecionada') : 'Visão geral da conta';
  if ($('campaign-funnel-name')) $('campaign-funnel-name').textContent = name;

  const norm = value => String(value || '').trim().toLowerCase();
  const matchingRows = selectedCampaign
    ? (utmRows || []).filter(row => norm(row.utm_campaign) === norm(selectedCampaign.name))
    : (utmRows || []);
  const sum = field => matchingRows.reduce((total, row) => total + Number(row[field] || 0), 0);
  let clicks = (campaigns || []).reduce((total, campaign) => total + Number(campaign.clicks || 0), 0);
  let pageViews = (campaigns || []).reduce((total, campaign) => total + Number(campaign.landing_page_views || 0), 0) || sum('visits');
  let checkouts = currentCampaignId === 'all' ? Number(summaryKpis.checkout_count || sum('checkouts')) : sum('checkouts');
  let pending = currentCampaignId === 'all' ? Number(summaryKpis.pending_count || sum('pending')) : sum('pending');
  let paid = currentCampaignId === 'all' ? Number(summaryKpis.paid_count || sum('paid')) : sum('paid');
  const hasRealData = clicks + pageViews + checkouts + pending + paid > 0;
  if (!hasRealData) {
    clicks = 10000;
    pageViews = 7510;
    checkouts = 3550;
    pending = 2652;
    paid = 955;
    if ($('campaign-funnel-name')) $('campaign-funnel-name').textContent = 'Exemplo ilustrativo · Todas as campanhas';
  } else if ($('campaign-funnel-name')) {
    $('campaign-funnel-name').textContent = name;
  }
  const stages = [
    { label: 'Cliques', fullLabel: 'Cliques no link', value: clicks, rate: !hasRealData ? '100%' : clicks > 0 ? '100%' : '—', color: '#486bea' },
    { label: 'Vis. página', fullLabel: 'Visualizações da página', value: pageViews, rate: !hasRealData ? '75,1%' : clicks > 0 ? `${(pageViews / clicks * 100).toFixed(1).replace('.', ',')}%` : '—', color: '#6666d9' },
    { label: 'I. Checkout', fullLabel: 'Checkouts iniciados', value: checkouts, rate: !hasRealData ? '35,5%' : clicks > 0 ? `${(checkouts / clicks * 100).toFixed(1).replace('.', ',')}%` : '—', color: '#9659ca' },
    { label: 'Vendas aprovadas', fullLabel: 'Vendas aprovadas', value: paid, rate: !hasRealData ? '26,9%' : checkouts > 0 ? `${(paid / checkouts * 100).toFixed(1).replace('.', ',')}%` : '—', color: '#28a88b' }
  ];
  const points = stages.map((stage, index) => ({
    x: (index + 0.5) * 500 / stages.length,
    y: 190 - Math.min(100, Math.max(0, parseFloat(stage.rate.replace(',', '.')) || 0)) * 1.3
  }));
  let curve = `M 0 ${points[0].y} L ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1], point = points[i];
    const middle = (previous.x + point.x) / 2;
    curve += ` C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }
  curve += ` L 500 ${points[points.length - 1].y}`;
  list.innerHTML = `<svg class="campaign-funnel-wave" viewBox="0 0 500 230" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="funnel-gradient"><stop offset="0%" stop-color="#1769ff"/><stop offset="40%" stop-color="#6554e8"/><stop offset="75%" stop-color="#b54cc6"/><stop offset="100%" stop-color="#db3b98"/></linearGradient></defs>
    <path d="${curve} L 500 230 L 0 230 Z" fill="url(#funnel-gradient)" opacity=".85"/>
    <path d="${curve}" fill="none" stroke="#c1acff" stroke-opacity=".65" stroke-width="1.5"/>
  </svg>` + stages.map((stage, index) => {
    const base = index < 3 ? 'cliques no link' : 'checkouts iniciados';
    return `<div class="campaign-funnel-stage" title="${stage.fullLabel}: ${stage.value.toLocaleString('pt-BR')} · ${stage.rate} dos ${base}">
      <span class="campaign-funnel-stage-label">${stage.label}</span>
      <strong class="campaign-funnel-stage-value">${stage.value.toLocaleString('pt-BR')}</strong>
      <span class="campaign-funnel-stage-rate">${stage.rate}</span>
    </div>`;
  }).join('');

  const note = !hasRealData
    ? 'Dados de exemplo para visualizar o funil; não representam resultados reais.'
    : selectedCampaign && !matchingRows.length
    ? 'Atribuição de vendas pendente: a UTM de campanha precisa corresponder ao nome desta campanha.'
    : 'Cliques, visitas e I. Checkout: % dos cliques. Vendas aprovadas: % dos checkouts iniciados. A curva acompanha esses percentuais.';
  if ($('campaign-funnel-note')) $('campaign-funnel-note').textContent = note;
}

let summaryController;
let summaryRequestId = 0;
// 1. Load Summary & KPIs
async function loadSummary() {
  const requestId = ++summaryRequestId;
  summaryController?.abort();
  summaryController = new AbortController();
  const signal = summaryController.signal;
  try {
    const summaryParams = new URLSearchParams({ days: currentPeriod });
    if (currentProductId !== 'all') summaryParams.set('product_id', currentProductId);
    if (customDateFrom && customDateTo && customDateFrom <= customDateTo) { summaryParams.set('from', customDateFrom); summaryParams.set('to', customDateTo); }
    const res = await fetch(`/api/summary?${summaryParams.toString()}`, { cache: 'no-store', signal });
    if (res.status === 401) {
      if ($('login-overlay')) $('login-overlay').style.display = 'flex';
      return;
    }
    if (!res.ok) throw new Error('Falha ao obter resumo.');
    const sourceData = await res.json();
    if (requestId !== summaryRequestId) return false;
    const accountName = sourceData.meta?.account_name || sourceData.meta?.ad_account_name || sourceData.meta?.account?.name;
    if ($('header-account-select')) $('header-account-select').title = accountName || 'Selecione uma conta de anúncios';
    populateCampaignSelector(sourceData.meta?.campaigns_list || []);
    const data = applyCampaignSelection(sourceData);
    const kpis = data.kpis || {};
    renderCampaignFunnel(data.meta?.campaigns_list || [], data.campaigns || [], data.kpis || {});

    // 1. Receita e Vendas Aprovadas
    const paidCents = Number(kpis.paid_cents || 0);
    const paidCount = Number(kpis.paid_count || 0);
    const spendKnown = data.meta?.spend_cents !== null && data.meta?.spend_cents !== undefined;
    const metaSpendCents = spendKnown ? Number(data.meta.spend_cents || 0) : 0;
    if ($('kpi-approved-count')) $('kpi-approved-count').textContent = paidCount.toLocaleString('pt-BR');
    
    // Faturamento (Total das vendas brutas)
    if ($('kpi-revenue')) $('kpi-revenue').textContent = formatMoney(paidCents);
    if ($('kpi-paid-count')) $('kpi-paid-count').textContent = paidCount > 0 ? `${paidCount} aprovadas` : 'Total bruto';

    // Vendas Realizadas (Apenas a quantidade de vendas)
    if ($('kpi-sales-count')) $('kpi-sales-count').textContent = paidCount.toLocaleString('pt-BR');
    if ($('kpi-ticket')) $('kpi-ticket').textContent = '';

    // 2. Gastos com anúncios (Meta Ads)
    if ($('kpi-spend')) $('kpi-spend').textContent = spendKnown ? formatMoney(metaSpendCents) : '—';
    const spendNote = $('kpi-spend-note');
    if (spendNote) {
      if (data.meta?.error) {
        spendNote.textContent = '⚠️ Token Meta expirado';
        spendNote.style.color = '#ef4444';
        spendNote.style.fontWeight = '600';
        spendNote.title = 'Erro Meta API: ' + data.meta.error;
      } else {
        spendNote.textContent = 'Sincronizado via Meta API';
        spendNote.style.color = '';
        spendNote.style.fontWeight = '';
        spendNote.title = '';
      }
    }

    // Vendas pendentes
    const pendingCents = currentCampaignId === 'all' ? Number(kpis.pending_cents || 0) : null;
    const pendingCount = Number(kpis.pending_count || 0);
    if ($('kpi-pending-revenue')) $('kpi-pending-revenue').textContent = pendingCents === null ? '—' : formatMoney(pendingCents);
    if ($('kpi-pending-count')) $('kpi-pending-count').textContent = `${pendingCount.toLocaleString('pt-BR')} pedidos aguardando${pendingCents === null ? ' · valor sem atribuição por campanha' : ''}`;
    // Lucro após mídia: o valor recebido da Cakto já é líquido das taxas do checkout.
    const profitCents = paidCents - metaSpendCents;
    const marginPct = spendKnown && paidCents > 0 ? (profitCents / paidCents) * 100 : null;
    if ($('kpi-margin')) $('kpi-margin').textContent = marginPct === null ? '—' : `${marginPct.toFixed(1).replace('.', ',')}%`;
    const profitEl = $('kpi-profit');
    const profitNote = $('kpi-profit-note');
    if (profitEl) {
      if (!spendKnown) {
        profitEl.textContent = '—';
        profitEl.className = 'kpi-value';
        if (profitNote) profitNote.textContent = 'Gasto Meta ainda sem atribuição por produto';
      } else if (profitCents > 0) {
        profitEl.textContent = '+ ' + formatMoney(profitCents);
        profitEl.className = 'kpi-value text-green';
        if (profitNote) profitNote.textContent = 'Após taxas Cakto e anúncios';
      } else if (profitCents < 0) {
        profitEl.textContent = '- ' + formatMoney(Math.abs(profitCents));
        profitEl.className = 'kpi-value text-red';
        if (profitNote) profitNote.textContent = 'Após taxas Cakto e anúncios';
      } else {
        profitEl.textContent = 'R$ 0,00';
        profitEl.className = 'kpi-value';
        if (profitNote) profitNote.textContent = 'Faturamento líquido menos anúncios';
      }
    }

    // ROAS usa faturamento líquido Cakto / anúncios. ROI usa lucro / anúncios.
    const roasCard = $('kpi-card-roas');
    const roasEl = $('kpi-roas');
    const roasSub = $('kpi-roas-sub');
    const roas = spendKnown && metaSpendCents > 0 ? paidCents / metaSpendCents : null;
    if (roasEl) roasEl.textContent = roas === null ? '—' : `${roas.toFixed(2).replace('.', ',')}x`;
    if (roasCard) {
      roasCard.classList.remove('roi-card-green', 'roi-card-red', 'roi-card-neutral');
      if (roas === null) roasCard.classList.add('roi-card-neutral');
      else roasCard.classList.add(roas >= 1 ? 'roi-card-green' : 'roi-card-red');
    }
    if (roasSub) roasSub.textContent = roas === null ? 'Sem gasto em anúncios no período' : 'Faturamento líquido ÷ anúncios';

    const roiCard = $('kpi-card-roi');
    const roiEl = $('kpi-roi');
    const roiSub = $('kpi-roi-sub');
    const roiPct = spendKnown && metaSpendCents > 0 ? (profitCents / metaSpendCents) * 100 : null;
    if (roiEl) roiEl.textContent = roiPct === null ? '—' : `${roiPct.toFixed(1).replace('.', ',')}%`;
    if (roiCard) {
      roiCard.classList.remove('roi-card-green', 'roi-card-red', 'roi-card-neutral');
      roiCard.classList.add(roiPct === null ? 'roi-card-neutral' : roiPct >= 0 ? 'roi-card-green' : 'roi-card-red');
    }
    if (roiSub) roiSub.textContent = roiPct === null ? 'Lucro ÷ gasto em anúncios' : `Lucro de ${formatMoney(profitCents)} sobre anúncios`;

    // Chargeback
    const chargebackCount = Number(kpis.chargeback_count || 0);
    const chargebackRate = paidCount > 0 ? ((chargebackCount / paidCount) * 100).toFixed(1) : '0.0';
    if ($('kpi-chargeback')) $('kpi-chargeback').textContent = `${chargebackRate}%`;

    // Checkouts & Visitas
    const checkoutsCount = Number(kpis.checkout_count || 0);
    const metaVisits = Number(data.meta?.landing_page_views || 0);
    const dbVisits = Number(kpis.visits_count || 0);
    const visitsCount = Math.max(metaVisits, dbVisits);
    const checkoutRate = checkoutsCount > 0 ? ((paidCount / checkoutsCount) * 100).toFixed(1) : 0;
    if ($('kpi-checkout-rate')) $('kpi-checkout-rate').textContent = `Conv: ${checkoutRate}%`;

    if ($('summary-sales-count')) $('summary-sales-count').textContent = paidCount.toLocaleString('pt-BR');
    renderSourceBreakdown(data.campaigns || [], paidCount);

    // Funil de aquisição (Anúncio -> Página de vendas -> Checkout)
    let totalClicks = 0;
    for (const c of (data.meta?.campaigns_list || [])) {
      totalClicks += Number(c.clicks || 0);
    }

    $('funnel-clicks').textContent = totalClicks.toLocaleString('pt-BR');
    $('funnel-visits').textContent = visitsCount.toLocaleString('pt-BR');
    $('funnel-checkouts').textContent = checkoutsCount.toLocaleString('pt-BR');

    // Funnel Percentages & Bars
    const maxFunnel = Math.max(totalClicks, visitsCount, 1);
    if (totalClicks > 0) {
      const visitPct = Math.min(100, Math.round((visitsCount / totalClicks) * 100));
      $('funnel-bar-visits').style.width = `${visitPct}%`;
      $('funnel-pct-visits').textContent = `${visitPct}% dos cliques`;
    } else {
      $('funnel-bar-visits').style.width = visitsCount > 0 ? '100%' : '0%';
      $('funnel-pct-visits').textContent = visitsCount > 0 ? '100% (direto)' : '0% retenção';
    }

    const checkoutPct = visitsCount > 0 ? ((checkoutsCount / visitsCount) * 100).toFixed(1) : (checkoutsCount > 0 ? '100' : '0');
    const checkoutBarPct = visitsCount > 0 ? (checkoutsCount / visitsCount) * 100 : (checkoutsCount > 0 ? 100 : 0);
    $('funnel-bar-checkouts').style.width = `${Math.min(100, Math.max(checkoutsCount ? 5 : 0, checkoutBarPct))}%`;
    $('funnel-pct-checkouts').textContent = `${checkoutPct}% das visitas`;


    // Render Meta Campaigns Tab (Meta Ads Manager Style)
    renderMetaCampaigns(data.meta?.campaigns_list || [], data.campaigns || [], visitsCount, checkoutsCount);

    // Render Campaigns Table with Meta Spend
    renderCampaigns(data.campaigns || [], data.meta?.campaigns || {});

    // Render the dashboard's daily performance chart.
    currentDailyData = data.daily || [];
    renderDailyPerformance(currentDailyData, currentDailyMetric, currentCampaignId !== 'all');
    renderChart(currentDailyData);

    // Update sync time
    $('sync-time').textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateLabel = $('ads-date-label');
    if (dateLabel) {
      const periodLabel = { '1': 'Hoje', yesterday: 'Ontem', '7': 'Últimos 7 dias', '30': 'Últimos 30 dias', all: 'Todo o período' }[currentPeriod] || 'Período selecionado';
      dateLabel.textContent = `${periodLabel} · ${new Date().toLocaleDateString('pt-BR')}`;
    }
  } catch (err) {
    if (err.name === 'AbortError') return false;
    console.error('Erro ao carregar resumo:', err);
    return false;
  }
  return true;
}

// Render Meta Campaigns Tab Table (Meta Ads Manager Style)
function renderMetaCampaigns(campaignsList, utmCampaigns, totalVisits = 0, totalCheckouts = 0) {
  const tbody = $('meta-campaigns-tbody');
  if (!tbody) return;

  const badgeCount = $('ads-selected-count');
  if (badgeCount) badgeCount.textContent = campaignsList.length.toLocaleString('pt-BR');
  const footCount = $('ads-foot-count');
  if (footCount) footCount.textContent = campaignsList.length;

  if (!campaignsList.length) {
    tbody.innerHTML = '<tr><td colspan="20" class="table-empty">Nenhuma campanha encontrada no Meta Ads para esta conta.</td></tr>';
    return;
  }

  // Create lookup of sales by campaign name / id
  const salesMap = {};
  for (const utm of utmCampaigns) {
    const key = (utm.utm_campaign || '').toLowerCase().trim();
    if (key) {
      salesMap[key] = {
        paid: Number(utm.paid || 0),
        paidCents: Number(utm.paid_cents || 0),
        visits: Number(utm.visits || 0),
        checkouts: Number(utm.checkouts || 0)
      };
    }
  }

  let totalSpendCents = 0;
  let totalPaidCount = 0;
  let totalPaidCents = 0;
  let totalReach = 0;
  let totalImpressions = 0;
  let totalClicks = 0;
  let totalPageVisits = 0;
  let totalCheckoutsCount = 0;

  tbody.innerHTML = campaignsList.map(c => {
    const name = c.name || 'Sem Nome';
    const cid = c.id || '';
    const isActive = c.status === 'ACTIVE';
    const statusLabel = isActive ? 'Ativa' : c.status === 'PAUSED' ? 'Pausada' : (c.status || 'Indisponível');
    const statusBadge = `<span class="delivery-status ${isActive ? 'is-active' : ''}"><span></span>${escapeHtml(statusLabel)}</span>`;

    const spendCents = Number(c.spend_cents || 0);
    totalSpendCents += spendCents;

    const key = name.toLowerCase().trim();
    const sales = salesMap[key] || { paid: 0, paidCents: 0, visits: 0, checkouts: 0 };
    const paidCount = sales.paid;
    const paidCents = sales.paidCents;
    totalPaidCount += paidCount;
    totalPaidCents += paidCents;

    const visits = Number(c.landing_page_views || sales.visits || 0);
    const checkouts = sales.checkouts;
    totalPageVisits += visits;
    totalCheckoutsCount += checkouts;

    // Resultados (Compras no site)
    const resultsStr = paidCount > 0
      ? `<strong class="text-green">${paidCount.toLocaleString('pt-BR')}</strong><br><small style="font-size:0.65rem; color:var(--text-muted);">Compra no site</small>`
      : `<span style="color:var(--text-muted);">—<br><small style="font-size:0.65rem;">Compra no site</small></span>`;

    // Custo por resultado (CPA)
    const cpa = (spendCents > 0 && paidCount > 0)
      ? `${formatMoney(spendCents / paidCount)}<br><small style="font-size:0.65rem; color:var(--text-muted);">Por compra</small>`
      : `<span style="color:var(--text-muted);">—<br><small style="font-size:0.65rem;">Por compra</small></span>`;

    // ROAS por Campanha
    let roasHtml = `<span style="color:var(--text-muted);">—</span>`;
    if (spendCents > 0) {
      const campRoas = paidCents / spendCents;
      if (campRoas >= 1.0) {
        roasHtml = `<strong class="text-green">+ ${campRoas.toFixed(2)}x</strong>`;
      } else {
        roasHtml = `<strong class="text-red">- ${campRoas.toFixed(2)}x</strong>`;
      }
    } else if (paidCents > 0) {
      roasHtml = `<strong class="text-green">+ ∞</strong>`;
    }

    // Lucro por Campanha
    const profitCents = paidCents - spendCents;
    let profitHtml = `<span style="color:var(--text-muted);">R$ 0,00</span>`;
    if (profitCents > 0) {
      profitHtml = `<strong class="text-green">+ ${formatMoney(profitCents)}</strong>`;
    } else if (profitCents < 0) {
      profitHtml = `<strong class="text-red">- ${formatMoney(Math.abs(profitCents))}</strong>`;
    }

    const reach = Number(c.reach || 0);
    const impressions = Number(c.impressions || 0);
    const clicks = Number(c.clicks || 0);
    const freq = Number(c.frequency || 1);
    totalReach += reach;
    totalImpressions += impressions;
    totalClicks += clicks;

    const cpcStr = clicks > 0 && spendCents > 0 ? formatMoney(Math.round(spendCents / clicks)) : '—';
    const cpmStr = impressions > 0 && spendCents > 0 ? formatMoney(Math.round((spendCents / impressions) * 1000)) : '—';
    const ctrStr = impressions > 0 && clicks > 0 ? ((clicks / impressions) * 100).toFixed(2) + '%' : '—';
    const budgetCents = Number(c.daily_budget || c.lifetime_budget || 0);
    const budgetLabel = budgetCents > 0 ? `${formatMoney(budgetCents)}${c.daily_budget ? '/dia' : ' total'}` : '—';
    const connectRate = clicks > 0 ? `${((visits / clicks) * 100).toFixed(1)}%` : '—';
    const pageConversion = visits > 0 ? `${((checkouts / visits) * 100).toFixed(1)}%` : '—';
    const checkoutConversion = checkouts > 0 ? `${((paidCount / checkouts) * 100).toFixed(1)}%` : '—';
    const funnelConversion = clicks > 0 ? `${((paidCount / clicks) * 100).toFixed(2)}%` : '—';
    const roiPercent = spendCents > 0 ? ((paidCents - spendCents) / spendCents) * 100 : null;
    const roiText = roiPercent === null ? '—' : `${roiPercent > 0 ? '+' : ''}${roiPercent.toFixed(1)}%`;
    const editUrl = `https://adsmanager.facebook.com/adsmanager/manage/campaigns?selected_campaign_ids=${encodeURIComponent(cid)}`;

    return `
      <tr>
        <td>
          <a class="ads-campaign-link" href="${editUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)} <span aria-hidden="true">↗</span></a>
          <div style="font-family:var(--font-mono); font-size:0.65rem; color:var(--text-muted);">ID: ${escapeHtml(cid)}</div>
        </td>
        <td>${statusBadge}</td>
        <td>${budgetLabel}</td>
        <td><strong style="color:#FFFFFF;">${formatMoney(spendCents)}</strong></td>
        <td>${resultsStr}</td>
        <td>${cpa}</td>
        <td>${roiPercent === null ? '<span class="metric-unavailable">—</span>' : `<strong class="${roiPercent >= 0 ? 'text-green' : 'text-red'}">${roiText}</strong>`}</td>
        <td><strong style="color:#FFFFFF;">${paidCents > 0 ? formatMoney(paidCents) : '—'}</strong></td>
        <td>${reach > 0 ? reach.toLocaleString('pt-BR') : '—'}</td>
        <td>${impressions > 0 ? impressions.toLocaleString('pt-BR') : '—'}</td>
        <td>${cpmStr}</td>
        <td>${ctrStr}</td>
        <td>${clicks.toLocaleString('pt-BR')}</td>
        <td>${cpcStr}</td>
        <td>${connectRate}</td>
        <td>${visits > 0 ? visits.toLocaleString('pt-BR') : '0'}</td>
        <td>${pageConversion}</td>
        <td>${checkouts > 0 ? checkouts.toLocaleString('pt-BR') : '0'}</td>
        <td>${checkoutConversion}</td>
        <td>${funnelConversion}</td>
      </tr>
    `;
  }).join('');

  // Update Footer Summary
  if ($('ads-foot-spend')) $('ads-foot-spend').innerHTML = `<strong>${formatMoney(totalSpendCents)}</strong>`;
  if ($('ads-foot-results')) $('ads-foot-results').innerHTML = totalPaidCount > 0 ? `<strong>${totalPaidCount} Compra no site</strong>` : '<strong>—</strong>';
  if ($('ads-foot-cpa')) $('ads-foot-cpa').innerHTML = (totalSpendCents > 0 && totalPaidCount > 0) ? `<strong>${formatMoney(totalSpendCents / totalPaidCount)}</strong>` : '<strong>—</strong>';
  if ($('ads-foot-roas')) {
    if (totalSpendCents > 0) {
      const overallRoas = (totalPaidCents / totalSpendCents);
      $('ads-foot-roas').innerHTML = overallRoas >= 1.0 ? `<strong class="text-green">+ ${overallRoas.toFixed(2)}x</strong>` : `<strong class="text-red">- ${overallRoas.toFixed(2)}x</strong>`;
    } else {
      $('ads-foot-roas').innerHTML = '<strong>—</strong>';
    }
  }
  const totalProfitCents = totalPaidCents - totalSpendCents;
  if ($('ads-foot-profit')) {
    if (totalProfitCents > 0) $('ads-foot-profit').innerHTML = `<strong class="text-green">+ ${formatMoney(totalProfitCents)}</strong>`;
    else if (totalProfitCents < 0) $('ads-foot-profit').innerHTML = `<strong class="text-red">- ${formatMoney(Math.abs(totalProfitCents))}</strong>`;
    else $('ads-foot-profit').innerHTML = `<strong>${formatMoney(0)}</strong>`;
  }
  if ($('ads-foot-reach')) $('ads-foot-reach').innerHTML = `<strong>${totalReach > 0 ? totalReach.toLocaleString('pt-BR') : '—'}</strong>`;
  if ($('ads-foot-impressions')) $('ads-foot-impressions').innerHTML = `<strong>${totalImpressions > 0 ? totalImpressions.toLocaleString('pt-BR') : '—'}</strong>`;
  if ($('ads-foot-clicks')) $('ads-foot-clicks').innerHTML = `<strong>${totalClicks.toLocaleString('pt-BR')}</strong>`;
  if ($('ads-foot-visits')) $('ads-foot-visits').innerHTML = `<strong>${(totalPageVisits || totalVisits).toLocaleString('pt-BR')}</strong>`;
  if ($('ads-foot-checkouts')) $('ads-foot-checkouts').innerHTML = `<strong>${(totalCheckoutsCount || totalCheckouts).toLocaleString('pt-BR')}</strong>`;
  if ($('ads-foot-cpc')) {
    const avgCpc = totalClicks > 0 && totalSpendCents > 0 ? formatMoney(Math.round(totalSpendCents / totalClicks)) : '—';
    $('ads-foot-cpc').innerHTML = `<strong>${avgCpc}</strong>`;
  }
  if ($('ads-foot-ctr')) {
    const avgCtr = totalImpressions > 0 && totalClicks > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) + '%' : '0,00%';
    $('ads-foot-ctr').innerHTML = `<strong>${avgCtr}</strong>`;
  }
}

function renderSourceBreakdown(campaigns, totalPaid) {
  const list = $('summary-source-list');
  if (!list) return;

  const bySource = new Map();
  for (const item of campaigns) {
    const source = item.utm_source || 'Direto / sem UTM';
    const current = bySource.get(source) || { sales: 0, revenue: 0 };
    current.sales += Number(item.paid || 0);
    current.revenue += Number(item.paid_cents || 0);
    bySource.set(source, current);
  }

  const rows = [...bySource.entries()]
    .filter(([, value]) => value.sales > 0)
    .sort((a, b) => b[1].sales - a[1].sales)
    .slice(0, 5);

  if (!rows.length) {
    list.innerHTML = '<p class="summary-empty">Nenhuma venda atribuída no período.</p>';
    return;
  }

  list.innerHTML = rows.map(([source, value]) => {
    const share = totalPaid > 0 ? (value.sales / totalPaid) * 100 : 0;
    return `<div class="source-summary-row">
      <span class="source-summary-name" title="${escapeHtml(source)}">${escapeHtml(source)}</span>
      <span class="source-summary-sales">${value.sales.toLocaleString('pt-BR')}</span>
      <span class="source-summary-share">${share.toFixed(1).replace('.', ',')}%</span>
      <span class="source-summary-revenue">${formatMoney(value.revenue)}</span>
    </div>`;
  }).join('');
}

// Render Campaigns Table (Monochrome)
function renderCampaigns(campaigns) {
  const tbody = $('campaigns-tbody');
  if (!campaigns.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="table-empty">Nenhuma campanha registrada no período selecionado.</td></tr>';
    return;
  }

  tbody.innerHTML = campaigns.map(c => {
    const source = c.utm_source || 'Direto / Orgânico';
    const campaign = c.utm_campaign || '—';
    const medium = c.utm_medium || '—';
    const visits = Number(c.visits || 0);
    const checkouts = Number(c.checkouts || 0);
    const paid = Number(c.paid || 0);
    const paidCents = Number(c.paid_cents || 0);
    const convRate = visits > 0 ? ((paid / visits) * 100).toFixed(1) + '%' : (checkouts > 0 ? ((paid / checkouts) * 100).toFixed(1) + '%' : '—');

    return `
      <tr>
        <td><strong>${escapeHtml(source)}</strong></td>
        <td>${escapeHtml(campaign)}</td>
        <td>${escapeHtml(medium)}</td>
        <td>${visits.toLocaleString('pt-BR')}</td>
        <td>${checkouts.toLocaleString('pt-BR')}</td>
        <td><strong>${paid.toLocaleString('pt-BR')}</strong></td>
        <td>${convRate}</td>
        <td><strong style="color:#FFFFFF;">${formatMoney(paidCents)}</strong></td>
      </tr>
    `;
  }).join('');
}

// Render Daily Chart (Monochrome B&W)
function renderChart(dailyData) {
  const chartEl = $('activity-chart');
  if (!dailyData.length) {
    chartEl.innerHTML = '<p class="table-empty" style="width:100%;">Nenhuma atividade registrada no período.</p>';
    return;
  }

  // Aggregate by day
  const daysMap = new Map();
  for (const item of dailyData) {
    const day = item.event_day;
    const entry = daysMap.get(day) || { paid: 0, pending: 0, other: 0, total: 0 };
    const cnt = Number(item.count || 0);
    if (item.event_type === 'payment_paid') entry.paid += cnt;
    else if (item.event_type === 'payment_pending') entry.pending += cnt;
    else entry.other += cnt;
    entry.total += cnt;
    daysMap.set(day, entry);
  }

  const sortedDays = [...daysMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
  const maxTotal = Math.max(1, ...sortedDays.map(([, e]) => e.total));

  chartEl.innerHTML = sortedDays.map(([day, e]) => {
    const paidHeight = Math.max(e.paid ? 4 : 0, Math.round((e.paid / maxTotal) * 140));
    const pendingHeight = Math.max(e.pending ? 4 : 0, Math.round((e.pending / maxTotal) * 140));
    const otherHeight = Math.max(e.other ? 4 : 0, Math.round((e.other / maxTotal) * 140));

    const dayLabel = day.slice(5).replace('-', '/');
    return `
      <div class="bar-col" title="${day}: ${e.paid} pagos, ${e.pending} pendentes, ${e.other} outros">
        <div class="bar-stack">
          ${otherHeight > 0 ? `<div class="bar-segment bar-other" style="height:${otherHeight}px"></div>` : ''}
          ${pendingHeight > 0 ? `<div class="bar-segment bar-pending" style="height:${pendingHeight}px"></div>` : ''}
          ${paidHeight > 0 ? `<div class="bar-segment bar-paid" style="height:${paidHeight}px"></div>` : ''}
        </div>
        <span class="bar-date">${dayLabel}</span>
      </div>
    `;
  }).join('');
}

function renderDailyPerformance(dailyData, metric, campaignScoped = false) {
  const chart = $('daily-performance-chart');
  const totalEl = $('daily-performance-total');
  const captionEl = $('daily-performance-caption');
  if (!chart || !totalEl || !captionEl) return;

  if (campaignScoped) {
    totalEl.textContent = '—';
    captionEl.textContent = 'histórico diário por campanha indisponível';
    chart.innerHTML = '<p class="daily-chart-empty">A análise diária individual precisa da atribuição por campanha na API.</p>';
    return;
  }

  const labels = {
    revenue: 'faturamento no período',
    sales: 'vendas aprovadas no período',
    views: 'visualizações no período',
    conversion: 'conversão de visualização para venda'
  };
  captionEl.textContent = labels[metric] || labels.revenue;

  const byDay = new Map();
  for (const item of dailyData) {
    const day = item.event_day;
    if (!day) continue;
    const value = byDay.get(day) || { revenue: 0, sales: 0, views: 0 };
    const count = Number(item.count || 0);
    if (item.event_type === 'payment_paid') {
      value.sales += count;
      value.revenue += Number(item.total_cents || 0);
    } else if (item.event_type === 'visit') {
      value.views += count;
    }
    byDay.set(day, value);
  }

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
  if (!days.length) days = [[todayKey, { revenue: 0, sales: 0, views: 0 }]];

  const allSales = days.reduce((sum, [, value]) => sum + value.sales, 0);
  const allViews = days.reduce((sum, [, value]) => sum + value.views, 0);
  const allRevenue = days.reduce((sum, [, value]) => sum + value.revenue, 0);
  const totals = { revenue: allRevenue, sales: allSales, views: allViews, conversion: allViews > 0 ? (allSales / allViews) * 100 : 0 };
  const total = totals[metric] ?? totals.revenue;

  if (metric === 'revenue') totalEl.textContent = formatMoney(total);
  else if (metric === 'conversion') totalEl.textContent = `${total.toFixed(1).replace('.', ',')}%`;
  else totalEl.textContent = Math.round(total).toLocaleString('pt-BR');

  const points = days.map(([day, value]) => ({
    day,
    value: metric === 'conversion' ? (value.views > 0 ? (value.sales / value.views) * 100 : 0) : value[metric]
  }));
  const width = 1000;
  const height = 270;
  const left = 62;
  const right = 18;
  const top = 16;
  const bottom = 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(0, ...points.map(point => point.value));
  const scaleMax = metric === 'revenue' ? (maxValue > 0 ? Math.ceil(maxValue / 10000) * 10000 : 200) : (maxValue > 0 ? Math.ceil(maxValue * 1.15) : 2);
  const xFor = index => points.length === 1 ? left + plotWidth / 2 : left + (index / (points.length - 1)) * plotWidth;
  const yFor = value => top + plotHeight - (value / scaleMax) * plotHeight;

  const grid = Array.from({ length: 6 }, (_, index) => {
    const value = scaleMax * (1 - index / 5);
    const y = top + (plotHeight / 5) * index;
    let label = value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    if (metric === 'revenue') label = `R$ ${(value / 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
    else if (metric === 'conversion') label += '%';
    return `<g><line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" class="daily-grid-line"/><text x="${left - 10}" y="${y + 4}" text-anchor="end" class="daily-axis-label">${label}</text></g>`;
  }).join('');

  const linePoints = points.map((point, index) => `${xFor(index)},${yFor(point.value)}`).join(' ');
  const areaPath = `M ${xFor(0)} ${top + plotHeight} L ${points.map((point, index) => `${xFor(index)} ${yFor(point.value)}`).join(' L ')} L ${xFor(points.length - 1)} ${top + plotHeight} Z`;
  const shownLabels = points.map((point, index) => ({ point, index })).filter(({ index }) => index === 0 || index === points.length - 1 || index % Math.ceil(points.length / 5) === 0);
  const xLabels = shownLabels.map(({ point, index }) => `<text x="${xFor(index)}" y="${height - 8}" text-anchor="middle" class="daily-axis-label">${point.day.slice(8, 10)}/${point.day.slice(5, 7)}</text>`).join('');
  const circles = points.map((point, index) => `<circle cx="${xFor(index)}" cy="${yFor(point.value)}" r="3.5" class="daily-point"><title>${point.day}: ${metric === 'revenue' ? formatMoney(point.value) : metric === 'conversion' ? `${point.value.toFixed(1)}%` : point.value.toLocaleString('pt-BR')}</title></circle>`).join('');

  chart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    ${grid}
    <path d="${areaPath}" class="daily-area"/>
    <polyline points="${linePoints}" class="daily-line"/>
    ${circles}${xLabels}
  </svg>`;
}

// 2. Load Leads Table
async function loadLeads(resetPage = false) {
  if (resetPage) currentPage = 0;
  const tbody = $('leads-tbody');

  try {
    const offset = currentPage * pageSize;
    const url = `/api/leads?days=${encodeURIComponent(currentPeriod)}&status=${encodeURIComponent(currentStatus)}&search=${encodeURIComponent(currentSearch)}&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (res.status === 401) {
      if ($('login-overlay')) $('login-overlay').style.display = 'flex';
      return;
    }
    if (!res.ok) throw new Error('Falha ao carregar leads.');
    const data = await res.json();
    const leads = data.leads || [];
    const total = Number(data.total || 0);

    $('leads-tab-count').textContent = total.toLocaleString('pt-BR');
    $('pag-total').textContent = total.toLocaleString('pt-BR');
    const showingCount = leads.length ? (offset + 1) + ' - ' + (offset + leads.length) : '0';
    $('pag-showing').textContent = showingCount;
    $('pag-page').textContent = `Página ${currentPage + 1}`;
    $('pag-prev').disabled = currentPage === 0;
    $('pag-next').disabled = offset + leads.length >= total;

    if (!leads.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="table-empty">Nenhum evento de compra registrado para os filtros selecionados.</td></tr>';
      return;
    }

    tbody.innerHTML = leads.map(item => {
      const amountCents = Number(item.amount_cents || 0);
      const valorStr = amountCents > 0 ? formatMoney(amountCents) : '—';
      const source = [item.utm_source, item.utm_campaign].filter(Boolean).join(' • ') || 'Direto';

      return `
        <tr>
          <td><span style="font-family:var(--font-mono); font-size:0.75rem;">${formatDate(item.received_at)}</span></td>
          <td><strong>${escapeHtml(item.event_type || 'Evento')}</strong></td>
          <td>${renderStatusBadge(item.event_type, item.status)}</td>
          <td><strong style="color:${amountCents > 0 ? '#FFFFFF' : 'var(--text-muted)'}">${valorStr}</strong></td>
          <td>
            <span class="badge badge-outline" style="font-size:0.625rem;" title="${escapeHtml(item.utm_content || '')}">
              ${escapeHtml(source)}
            </span>
          </td>
          <td><span class="transaction-id">${escapeHtml(item.transaction_id || '—')}</span></td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Erro ao carregar lista de leads:', err);
    tbody.innerHTML = '<tr><td colspan="6" class="table-empty" style="color:#A1A1AA;">Erro ao consultar os eventos no banco Cloudflare D1.</td></tr>';
  }
}

async function loadSalesEvents(resetPage = false) {
  if (resetPage) currentSalesPage = 0;
  const tbody = $('sales-events-tbody');
  if (!tbody) return;

  try {
    const selectedSearch = currentCampaignId === 'all' ? currentSaleSearch : currentCampaignName;
    const isPixPending = currentSaleStatus === 'pix_pending';
    const statuses = currentSaleStatus === 'all' || isPixPending
      ? ['payment_paid', 'payment_pending', 'payment_refused', 'REFUNDED', 'CHARGEBACK']
      : [currentSaleStatus];
    const fetchStatusEvents = async status => {
      const collected = [];
      let offset = 0;
      let total = 0;
      do {
        const params = new URLSearchParams({ days: currentPeriod, status, search: selectedSearch, limit: '200', offset: String(offset) });
        if (currentProductId !== 'all') params.set('product_id', currentProductId);
        if (customDateFrom && customDateTo && customDateFrom <= customDateTo) { params.set('from', customDateFrom); params.set('to', customDateTo); }
        const response = await fetch(`/api/leads?${params.toString()}`, { cache: 'no-store' });
        if (response.status === 401) {
          if ($('login-overlay')) $('login-overlay').style.display = 'flex';
          return collected;
        }
        if (!response.ok) throw new Error('Falha ao carregar vendas.');
        const data = await response.json();
        const page = data.leads || [];
        collected.push(...page);
        total = Number(data.total || 0);
        offset += page.length;
        if (!page.length) break;
      } while (offset < total);
      return collected;
    };
    const batches = await Promise.all(statuses.map(fetchStatusEvents));
    const unique = new Map();
    for (const item of batches.flat()) {
      const key = item.event_hash || item.id || `${item.transaction_id || ''}:${item.event_type || ''}:${item.received_at || ''}`;
      unique.set(key, item);
    }
    const allSales = [...unique.values()]
      .filter(item => !isPixPending || (String(item.event_type || '').toLowerCase() === 'payment_pending' && /pix/i.test(String(item.payment_method || item.payment_type || item.method || item.status || ''))))
      .sort((a, b) => String(b.received_at || '').localeCompare(String(a.received_at || '')));
    const total = allSales.length;
    const offset = currentSalesPage * salesPageSize;
    const sales = allSales.slice(offset, offset + salesPageSize);
    $('sales-pag-total').textContent = total.toLocaleString('pt-BR');
    $('sales-pag-showing').textContent = sales.length ? `${offset + 1}–${offset + sales.length}` : '0';
    $('sales-pag-page').textContent = `Página ${currentSalesPage + 1}`;
    $('sales-pag-prev').disabled = currentSalesPage === 0;
    $('sales-pag-next').disabled = offset + sales.length >= total;

    if (!sales.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="table-empty">${isPixPending ? 'Nenhum Pix aguardando pagamento encontrado.' : 'Nenhuma venda encontrada para este filtro e período.'}</td></tr>`;
      return;
    }

    tbody.innerHTML = sales.map(item => {
      const product = typeof item.product === 'string' ? item.product : item.product?.name;
      const productName = item.product_name || item.offer_name || product || '—';
      const adName = item.utm_content || item.ad_name || item.utm_campaign || 'Sem UTM de anúncio';
      const utmDetails = [item.utm_source, item.utm_medium, item.utm_campaign].filter(Boolean).join(' · ');
      const paymentMethod = item.payment_method || item.payment_type || item.method || '—';
      const amountCents = Number(item.net_amount_cents ?? item.amount_cents ?? 0);
      const saleValue = amountCents > 0 ? formatMoney(amountCents) : '—';
      const phone = cleanPhoneDigits(item.customer_phone || item.phone || '');
      const whatsappPhone = phone.length === 10 || phone.length === 11 ? `55${phone}` : phone;
      const customerName = String(item.customer_name || item.name || '').trim().split(/\s+/)[0] || 'tudo bem';
      const message = `Bom dia ${customerName}, sou da equipe do produto ${productName}, vi aqui que gerou o pix e não finalizou o pagamento, teve alguma dúvida ou problema de pagamento?`;
      const whatsappUrl = whatsappPhone.length >= 12 ? `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}` : '';

      return `<tr>
        <td><span class="sales-date-time">${formatDateTime(item.received_at)}</span></td>
        <td><strong>${escapeHtml(productName)}</strong></td>
        <td><strong class="sale-ad-name">${escapeHtml(adName)}</strong><small class="sale-utm-details">${escapeHtml(utmDetails || 'UTM não informada')}</small></td>
        <td>${renderStatusBadge(item.event_type, item.status)}</td>
        <td>${escapeHtml(paymentMethod)}</td>
        <td><span class="transaction-id">${escapeHtml(item.transaction_id || '—')}</span></td>
        <td><strong>${saleValue}</strong></td>
        <td>${String(item.event_type || '').toLowerCase() === 'payment_pending' && /pix/i.test(String(paymentMethod || item.status || '')) && whatsappUrl ? `<a class="recover-sale-button" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Recuperar venda</a>` : '—'}</td>
      </tr>`;
    }).join('');
  } catch (error) {
    console.error('Erro ao carregar vendas:', error);
    tbody.innerHTML = '<tr><td colspan="8" class="table-empty">Não foi possível carregar as vendas agora.</td></tr>';
  }
}

async function refreshMetaConnection(options = {}) {
  const statusEl = $('meta-connection-status');
  const select = $('meta-account-select');
  const saveButton = $('btn-meta-account-save');
  const connectButton = $('btn-meta-connect');
  if (!statusEl || !select) return;
  if (!options.preserveStatus) statusEl.textContent = 'Verificando conexão com a Meta…';
  try {
    const response = await fetch('/api/meta/status', { cache: 'no-store' });
    if (response.status === 401) { statusEl.textContent = 'Entre no painel para configurar a conexão.'; return; }
    if (!response.ok) throw new Error('Falha ao consultar as contas.');
    const data = await response.json();
    const accounts = Array.isArray(data.accounts) ? data.accounts : [];
    select.innerHTML = accounts.length
      ? accounts.map(account => `<option value="${escapeHtml(account.account_id)}">${escapeHtml(account.name || account.account_id)}${account.currency ? ` · ${escapeHtml(account.currency)}` : ''}</option>`).join('')
      : '<option value="">Nenhuma conta de anúncios conectada</option>';
    select.disabled = !accounts.length;
    if (saveButton) saveButton.disabled = !accounts.length;
    if (accounts.some(account => account.account_id === data.selected_account_id)) select.value = data.selected_account_id;
    const headerSelect = $('header-account-select');
    if (headerSelect) {
      headerSelect.innerHTML = select.innerHTML;
      headerSelect.value = select.value;
      headerSelect.disabled = !accounts.length;
    }
    if (connectButton) connectButton.textContent = data.connected ? 'Reconectar Meta' : 'Conectar conta Meta';
    const connectionStatus = data.connected
      ? (accounts.length ? `${accounts.length} conta(s) de anúncios disponível(is).` : 'Conectado, mas nenhuma conta de anúncios foi liberada nessa configuração.')
      : 'Meta ainda não conectada.';
    if (!options.preserveStatus) statusEl.textContent = connectionStatus;
  } catch {
    statusEl.textContent = 'Não foi possível consultar a conexão Meta agora.';
  }
}

async function saveMetaAccountSelection() {
  const select = $('meta-account-select');
  const statusEl = $('meta-connection-status');
  const button = $('btn-meta-account-save');
  if (!select?.value || !button) return;
  button.disabled = true;
  const headerSelect = $('header-account-select');
  if (headerSelect) headerSelect.disabled = true;
  try {
    const response = await fetch('/api/meta/account', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account_id: select.value })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Não foi possível selecionar a conta.');
    if (headerSelect) { headerSelect.value = data.selected_account_id; headerSelect.title = data.account_name || data.selected_account_id; }
    currentCampaignId = 'all';
    currentCampaignName = '';
    if (statusEl) statusEl.textContent = 'Conta selecionada. Atualizando os dados…';
    button.textContent = 'Atualizando…';
    const updated = await loadSummary();
    if (!updated) throw new Error('Conta salva, mas os dados não carregaram. Clique em Atualizar para tentar novamente.');
    if (statusEl) statusEl.textContent = 'Conta selecionada e painel atualizado.';
    $('modal-integration').style.display = 'none';
  } catch (error) {
    if (statusEl) statusEl.textContent = error.message || 'Não foi possível selecionar a conta.';
    $('modal-integration').style.display = 'flex';
    await refreshMetaConnection({ preserveStatus: true });
  } finally {
    button.disabled = false;
    button.textContent = 'Selecionar conta';
    if (headerSelect) headerSelect.disabled = false;
  }
}

// 3. Setup Events & Interactions
function setupEvents() {
  refreshMetaConnection();
  $('header-account-select')?.addEventListener('change', async event => {
    $('meta-account-select').value = event.target.value;
    await saveMetaAccountSelection();
  });
  const productSelect = $('product-select');
  productSelect?.addEventListener('change', event => {
    currentProductId = event.target.value;
    loadSummary();
    loadSalesEvents(true);
  });
  (async () => {
    try {
      const response = await fetch('/api/cakto/products', { cache: 'no-store' });
      if (!response.ok || !productSelect) return;
      const { products = [] } = await response.json();
      productSelect.innerHTML = '<option value="all">Todos os produtos</option>' + products.map(product => `<option value="${escapeHtml(product.product_id)}">${escapeHtml(product.product_name || 'Produto sem nome')}</option>`).join('');
    } catch (error) { console.error('Não foi possível carregar os produtos:', error); }
  })();

  $('campaign-select').addEventListener('change', event => {
    currentCampaignId = event.target.value;
    currentCampaignName = event.target.selectedOptions[0]?.text || '';
    const search = $('sales-search');
    currentSaleSearch = '';
    search.value = '';
    search.disabled = currentCampaignId !== 'all';
    search.placeholder = currentCampaignId === 'all' ? 'Buscar produto, anúncio, UTM ou ID da venda' : 'Vendas filtradas pela campanha selecionada';
    $('sales-search-clear').style.display = 'none';
    loadSummary();
    loadSalesEvents(true);
  });

  document.querySelectorAll('.daily-metric-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.daily-metric-tab').forEach(item => item.classList.toggle('active', item === tab));
      currentDailyMetric = tab.dataset.dailyMetric;
      renderDailyPerformance(currentDailyData, currentDailyMetric, currentCampaignId !== 'all');
    });
  });

  // Quick Period Pills (1 Dia, 7 Dias, 30 Dias, Todos)
  document.querySelectorAll('.period-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.period-pill').forEach(p => p.classList.toggle('active', p.dataset.period === pill.dataset.period));
      currentPeriod = pill.dataset.period;
      customDateFrom = customDateTo = '';
      if (currentPeriod === 'yesterday') {
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        const yesterday = new Date(today + 'T12:00:00Z');
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);
        customDateFrom = customDateTo = yesterday.toISOString().slice(0, 10);
      }
      $('date-from').value = customDateFrom;
      $('date-to').value = customDateTo;
      loadSummary();
      loadSalesEvents(true);
    });
  });

  $('apply-date-range')?.addEventListener('click', () => {
    const from = $('date-from').value;
    const to = $('date-to').value;
    if (!from || !to || from > to) {
      $('date-to').setCustomValidity('Informe um intervalo válido, com data inicial e final.');
      $('date-to').reportValidity();
      $('date-to').setCustomValidity('');
      return;
    }
    customDateFrom = from;
    customDateTo = to;
    document.querySelectorAll('.period-pill').forEach(p => p.classList.remove('active'));
    loadSummary();
    loadSalesEvents(true);
  });

  // Refresh button
  $('btn-refresh').addEventListener('click', () => {
    const icon = $('btn-refresh').querySelector('.refresh-icon');
    if (icon) icon.style.animation = 'spin 0.6s linear';
    loadSummary();
    loadSalesEvents(false);
    setTimeout(() => { if (icon) icon.style.animation = ''; }, 600);
  });

  document.querySelectorAll('.sales-status-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.sales-status-tab').forEach(item => item.classList.toggle('active', item === tab));
      currentSaleStatus = tab.dataset.saleStatus;
      loadSalesEvents(true);
    });
  });

  $('sales-search').addEventListener('input', event => {
    currentSaleSearch = event.target.value.trim();
    $('sales-search-clear').style.display = currentSaleSearch ? 'block' : 'none';
    clearTimeout(salesSearchTimer);
    salesSearchTimer = setTimeout(() => loadSalesEvents(true), 300);
  });

  $('sales-search-clear').addEventListener('click', () => {
    $('sales-search').value = '';
    currentSaleSearch = '';
    $('sales-search-clear').style.display = 'none';
    loadSalesEvents(true);
  });

  $('sales-pag-prev').addEventListener('click', () => {
    if (currentSalesPage > 0) { currentSalesPage--; loadSalesEvents(false); }
  });
  $('sales-pag-next').addEventListener('click', () => {
    currentSalesPage++;
    loadSalesEvents(false);
  });

  // Search input with debounce
  $('lead-search').addEventListener('input', e => {
    currentSearch = e.target.value.trim();
    $('search-clear').style.display = currentSearch ? 'block' : 'none';
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      loadLeads(true);
    }, 300);
  });

  $('search-clear').addEventListener('click', () => {
    $('lead-search').value = '';
    currentSearch = '';
    $('search-clear').style.display = 'none';
    loadLeads(true);
  });

  // Status Filter Buttons
  document.querySelectorAll('.status-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.status-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentStatus = btn.dataset.status;
      loadLeads(true);
    });
  });

  // Tab switching (Meta Ads Manager tabs and sub-tabs)
  document.querySelectorAll('.ads-tab-btn, .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ads-tab-btn, .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const target = $(btn.dataset.tab);
      if (target) target.classList.add('active');
      const container = $('ads-manager-container');
      if (container && btn.dataset.group) container.dataset.activeGroup = btn.dataset.group;
    });
  });

  // Pagination
  $('pag-prev').addEventListener('click', () => {
    if (currentPage > 0) {
      currentPage--;
      loadLeads(false);
    }
  });

  $('pag-next').addEventListener('click', () => {
    currentPage++;
    loadLeads(false);
  });

  // Exporta somente métricas e identificadores, sem dados pessoais do comprador.
  $('btn-export').addEventListener('click', async () => {
    const button = $('btn-export');
    button.disabled = true;
    try {
      const allEvents = [];
      let offset = 0;
      let total = 0;
      do {
        const res = await fetch(`/api/leads?days=${encodeURIComponent(currentPeriod)}&status=all&limit=200&offset=${offset}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Não foi possível exportar os eventos.');
        const data = await res.json();
        const events = data.leads || [];
        allEvents.push(...events);
        total = Number(data.total || 0);
        offset += events.length;
        if (!events.length) break;
      } while (offset < total);

      const columns = ['Data / Hora', 'Evento', 'Status', 'Valor (R$)', 'UTM Source', 'UTM Campaign', 'UTM Medium', 'ID da venda'];
      const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
      const rows = allEvents.map(item => [
        formatDate(item.received_at), item.event_type, item.status,
        (Number(item.amount_cents || 0) / 100).toFixed(2).replace('.', ','),
        item.utm_source, item.utm_campaign, item.utm_medium, item.transaction_id
      ].map(quote).join(';'));
      const blob = new Blob(['\uFEFF' + [columns.map(quote).join(';'), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `eventos_cakto_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (err) {
      console.error('Erro ao exportar eventos:', err);
      alert('Não foi possível exportar os eventos agora.');
    } finally {
      button.disabled = false;
    }
  });

  // Integration Modal
  const modal = $('modal-integration');
  $('btn-integration').addEventListener('click', () => {
    const webhookUrl = window.location.origin + '/api/events';
    $('webhook-url-input').value = webhookUrl;
    modal.style.display = 'flex';
    refreshMetaConnection();
  });

  $('modal-close').addEventListener('click', () => { modal.style.display = 'none'; });
  $('modal-ok').addEventListener('click', () => { modal.style.display = 'none'; });

  modal.addEventListener('click', e => {
    if (e.target === modal) modal.style.display = 'none';
  });

  // Copy Webhook
  $('btn-copy-webhook').addEventListener('click', () => {
    const input = $('webhook-url-input');
    input.select();
    navigator.clipboard.writeText(input.value);
    $('btn-copy-webhook').textContent = 'Copiado!';
    setTimeout(() => { $('btn-copy-webhook').textContent = 'Copiar URL'; }, 2000);
  });

  const metaAccountSave = $('btn-meta-account-save');
  if (metaAccountSave) metaAccountSave.addEventListener('click', saveMetaAccountSelection);

  const oauthResult = new URLSearchParams(window.location.search).get('meta');
  if (oauthResult) {
    $('webhook-url-input').value = window.location.origin + '/api/events';
    modal.style.display = 'flex';
    const messages = {
      connected: 'Meta conectada. Confira a conta de anúncios abaixo.',
      no_ad_accounts: 'A Meta autorizou o app, mas não liberou nenhuma conta de anúncios.',
      cancelled: 'A conexão com a Meta foi cancelada.',
      invalid_state: 'Não foi possível validar o retorno da Meta. Tente conectar novamente.',
      server_not_configured: 'A conexão ainda não está pronta no servidor. Faltam segredos de configuração.',
      exchange_failed: 'A Meta não aceitou o código de autorização. Tente conectar novamente.',
      accounts_failed: 'Não foi possível listar as contas autorizadas. Confira as permissões da configuração.',
      connection_failed: 'A conexão com a Meta falhou. Tente novamente ou confira a configuração do servidor.'
    };
    if ($('meta-connection-status')) $('meta-connection-status').textContent = messages[oauthResult] || 'Retorno da conexão Meta recebido.';
    history.replaceState({}, '', window.location.pathname + window.location.hash);
    refreshMetaConnection({ preserveStatus: true });
  }

  // Login Form
  const loginForm = $('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = $('login-password').value;
      const errorEl = $('login-error');
      const submitBtn = $('btn-submit-login');
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>Verificando...</span>';
      if (errorEl) errorEl.style.display = 'none';

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          $('login-overlay').style.display = 'none';
          loadSummary();
          loadSalesEvents(true);
        } else {
          if (errorEl) {
            errorEl.textContent = data.error || 'Senha incorreta.';
            errorEl.style.display = 'block';
          }
        }
      } catch {
        if (errorEl) {
          errorEl.textContent = 'Erro de conexão. Tente novamente.';
          errorEl.style.display = 'block';
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>Entrar no Painel</span>';
      }
    });
  }

  // Logout Button
  const btnLogout = $('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      $('login-overlay').style.display = 'flex';
      $('login-password').value = '';
    });
  }
}

// Auth Check
async function checkAuthStatus() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.authenticated) {
      if ($('login-overlay')) $('login-overlay').style.display = 'none';
      return true;
    } else {
      if ($('login-overlay')) $('login-overlay').style.display = 'flex';
      return false;
    }
  } catch {
    return false;
  }
}

// Init
window.addEventListener('DOMContentLoaded', async () => {
  setupEvents();
  const isAuth = await checkAuthStatus();
  if (isAuth) {
    loadSummary();
    loadSalesEvents(true);
  }

  // Auto-refresh em tempo real a cada 15 segundos (se autenticado)
  setInterval(() => {
    if (!$('login-overlay') || $('login-overlay').style.display === 'none') {
      loadSummary();
      loadSalesEvents(false);
    }
  }, 15000);

  // Atualiza imediatamente quando a aba voltar a ficar visível
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!$('login-overlay') || $('login-overlay').style.display === 'none')) {
      loadSummary();
      loadSalesEvents(false);
    }
  });
});
