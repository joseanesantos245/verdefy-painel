# LGPD e rastreamento profissional — Verdefy

Atualizado em 24/11/2026. Este guia descreve o que o Verdefy coleta, como respeita a escolha do visitante e o que a loja precisa ter publicado. Não substitui a revisão de um advogado.

## O que o Verdefy coleta

| Dado | Onde | Finalidade | Base legal sugerida |
|---|---|---|---|
| UTMs (campanha, conjunto, anúncio, posicionamento) | Navegador (localStorage, 30 dias) e banco do painel | Saber qual anúncio gerou a venda | Legítimo interesse (medição), sem dado pessoal |
| Visitas e início de checkout (sem nome, e-mail ou telefone) | Banco do painel | Funil real do site | Legítimo interesse |
| Cookies `_fbp`/`_fbc`, IP e navegador | Enviados à Meta junto do evento | Atribuir a compra ao anúncio | Consentimento (cookies de marketing) |
| E-mail, telefone, nome, cidade, UF, CEP, ID do cliente | **Só como SHA-256** calculado pela loja; o Verdefy não guarda, só repassa à Meta | Correspondência da compra na Meta | Consentimento / legítimo interesse informado na política |

O Verdefy recusa qualquer identificador que não seja um hash SHA-256 hexadecimal (64 caracteres).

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
| PageView / InitiateCheckout | Só com `CAPI_BROWSER_EVENTS=true`, após a loja compartilhar o `eventID` | ID do rastreador |
