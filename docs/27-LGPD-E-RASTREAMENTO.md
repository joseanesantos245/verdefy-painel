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

- Banner pronto servido pelo recebedor: `https://verdefy-sales.<conta>.workers.dev/consent.js?pixel=<ID do rastreador>`.
- Botões **Aceitar** e **Recusar** com o mesmo destaque, link para a política e reabertura por `Verdefy.openConsent()` (ex.: link "Preferências de cookies" no rodapé).
- **Recusou:** o rastreador não envia `fbp`/`fbc`/click IDs, o Pixel do navegador recebe `fbq('consent','revoke')` e o servidor **não envia nenhum evento à Meta** para esse visitante (motivo `no_consent` na fila). A venda continua contando no painel, pela UTM, sem dado pessoal.
- **Modos:** padrão `opt-out` (mede até o visitante recusar) ou `data-mode="opt-in"` (Pixel bloqueado até o aceite, interpretação mais estrita da ANPD). A escolha do modo é do proprietário com orientação jurídica.
- **Sem aviso automático:** `data-banner="off"` (chave "Mostrar aviso de cookies" em Integrações → Comece aqui → Scripts na página). Ninguém vê o banner; sem escolha registrada tudo é medido como no opt-out, e o opt-in é ignorado (não haveria como aceitar). O botão "Preferências de cookies" da página /privacidade (`Verdefy.openConsent()`) continua funcionando e uma recusa feita ali vale. Risco LGPD maior: decisão do proprietário.

## O que a loja precisa fazer (repositório da loja)

1. Incluir no `<head>`, **antes** do código do Pixel:
   `<script src=".../consent.js?pixel=<ID>" data-policy="/privacidade"></script>`
   e o rastreador Verdefy já existente.
2. Publicar a página `/privacidade` (modelo abaixo) e um link "Preferências de cookies" chamando `Verdefy.openConsent()`.
3. Enviar ao Verdefy, no pagamento confirmado e no Pix gerado, `tracking.consent` (`Verdefy.getConsent()` salvo no pedido) e `tracking._browser.user` com os hashes:
   `em` (e-mail minúsculo, sem espaços), `ph` (só dígitos com 55), `fn`, `ln` (minúsculo, sem acento), `ct`, `st` (UF minúscula), `zp` (CEP só dígitos), `country` (`br`), `external_id` (ID do cliente). SHA-256 em hex.
4. Enviar o `productId` real de cada item (hoje chega vazio, só com o nome).
5. Para PageView/InitiateCheckout no servidor sem duplicar: usar o retorno de `Verdefy.track('PageView')` como `eventID` do `fbq` e só então ligar `CAPI_BROWSER_EVENTS=true` no recebedor.

## Modelo de política de privacidade (adaptar razão social, CNPJ e contato)

> **Política de Privacidade — [Nome da loja]**
> Responsável: [Razão social], CNPJ [nº], contato do encarregado (DPO): [e-mail].
> **Dados que coletamos:** dados do pedido (nome, CPF, e-mail, telefone e endereço) para processar pagamento e entrega; dados de navegação (páginas visitadas, origem do anúncio, cookies) para medir e melhorar nossas campanhas.
> **Com quem compartilhamos:** processador de pagamentos, transportadora e, se você aceitar cookies de marketing, Meta Platforms (Facebook/Instagram), que recebe identificadores criptografados para medir anúncios.
> **Cookies:** essenciais (funcionamento do site) e de marketing (medição de anúncios). Você pode aceitar ou recusar a qualquer momento em "Preferências de cookies".
> **Seus direitos (LGPD, art. 18):** confirmar e acessar seus dados, corrigir, pedir anonimização ou exclusão, revogar o consentimento e saber com quem compartilhamos. Fale com [e-mail].
> **Guarda:** dados de pedidos pelo prazo legal fiscal; dados de navegação por até 12 meses.

## Eventos enviados à Meta pelo servidor

| Evento | Quando | Dedup |
|---|---|---|
| Purchase | Pagamento confirmado pelo gateway | `pix_<pedido>`, igual ao `eventID` do navegador |
| AddPaymentInfo | Pix gerado (ligado por `CAPI_PIX_EVENTS=true`) | `pix_generated:<origem>:<pedido>`; o navegador não envia esse evento |
| PageView / InitiateCheckout | Só com `CAPI_BROWSER_EVENTS=true`, após a loja compartilhar o `eventID` | ID do rastreador |
