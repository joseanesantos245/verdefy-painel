# LGPD e rastreamento profissional — Verdefy

Atualizado em 24/11/2026. Este guia descreve o que o Verdefy coleta, como respeita a escolha do visitante e o que a loja precisa ter publicado. Não substitui a revisão de um advogado.

## O que o Verdefy coleta

| Dado | Onde | Finalidade | Base legal sugerida |
|---|---|---|---|
| UTMs (campanha, conjunto, anúncio, posicionamento) | Navegador (localStorage, 30 dias) e banco do painel | Saber qual anúncio gerou a venda | Legítimo interesse (medição), sem dado pessoal |
| Visitas e início de checkout (sem nome, e-mail ou telefone) | Banco do painel | Funil real do site | Legítimo interesse |
| Cookies `_fbp`/`_fbc`, IP e navegador | Enviados à Meta junto do evento | Atribuir a compra ao anúncio | Consentimento (cookies de marketing) |
| E-mail, telefone, nome, cidade, UF, CEP, ID do cliente | **Só como SHA-256** calculado pela loja; o Verdefy não guarda, só repassa à Meta | Correspondência da compra na Meta | Consentimento / legítimo interesse informado na política |
| Chave de atribuição do comprador | SHA-256 de (loja + e-mail/telefone/ID já em SHA-256, ID anônimo ou `_fbp`), em `customer_attribution`, **apagada após 30 dias**; nunca texto puro nem o hash da loja | Ligar Pix/venda sem UTM (ex.: comprou pelo link do WhatsApp) ao último pedido do mesmo comprador vindo de anúncio | Legítimo interesse informado na política; quem recusou cookies de marketing não entra |

O Verdefy recusa qualquer identificador que não seja um hash SHA-256 hexadecimal (64 caracteres).

## Atribuição pelo comprador (`services/sales/attribution.js`)

- Pix gerado ou venda paga **sem UTM** herda as UTMs (e o `fbc`) do pedido mais recente, nos últimos 30 dias e da mesma loja, que tenha **exatamente** o mesmo e-mail, telefone ou ID do cliente em SHA-256 (`tracking._browser.user`, enviado pelo `verdefy-connector.js` em `cliente`), o mesmo ID anônimo ou o mesmo `_fbp`. Nunca por nome, valor ou produto.
- O pedido herdado leva `attribution:{by:"customer",orderId,at}` no corpo salvo. Pedido com UTM própria nunca é sobrescrito e passa a ser a referência mais recente.
- Limite: só funciona se a loja mandar `cliente.email`/`cliente.telefone` no Pix gerado e na venda. Pedidos anteriores à publicação (18/12/2026) não têm chave e não são corrigidos.

## Venda não trackeada (atribuição manual)

- Na aba **Campanhas** (nível Campanhas), a tarja laranja "N vendas não trackeadas" ao lado do contador lista as vendas pagas do período, das lojas ligadas à conta, sem ID de campanha (`utm_id` ou "nome|ID" em `utm_campaign`).
- "Informar campanha": o proprietário escolhe campanha (obrigatória), conjunto e anúncio da conta. `POST /api/manual-attribution` (`dist/modules/manual-attribution.js`) confere na Meta que conjunto e anúncio pertencem à campanha e à conta, grava `utm_id`, `utm_campaign=nome|ID`, `utm_medium=conjunto|ID`, `utm_content=anúncio|ID`, `utm_source=manual` na venda e no Pix, e guarda `manualAttribution` com as UTMs originais. Venda que veio com campanha não é alterada (409); atribuição manual pode ser corrigida. Nenhum evento é reenviado à Meta.
- "Prefiro digitar os códigos": campos para os IDs. Basta o código do anúncio (ou do conjunto): conjunto e campanha vêm do próprio objeto na Meta; se campanha/conjunto também forem digitados, precisam bater, senão a gravação é recusada.

## Escolha do visitante

- **Sem aviso de cookies (decisão do proprietário, 08/12/2026).** O `verdefy.js`/`consent.js` não mostra caixa nenhuma; `data-banner`, `data-policy` e `data-mode` na tag são aceitos e ignorados. `Verdefy.openConsent()` existe só por compatibilidade: não abre nada e devolve a escolha gravada.
- **Sem escolha gravada:** tudo é medido (`consent: "unset"`, `_fbp`/`_fbc` gravados e enviados).
- **Recusou** (`localStorage["verdefy:consent"]="denied"`, gravado por `Verdefy.setConsent('denied')`, ex.: botão "Recusar cookies de marketing" da página /privacidade gerada no painel): o rastreador não envia `fbp`/`fbc`/click IDs, o Pixel do navegador recebe `fbq('consent','revoke')` e o servidor **não envia nenhum evento à Meta** para esse visitante (motivo `no_consent` na fila). A venda continua contando no painel, pela UTM, sem dado pessoal.
- Risco LGPD: sem aviso, a base "consentimento" para cookies de marketing fica fraca; o proprietário assumiu essa escolha.

## O que a loja precisa fazer (repositório da loja)

1. Incluir no `<head>` o script único `<script defer src=".../verdefy.js?pixel=<ID>"></script>` (rastreador; não mostra aviso).
2. Publicar a página `/privacidade` (modelo abaixo) com o botão "Recusar cookies de marketing" (`Verdefy.setConsent('denied')`).
3. Enviar ao Verdefy, no pagamento confirmado e no Pix gerado, `tracking.consent` (`Verdefy.getConsent()` salvo no pedido) e `tracking._browser.user` com os hashes:
   `em` (e-mail minúsculo, sem espaços), `ph` (só dígitos com 55), `fn`, `ln` (minúsculo, sem acento), `ct`, `st` (UF minúscula), `zp` (CEP só dígitos), `country` (`br`), `external_id` (ID do cliente). SHA-256 em hex.
4. Enviar o `productId` real de cada item (hoje chega vazio, só com o nome).
5. Para PageView/InitiateCheckout no servidor sem duplicar: usar o retorno de `Verdefy.track('PageView')` como `eventID` do `fbq` e só então ligar `CAPI_BROWSER_EVENTS=true` no recebedor.

## Modelo de política de privacidade (adaptar razão social, CNPJ e contato)

> **Política de Privacidade — [Nome da loja]**
> Responsável: [Razão social], CNPJ [nº], contato do encarregado (DPO): [e-mail].
> **Dados que coletamos:** dados do pedido (nome, CPF, e-mail, telefone e endereço) para processar pagamento e entrega; dados de navegação (páginas visitadas, origem do anúncio, cookies) para medir e melhorar nossas campanhas.
> **Com quem compartilhamos:** processador de pagamentos, transportadora e, se você aceitar cookies de marketing, Meta Platforms (Facebook/Instagram), que recebe identificadores criptografados para medir anúncios.
> **Cookies:** essenciais (funcionamento do site) e de marketing (medição de anúncios). Você pode recusar os de marketing a qualquer momento pelo botão "Recusar cookies de marketing" desta página.
> **Seus direitos (LGPD, art. 18):** confirmar e acessar seus dados, corrigir, pedir anonimização ou exclusão, revogar o consentimento e saber com quem compartilhamos. Fale com [e-mail].
> **Guarda:** dados de pedidos pelo prazo legal fiscal; dados de navegação por até 12 meses.

## Eventos enviados à Meta pelo servidor

| Evento | Quando | Dedup |
|---|---|---|
| Purchase | Pagamento confirmado pelo gateway | `pix_<pedido>`, igual ao `eventID` do navegador |
| AddPaymentInfo | Pix gerado (ligado por `CAPI_PIX_EVENTS=true`) | `pix_generated:<origem>:<pedido>`; o navegador não envia esse evento |
| PageView | Página aberta. Pelo servidor só quando a página não tem o Pixel da Meta (`fbq`) ou a loja compartilha o `eventID`. `CAPI_BROWSER_EVENTS=false` desliga. | ID do rastreador |
| InitiateCheckout | Checkout aberto (endereço de checkout, `Verdefy.checkoutData()` ou `Verdefy.track`). Com `fbq` na página, o rastreador dispara no `fbq` com `{eventID}` e o servidor envia junto (a Meta deduplica), igual aos demais eventos. Página que já dispara o seu `fbq('track','InitiateCheckout')` marca `data-initiate-checkout="page"` na linha do script: aí o navegador fica com a página e o servidor não repete. Um por página. | ID do rastreador |
| ViewContent | Automático em página de produto: JSON-LD `Product`, `og:type=product` ou endereço `/produto(s)/`, `/product(s)/`, `/p/`, `/item/`. Envia nome, SKU, preço e moeda do produto | ID do rastreador, igual ao `eventID` do `fbq` |
| AddToCart | Clique em botão de carrinho (classes `add-to-cart`/WooCommerce, `data-add-to-cart`, formulário `/cart/add`) ou com texto "Adicionar ao carrinho", "Comprar (agora)", "Quero o meu", "Eu quero", "Garantir"… Nunca dentro do checkout; um por 1,5 s | idem |
| Search | Endereço com `?q=`, `?s=`, `?search=`, `?busca=` ou `?termo=` | idem |
| Contact | Primeiro clique por página em link de WhatsApp, `tel:` ou `mailto:` | idem |
| Lead | Primeiro envio por página de formulário com campo de e-mail/telefone, fora do checkout. Os valores digitados não são lidos | idem |
| CompleteRegistration / AddToWishlist | Só quando a loja chama `Verdefy.track('CompleteRegistration')` etc. | idem |

Eventos do site além de visita/checkout: com o Pixel da Meta na página, o rastreador dispara o mesmo evento no `fbq` com `{eventID}` e o servidor envia junto; a Meta deduplica. Sem `fbq`, só o servidor envia. A loja pode chamar `Verdefy.track('AddToCart',{data:{value:49.9,currency:'BRL',content_ids:['SKU'],content_name:'Nome'}})` quando a detecção automática não cobrir o botão.

`user_data` de todos os eventos: `fbp`, `fbc`, IP e navegador (cabeçalhos do recebedor) e `external_id` = SHA-256 de um ID anônimo do navegador (`localStorage` `verdefy:visitor`, criado só sem recusa de cookies). O ID também vai no `tracking.visitor_id` do pedido, então Pix gerado e compra levam o mesmo `external_id` (somado ao ID de cliente cifrado que a loja mandar). Dados do comprador (e-mail, telefone, nome, cidade, CEP) só chegam cifrados pela loja no pedido. Não se envia idade, dado sensível nem inferência sobre a pessoa: a Meta não aceita esses campos e isso viola a LGPD e os termos da Meta. Quem recusa cookies de marketing não gera ID, `fbq` nem envio.
