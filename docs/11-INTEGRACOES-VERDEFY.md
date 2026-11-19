# Integrações Verdefy

Atualizado em 2026-11-03. Instalação individual do proprietário.

## Anúncios

Adicionar/substituir perfil abre OAuth da Meta. A autorização concluída substitui a conexão anterior. As contas autorizadas são listadas automaticamente. Os interruptores salvam preferências de consulta no D1 e não alteram anúncios na Meta. Moeda USD continua sem consolidação financeira automática.

A página não exibe catálogo de produtos, projetos conectados nem vínculos de campanhas. Esses dados históricos não foram apagados.

## Webhooks e credenciais

POST https://verdefy-sales.joazinhisonetinho44.workers.dev/v1/sales

Cabeçalhos: Authorization: Bearer TOKEN e Content-Type: application/json.

Criar credencial gera token criptograficamente aleatório. O token só é devolvido no momento da criação; o D1 armazena SHA-256, nunca o token. Guardar o valor em segredo Cloudflare do backend da loja, nunca no HTML/script público. Cada credencial possui source próprio. A revogação só afeta a credencial escolhida. A chave SALES_TOKEN/VERDEFY_SALES_TOKEN da conexão GOKOCO existente permanece válida.

Contrato (atualizado 05/11): source da credencial, orderId estável, status `pending` | `expired` | `paid` | `refunded`, confirmedByProvider true, currency BRL, amount em centavos inteiros, netAmount opcional, createdAt ISO (data do Pix gerado; obrigatória em pending/expired), paidAt ISO confirmada (paid/refunded), refundedAt ISO opcional, eventId estável opcional, gateway, items e tracking (UTMs, verdefy_pixel, tracking._browser com fbp/fbc/ip/user_agent/source_url para o Purchase central). A resposta informa state e, quando aplicável, o motivo de não enfileirar na Meta (capi: no_tracker/inactive/before_cutoff/origin_mismatch/admin_confirmation/queued/duplicate).

Estados avançam somente: pending → expired → paid → refunded. Avisos atrasados não revertem pagamento nem estorno e reenvios não duplicam. `paid` com confirmedByProvider=false exige confirmationSource=admin e é aceito apenas na origem gokoco; confirmações do admin não geram Purchase central. `expired`/`refunded` exigem confirmação do gateway (o backend da loja consulta o provedor antes de enviar estorno; pedidos locais `failed` não são enviados). Estorno sem venda registrada exige paidAt; sem ele volta `refund_without_paid_record`.

O backend deve usar `VERDEFY_SALES_SOURCE` com o identificador source exibido na credencial (na loja GOKOCO, ausente mantém `gokoco` e a identidade dos pedidos). Para substituir a credencial de uma loja existente, crie o token selecionando a origem existente: o source se preserva e os pedidos não duplicam. Revogar a credencial antiga é uma decisão separada.

## UTMs

Parâmetros Meta disponíveis para copiar/gerar no painel:

utm_source=facebook&utm_medium=paid&utm_id={{campaign.id}}&utm_campaign={{campaign.name}}&utm_term={{adset.id}}&utm_content={{ad.id}}

O rastreador salva esses parâmetros no navegador por 30 dias. O checkout deve copiar window.Verdefy.getTracking() para tracking no pedido; isso não pode ser reconstruído apenas pelo webhook de pagamento se não foi salvo no checkout.

## Pixel / rastreador próprio

Criar rastreador gera UUID público por oferta e domínio HTTPS exato, sem segredo. Copiar script da lista para a oferta. Um rastreador por página; outras ofertas podem ter outros IDs, inclusive no mesmo domínio. O script é público em /tracker.js?pixel=ID no recebedor, pois o painel Pages permanece privado por Access.

O script só executa no origin configurado. Captura UTMs, disponibiliza window.Verdefy.getTracking() e envia PageView para /v1/events. O recebedor aceita somente PageView, origem exata, corpo limitado, UUID de evento e deduplicação. Conta visitas e última visita na aba Pixel. Trata-se de telemetria do navegador, não confirmação de pagamento nem prova de atribuição Meta. Limite de 1000 eventos/minuto por rastreador.

Pixel Meta/CAPI é outro destino: ainda não configurado pelo Verdefy. Os scripts gerados não chamam Utmify nem enviam Purchase à Meta. Não é obrigatório criar um Pixel Meta por produto. A decisão de quais ofertas compartilham o destino Meta é independente dos IDs de rastreador Verdefy.

## Instalação real conferida

Rastreador principal: 98988e4c-9c44-4d29-afea-9759b20d8604, origin https://gocoko-tiktok.shop. Script instalado no carregador purchase-attribution da loja. Checkout principal usa getVerdefyTracking para evitar sobrescrita pelo global getUTMs de outro fornecedor. O backend preserva verdefy_pixel separadamente das chaves usadas para recuperação de atribuição.

Repositório da loja: analuiza214/gokoco-tiktok, commit final 664b2ba. Pages confirmou deployment https://a71b4d17.gokoco-tiktok.pages.dev. Uma visita real do navegador foi recebida e listada na aba Pixel. Nenhum pagamento ou evento Purchase foi criado para testar. O campo verdefy_pixel em um novo pedido pago ainda depende de uma compra legítima futura; não foi simulado em produção.

Testes isolados: criação/escopo/revogação de credencial, idempotência de vendas, origem/limite de tipo de evento, idempotência de visita e captura de UTMs. Script publicado também executado em ambiente isolado com envio interceptado. keep_names=false no Worker evita helper do empacotador dentro de funções serializadas para o browser.

21 testes centrais, 9 de integração, 4 do adaptador da loja, teste multisite e check passaram. A rotina de deploy do reconciliador no GitHub continua com limitação de permissão já documentada; o Pages da loja publicou e o reconciliador existente continua ativo.

## Confirma��o do administrador � 2026-11-04

Por solicita��o atual do propriet�rio, o espelho GOKOCO tamb�m recebe pedidos j� marcados como pagos pelo admin autenticado da loja. O adaptador exige manualPayment com source=admin, method=external e paidAt v�lido; manualExternal/rastreio avulso permanece exclu�do. A confirma��o entra como confirmationSource=admin e confirmedByProvider=false, sem declarar confirma��o de gateway. Autom�ticos continuam consultando o gateway. O detalhe do pedido mostra a origem da confirma��o. O recebedor permite este contrato somente para source gokoco autenticada.

Espelhamento Verdefy n�o envia Purchase, e-mail ou cobran�a; o fluxo Utmify existente continua sendo o destino Meta. Retry inclui antigos ineligible no recorte recente, deduplica��o source+orderId preservada. Data original de pagamento e UTMs s�o mantidas; UTMs inexistentes n�o s�o reconstru�das por nome.

A rotina de minuto agora chama fase=verdefy autenticada antes de filas de entrega; essa fase s� espelha vendas. Estados legados ineligible s�o reavaliados. Caso continuem ineleg�veis, recebem retry de24h para n�o bloquear a fila. Pedidos aceitos n�o s�o reenviados. Commit5e6ae4b, Pages da loja da542a5d, reconciliador2e1fe032-e674-47b3-af5b-3facfce9aa8d.
