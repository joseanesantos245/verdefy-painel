# Kit para ligar o Verdefy numa loja nova

Painel → Integrações → **Loja nova** é um assistente passo a passo. O primeiro passo escolhe o modo: **simples** (rastreador, script do Verdefy + Pixel da Meta, UTMs, privacidade; mostra visitas, funil e origem, sem vendas) ou **avançado** (tudo, mais vendas pelo servidor e envio à Meta). No avançado, pergunta onde fica o checkout (plataforma ou próprio) e guia por rastreador, envio para a Meta, script, UTMs, vendas, privacidade e conferência, com progresso salvo no navegador. Webhook de plataformas (Kiwify, Hotmart…) ainda depende de adaptador por plataforma.

1. **Script único** no `<head>` de todas as páginas:
   `<script defer src="https://verdefy.loja-oficial.workers.dev/verdefy.js?pixel=<ID>"></script>`
   Rastreador (UTMs, visitas, início de checkout, `_fbp`/`_fbc`). Não mostra aviso de cookies (08/12/2026); atributos antigos `data-policy`/`data-banner`/`data-mode` são aceitos e ignorados. O domínio da loja precisa estar cadastrado no rastreador (aba Pixel).
2. **Conector** `dist/kit/verdefy-connector.js` copiado para o servidor da loja. Sem dependências; token `vfy_…` da aba Webhooks / API guardado como segredo `VERDEFY_TOKEN`. Nunca no navegador.
3. **Chamadas**: o checkout envia `Verdefy.checkoutData()` junto do pedido; o servidor chama `verdefy.venda(pedido, 'pix_gerado' | 'pago' | 'expirado' | 'reembolsado')` somente após confirmação do gateway. O conector:
   - normaliza e criptografa (SHA-256) e-mail, telefone, nome, cidade, UF, CEP e ID do cliente;
   - omite cookies de marketing e dados do comprador se o visitante recusou;
   - envia `productId` fixo de cada item;
   - repete em falha temporária (rede, 5xx, 429) e para em erro de dados.
4. **Política de privacidade** gerada no painel a partir de nome da loja, razão social, CNPJ e e-mail; publicar como `/privacidade`.

Testes: `tests/kit-connector.test.js` valida o pacote do conector contra `validateSale` do recebedor real.

O status (rastreador, visitas, destino, token) é buscado ao abrir a página, mesmo quando ela já recarrega na aba Loja nova; o progresso fica em `localStorage` (`verdefy:kit-wizard`). "Recomeçar" volta ao primeiro passo mantendo rastreador, UTMs e privacidade marcados.
O passo de vendas traz explicação do conector, o fluxo da venda e um pedido pronto para colar numa IA (sem token). Botões de copiar/baixar/exportar do painel são verdes e animados (`action-fx.js`).

## Status por loja (desde 04/12/2026)
- Os itens do passo "Conferir tudo" valem só para o rastreador escolhido: "Token de vendas desta loja" e "Vendas desta loja chegando" não contam mais tokens e vendas de outras lojas (antes, as vendas da GOKOCO deixavam uma loja nova verde).
- O token gerado no assistente vai com `tracker` e cria o vínculo rastreador → origem (`tracking_pixel_sources`). Um segundo token da mesma loja reaproveita a origem. A venda conta para a loja pela origem vinculada ou por `tracking.verdefy_pixel`; Pix gerados também contam.
- Token antigo fora do painel (ex.: SALES_TOKEN da GOKOCO): vendas já recebidas da loja contam como token funcionando.
- Início de checkout: além de `/checkout`, `/pagamento` e `/tl/cep`, o script reconhece `/finalizar` e `/finalizar-compra`; em outros endereços, `Verdefy.checkoutData()` registra um início por página. Checkout aberto na mesma página sem o conector: `Verdefy.track('InitiateCheckout')`.
- Pixel da Meta junto (padrão desde 20/12/2026): o guia pede o código base do Pixel da Meta no `<head>` de todas as páginas, com `fbq('set','autoConfig',false,ID)` antes do `init` (sem eventos "estimados" por clique), e que a página não dispare no `fbq` ViewContent/AddToCart/InitiateCheckout/Lead/Contact/Search: o rastreador dispara cada um no `fbq` e no servidor com o mesmo `eventID`. Checkout que já dispara o próprio InitiateCheckout no `fbq` usa `data-initiate-checkout="page"` na linha do Verdefy.
- Limite: a lista de lojas do filtro do Resumo continua fixa (lojas configuradas + GOKOCO); uma loja nova aparece só em "todas".
- Conferir tudo (avançado) também mostra "Vendas com dados do anúncio" (venda ou Pix com `tracking.verdefy_pixel` deste rastreador: sem isso não há campanha nem Compra para a Meta) e "Meta recebendo os eventos deste Pixel" (eventos aceitos na fila CAPI do Pixel da Meta escolhido; contagem por Pixel da Meta, compartilhada se dois rastreadores usarem o mesmo). Checkout em outro domínio precisa estar cadastrado no rastreador, senão a Compra é descartada (origin_mismatch).
- Sinal para a Meta (21/12/2026): Purchase/AddPaymentInfo com produto/quantidade/pedido, funil inteiro pela conexão geral, `partner_agent`, identificação hasheada do cliente no checkout, botões `data-verdefy-event`, vitrine `data-verdefy-view`, `_fbc` fresco, rotas `/cep` e `#/…`, `data-pageview="verdefy"` e first-party `data-receiver="same-origin"`. Detalhe em `docs/35-SINAL-META.md`; o guia do kit já pede os atributos novos.
