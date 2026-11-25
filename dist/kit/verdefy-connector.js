// Conector de vendas Verdefy — copie este arquivo para o servidor da loja (Cloudflare Workers, Node 18+, Deno ou Bun).
// Sem dependências. Use somente no SERVIDOR, depois que o gateway confirmar o evento: o token não pode ir para o navegador.
//
//   import { createVerdefy } from './verdefy-connector.js';
//   const verdefy = createVerdefy({ token: env.VERDEFY_TOKEN });
//   await verdefy.venda(pedido, 'pago');        // 'pix_gerado' | 'pago' | 'expirado' | 'reembolsado'
//
// pedido = {
//   id: 'PED-123',                      // ID único do pedido na loja (letras, números, - e _)
//   valor: 97.9,                        // total em reais (ou valorCentavos: 9790)
//   gateway: 'masterfy',                // nome do gateway (opcional)
//   criadoEm, pagoEm, reembolsadoEm,    // datas ISO ou Date (pagoEm obrigatório em 'pago')
//   itens: [{ id: 'escova', nome: 'Escova Modeladora', quantidade: 1 }],   // id = ID fixo do produto
//   cliente: { email, telefone, nome, cidade, uf, cep },                    // vão só como SHA-256
//   rastreio: <Verdefy.checkoutData() enviado pelo checkout junto do pedido>,
//   ip, navegador                       // IP e User-Agent da requisição do checkout
// }
const ENDPOINT = 'https://verdefy.loja-oficial.workers.dev/v1/sales';
const STATUS = { pix_gerado: 'pending', pendente: 'pending', pending: 'pending', pago: 'paid', paid: 'paid', expirado: 'expired', expired: 'expired', reembolsado: 'refunded', refunded: 'refunded' };
const KEYS = ['utm_id', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'verdefy_pixel'];

const iso = (v) => { if (v == null || v === '') return null; const d = v instanceof Date ? v : new Date(v); return Number.isFinite(d.getTime()) ? d.toISOString() : null; };
const plain = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
async function sha256(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Normalização exigida pela Meta antes do hash. Nada é enviado em texto puro.
export async function hashCliente(cliente = {}) {
  const words = plain(cliente.nome).replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const digits = String(cliente.telefone || '').replace(/\D/g, '');
  const email = plain(cliente.email).trim();
  const cep = String(cliente.cep || '').replace(/\D/g, '');
  const uf = plain(cliente.uf).trim();
  const fields = {
    em: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email) ? email : '',
    ph: digits.length === 10 || digits.length === 11 ? '55' + digits : digits.startsWith('55') && digits.length >= 12 ? digits : '',
    fn: words[0] || '',
    ln: words.length > 1 ? words[words.length - 1] : '',
    ct: plain(cliente.cidade).replace(/[^a-z]/g, ''),
    st: /^[a-z]{2}$/.test(uf) ? uf : '',
    zp: cep.length === 8 ? cep : '',
    country: 'br',
    external_id: cliente.id ? String(cliente.id).trim().toLowerCase() : '',
  };
  const out = {};
  for (const [key, value] of Object.entries(fields)) if (value) out[key] = await sha256(value);
  return out;
}

export async function montarVenda(pedido, etapa) {
  const status = STATUS[etapa];
  if (!status) throw Error('Etapa inválida: use pix_gerado, pago, expirado ou reembolsado.');
  const id = String(pedido?.id ?? '');
  if (!/^[-\w]{1,100}$/.test(id)) throw Error('pedido.id deve ter de 1 a 100 letras, números, - ou _.');
  const amount = Number.isSafeInteger(pedido.valorCentavos) ? pedido.valorCentavos : Math.round(Number(pedido.valor) * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw Error('Informe valor (reais) ou valorCentavos maior que zero.');
  const r = pedido.rastreio || {};
  const consent = ['granted', 'denied'].includes(r.consent) ? r.consent : 'unset';
  const denied = consent === 'denied';
  const user = denied ? null : await hashCliente(pedido.cliente || {});
  const createdAt = iso(pedido.criadoEm) || iso(pedido.pagoEm) || new Date().toISOString();
  const body = {
    orderId: id, status, confirmedByProvider: true, currency: 'BRL', amount,
    netAmount: Number.isSafeInteger(pedido.liquidoCentavos) ? pedido.liquidoCentavos : null,
    gateway: String(pedido.gateway || '').slice(0, 50),
    eventId: pedido.eventId || 'pix_' + id,
    createdAt,
    items: (pedido.itens || []).slice(0, 50).map((i) => ({ productId: String(i.id || '').slice(0, 80), title: String(i.nome || i.title || '').slice(0, 200), quantity: Math.max(1, Math.min(1000, Number(i.quantidade || i.quantity) || 1)) })),
    tracking: {
      ...Object.fromEntries(KEYS.filter((k) => r[k]).map((k) => [k, String(r[k]).slice(0, 300)])),
      consent,
      _browser: {
        fbp: denied ? null : r.fbp || null,
        fbc: denied ? null : r.fbc || null,
        ip: pedido.ip || null,
        user_agent: pedido.navegador || null,
        source_url: r.event_source_url || null,
        ...(user && Object.keys(user).length ? { user } : {}),
      },
    },
  };
  if (status === 'paid') { body.paidAt = iso(pedido.pagoEm); if (!body.paidAt) throw Error('pagoEm é obrigatório na etapa pago.'); }
  if (status === 'refunded') { body.paidAt = iso(pedido.pagoEm); body.refundedAt = iso(pedido.reembolsadoEm); }
  return body;
}

export function createVerdefy({ token, endpoint = ENDPOINT, fetch: send = globalThis.fetch, tentativas = 3 } = {}) {
  const credential = String(token || '').trim().replace(/^Bearer\s+/i, '');
  if (!/^vfy_[a-f0-9]{64}$/.test(credential)) throw Error('Token Verdefy inválido: gere em Integrações → Webhooks / API.');
  async function venda(pedido, etapa) {
    const body = await montarVenda(pedido, etapa);
    let last;
    for (let attempt = 0; attempt < tentativas; attempt++) {
      if (attempt) await new Promise((ok) => setTimeout(ok, 1000 * 3 ** (attempt - 1)));
      let r, data;
      try {
        r = await send(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + credential }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
        data = await r.json().catch(() => ({}));
      } catch (error) { last = error; continue; }   // rede/tempo: tenta de novo
      if (r.ok && data.ok === true) return { ok: true, estado: data.state || null, meta: data.capi || null };
      last = Error(data.message || 'Verdefy HTTP ' + r.status);
      if (r.status < 500 && r.status !== 429) break;   // dado ou token inválido: repetir não resolve
    }
    throw last || Error('Não foi possível enviar ao Verdefy.');
  }
  return { venda, montarVenda, hashCliente };
}
