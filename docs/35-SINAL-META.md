# Sinal para a Meta (qualidade de correspondência)

Melhorias de 21/12/2026 para a Meta reconhecer a pessoa e o produto em cada evento.
Nada muda para lojas já instaladas sem os atributos novos: o comportamento antigo continua.

## O que o servidor envia agora

- **Purchase e AddPaymentInfo completos**: além de valor/moeda, vão `contents`
  (produto + quantidade), `content_ids`, `content_type: product`, `num_items`,
  `content_name` (quando é um produto só) e `order_id`. Os itens vêm do pedido
  (`items[].productId/quantity/title`) que o conector/backend já manda.
- **Todos os eventos do funil pela conexão geral**: antes o conector central
  (`services/meta/capi-entry.js`) só aceitava PageView/InitiateCheckout/
  AddPaymentInfo/Purchase; ViewContent/AddToCart/Lead/etc. de rastreador sem
  token próprio morriam na fila como "incerto". Agora aceita o funil inteiro.
- **`partner_agent: verdefy`** em todo envio à Meta (token próprio e conexão geral).
- **Identidade hasheada do navegador**: evento do site pode levar `hashed`
  (em/ph/fn/ln/ct/st/zp/country/external_id em SHA-256) e entra no `user_data`.
  Na venda, `tracking.hashed` do `checkoutData()` é reserva quando o conector
  não manda `_browser.user`.
- **Horário do clique**: o rastreador manda `at`; o servidor usa esse horário
  (limitado a 7 dias atrás e 5 min à frente), não o da chegada.

## O que o rastreador faz agora

- **Identificação do cliente** (`Verdefy.identify({email, phone, name, city,
  state, zip, country, externalId})`): normaliza e cifra SHA-256 no navegador;
  só o hash é guardado (180 dias) e enviado. Campo de e-mail/telefone
  preenchido no checkout/cadastro identifica sozinho (`data-identify="off"`
  desliga). Com `data-meta-pixel="ID"` na linha do script, também faz
  correspondência avançada no Pixel do navegador. Recusa de cookies apaga a
  identidade guardada e nada é enviado.
- **Botões marcados**: `data-verdefy-event="AddToCart"` +
  `data-verdefy-content-id/-content-name/-value/-currency/-num-items/-category`
  no botão; `data-verdefy-view` no card da vitrine vira ViewContent ao aparecer
  na tela. `Purchase` marcado no site nunca sai do navegador. Não marcar
  `AddPaymentInfo` se o Pix gerado já vira esse evento no servidor.
- **`_fbc` fresco**: clique novo em anúncio atualiza o cookie, igual ao Pixel.
- **Rotas**: checkout também em `/cep`, `/entrega`, `/dados-pessoais`,
  `/confirmar-pedido` e qualquer segmento com `checkout`. Loja `#/produto` e
  `#/checkout` com `data-hash-routes="on"` (ViewContent com o ID da rota).
- **`checkoutData()` completo**: além de UTMs/cookies/visitante, devolve
  `hashed`, `landing_page`, `referrer` e `session_id`. Aceita dados do
  checkout: `Verdefy.checkoutData({value, currency, content_ids, num_items})`.
- **Opções na linha do script** (todas opcionais):
  - `data-pageview="verdefy"`: visita pelo navegador e servidor com o mesmo
    `eventID` (remover o `fbq('track','PageView')` da página).
  - `data-receiver="same-origin"`: eventos pelo domínio da própria loja.
    Exige proxy no servidor da loja: `/verdefy.js` e `/v1/events` repassando
    para o painel, preservando query e o cabeçalho `Origin` da loja.
  - `data-meta-pixel="ID"`, `data-hash-routes="on"`, `data-identify="off"`,
    `data-initiate-checkout="page"` (já existia).

## Exemplo first-party (Cloudflare Worker da loja)

```js
// Rotas /verdefy.js e /v1/events no domínio da loja -> painel Verdefy.
if (url.pathname === '/verdefy.js' || url.pathname === '/v1/events') {
  const target = 'https://verdefy.loja-oficial.workers.dev' + url.pathname + url.search;
  return fetch(target, {
    method: request.method,
    headers: { 'Content-Type': request.headers.get('Content-Type') || 'application/json', Origin: url.origin },
    body: request.method === 'POST' ? await request.text() : undefined,
  });
}
```

E na página: `<script defer data-receiver="same-origin" src="/verdefy.js?pixel=ID"></script>`

## Limites honestos

Bloqueador de anúncios, iPhone (ITP) e recusa de cookies continuam segurando
parte do sinal. Volume de compras e UTMs nos anúncios continuam decidindo o
aprendizado da Meta; nenhum script substitui isso.

Testes: `tests/signal-quality.test.js`.
