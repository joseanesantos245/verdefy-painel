// Catalogo consultado na interface da referencia em 06/11/2026. Fontes ausentes nunca viram zero.
const entry = (id, label, group, kind = 'number', field = id, note = '') => ({ id, label, group, kind, field, note });
export const metrics = [
    entry('revenue', 'Faturamento Bruto', 'Geral', 'money', 'revenue', 'Vendas pagas confirmadas no período.'),
    entry('spend', 'Gastos com anúncios', 'Geral', 'money', 'spend', 'Gasto Meta convertido para reais; cotação indicada nos filtros.'),
    entry('roas', 'ROAS', 'Geral', 'ratio', 'roas', '1 = empate. Com retorno: faturamento bruto ÷ gasto em anúncios. Abaixo do empate: −(gasto ÷ faturamento bruto), quantas vezes o gasto passou do faturamento. Ex.: gasto R$ 55 e bruto R$ 89,90 → 1,63; gasto R$ 276 e bruto R$ 89,90 → −3,07; sem venda → —.'),
    entry('profit', 'Lucro', 'Geral', 'money', 'profit', 'Líquido − anúncios − imposto Meta configurado.'),
  entry('realProfit', 'Lucro real', 'Geral', 'money', 'realProfit', 'Lucro − despesas da operação (tela Despesas). Aparece com todas as campanhas e produtos; com filtro fica —.'),
  entry('expenses', 'Despesas', 'Geral', 'money', 'expenses', 'Despesas da operação no período: mensais rateadas por dia + avulsas.'),
    entry('net', 'Faturamento Líquido', 'Geral', 'money', 'net', 'Bruto menos taxas do gateway. Estimativa quando não há líquido real.'),
    entry('products', 'Vendas / Produto', 'Geral', 'chart'), entry('pendingRevenue', 'Vendas Pendentes', 'Geral', 'money', 'pendingRevenue', 'Valor de pedidos aguardando pagamento, gerados no período.'),
    entry('roi', 'ROI', 'Geral', 'ratio', 'roi', '1 = empate. Gastos totais = anúncios + imposto Meta + custos. Com lucro: líquido ÷ gastos totais. Com prejuízo: −(gastos totais ÷ líquido), ou seja, quantas vezes o gasto passou do que entrou. Ex.: gastos R$ 61,60 e líquido R$ 89,00 → 1,44; gastos R$ 288,19 e líquido R$ 89,90 → −3,21; sem venda → —.'), entry('margin', 'Margem de Lucro', 'Geral', 'percent', 'margin', 'Lucro ÷ faturamento líquido.'),
    entry('refundRevenue', 'Vendas Reembolsadas', 'Geral', 'money'), entry('chargebacks', 'Vendas chargeback', 'Geral', 'unavailable', '', 'A origem ainda não informa chargebacks separadamente.'),
    entry('returns', 'Vendas devolvidas', 'Geral', 'unavailable', '', 'A origem ainda não informa devoluções separadamente de estornos.'),
    entry('refundRate', 'Taxa de Reembolso', 'Geral', 'percent'), entry('chargebackRate', 'Chargeback', 'Geral', 'unavailable', '', 'Requer os eventos de chargeback da plataforma de pagamento.'),
    entry('arpu', 'ARPU', 'Geral', 'unavailable', '', 'Requer identificador estável de cliente; os recebimentos atuais não armazenam essa identidade.'),
    entry('productCost', 'Custos de Produto', 'Geral', 'unavailable', '', 'Custos de produtos ainda não cadastrados.'),
    entry('payments', 'Vendas / Pagamento', 'Geral', 'unavailable', '', 'O contrato atual não informa o meio de pagamento por pedido.'),
    entry('productRevenue', 'Faturamento / Produto', 'Geral', 'unavailable', '', 'Requer valor de cada item; o total do pedido não é rateado entre produtos.'),
    entry('sources', 'Vendas / Fonte', 'Geral', 'chart'), entry('src', 'Vendas / Src', 'Geral', 'unavailable', '', 'O parâmetro src ainda não é enviado pela loja.'),
    entry('placement', 'Vendas / Posicionamento', 'Geral', 'unavailable', '', 'O posicionamento do anúncio ainda não é enviado nos pedidos.'),
    entry('approval', 'Taxa de Aprovação', 'Geral', 'percent'), entry('additionalSpend', 'Gastos adicionais', 'Geral', 'unavailable', '', 'Despesas adicionais ainda não cadastradas.'),
    entry('cpa', 'CPA', 'Geral', 'money'), entry('leads', 'Leads', 'Geral', 'number'),
    entry('country', 'Vendas / País', 'Gráficos Avançados', 'unavailable', '', 'O contrato atual não informa o país de cada pedido.'),
    entry('hours', 'Vendas / Horário', 'Gráficos Avançados', 'chart'), entry('profitHours', 'Lucro / Horário', 'Gráficos Avançados', 'chart', 'profitHours', 'Pagamentos e gastos Meta por hora, no fuso America/Fortaleza. Inclui imposto Meta configurado.'),
    entry('weekdays', 'Vendas / Dia', 'Gráficos Avançados', 'chart'), entry('funnel', 'Funil de Conversão', 'Gráficos Avançados', 'funnel'),
    entry('hourlyComparison', 'Faturamento x Investimento x Lucro por Hora', 'Gráficos Avançados', 'unavailable', '', 'Requer o gasto Meta por hora para comparar com o faturamento.'),
    entry('incomeTax', 'Imposto', 'Impostos', 'unavailable', '', 'Imposto sobre faturamento não configurado.'), entry('tax', 'Imposto Meta Ads', 'Impostos', 'money', 'tax', 'Imposto configurado sobre gastos em anúncios.'),
    entry('totalTax', 'Imposto Total', 'Impostos', 'money', 'tax', 'Somente imposto Meta configurado configurado; outros impostos não incluídos.'), entry('fees', 'Taxas', 'Impostos', 'money', 'fees', 'Taxas reais ou estimadas conforme configuração do gateway.'),
    entry('conversations', 'Conversas', 'WhatsApp', 'number'), entry('costConversation', 'Custo por Conversa', 'WhatsApp', 'money'), entry('costLead', 'Custo por Lead', 'WhatsApp', 'money'),
    ...['MRR', 'ARR', 'ARPU (Recorrência)', 'Taxa de Churn', 'Take Rate de Plano', 'Assinantes Ativos'].map((label, i) => entry('recurring' + i, label, 'Métricas de recorrência', 'unavailable', '', 'A loja não envia contratos e ciclos de assinatura; métrica disponível para configuração futura.')),
    entry('paid', 'Vendas aprovadas', 'Operação'), entry('pix', 'Vendas iniciadas', 'Operação'), entry('refused', 'Pedidos recusados', 'Operação')
];
export const defaultLayout = [...['revenue', 'spend', 'roi', 'profit', 'realProfit', 'expenses', 'net', 'pendingRevenue', 'margin', 'paid'].map(id => ({ id, size: 1 })), { id: 'funnel', size: 2 }, ...['tax', 'fees', 'approval', 'refused', 'refundRevenue'].map(id => ({ id, size: 1 }))];
export function normalizeLayout(value) { if (!Array.isArray(value)) return defaultLayout.map(x => ({ ...x })); const seen = new Set(); return value.filter(x => x && metrics.some(m => m.id === x.id) && !seen.has(x.id) && seen.add(x.id)).slice(0, metrics.length).map(x => ({ id: x.id, size: [1, 2, 3, 4].includes(x.size) ? x.size : 1, ...(Number.isInteger(x.rows) && x.rows >= 1 && x.rows <= 8 ? { rows: Math.max(x.id === 'funnel' || metrics.find(m => m.id === x.id)?.kind === 'chart' ? 2 : 1, x.rows) } : {}), ...(Number.isFinite(x.width) && x.width >= 100 && x.width <= 4000 ? { width: x.width } : {}), ...(Number.isFinite(x.height) && x.height >= 100 && x.height <= 1600 ? { height: x.height } : {}), ...(Number.isFinite(x.x) && Number.isFinite(x.y) && x.x >= 0 && x.x <= 4000 && x.y >= 0 && x.y <= 40000 ? { x: Math.round(x.x * 100) / 100, y: Math.round(x.y * 100) / 100 } : {}) })); }
export function dashboardValues(data) {
    const s = data.stats, rows = data.orders.filter(o => o.paidInPeriod !== false), count = rows.length, paid = rows.filter(o => o.payment_status === 'PAID');
    const leadAliases = ['lead', 'offsite_conversion.fb_pixel_lead', 'onsite_conversion.lead_grouped'];
    const conversationAliases = ['onsite_conversion.messaging_conversation_started_7d', 'onsite_conversion.total_messaging_connection'];
    const sumAliases = (names) => (data.metricInsights || []).reduce((total, r) => total + Number(names.map(n => r.actions?.find(a => a.action_type === n)).find(Boolean)?.value || 0), 0);
    const leads = data.meta.available ? sumAliases(leadAliases) : null, conversations = data.meta.available ? sumAliases(conversationAliases) : null;
    return { ...s, cpa: s.paid && s.spend != null ? s.spend / s.paid : null, approval: count ? s.paid / count : null, refundRate: count ? s.refunded / count : null, leads, conversations, costLead: leads && s.spend != null ? s.spend / leads : null, costConversation: conversations && s.spend != null ? s.spend / conversations : null, paidOrders: paid };
}
export function chartRows(id, paid) {
    const map = new Map(), week = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const add = (key, value = 1) => map.set(key, (map.get(key) || 0) + value);
    for (const o of paid) { const t = o.paid_at || o.created_at, d = new Date(t - 10800000); if (id === 'products') { for (const i of o.items || []) add(i.title || 'Produto sem nome', Number(i.quantity) || 1); } else if (id === 'sources') add((o.attribution?.last || o.attribution?.first)?.utm_source || 'Sem origem'); else if (id === 'hours') add(String(d.getUTCHours()).padStart(2, '0') + 'h'); else if (id === 'weekdays') add(week[d.getUTCDay()]); }
    if (id === 'hours') return Array.from({ length: 24 }, (_, h) => [String(h).padStart(2, '0') + 'h', map.get(String(h).padStart(2, '0') + 'h') || 0]);
    if (id === 'weekdays') return week.map(k => [k, map.get(k) || 0]);
    return [...map].sort((a, b) => b[1] - a[1]);
}

export function resizeWidget(item, columns, rows, maxColumns = 4) {
    const minRows = item.id === 'funnel' || metrics.find(m => m.id === item.id)?.kind === 'chart' ? 2 : 1;
    return { ...item, size: Math.max(1, Math.min(maxColumns, Math.round(columns))), rows: Math.max(minRows, Math.min(8, Math.round(rows))) };
}
