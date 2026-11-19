# Verdefy: integração pelo backend da loja

## Direção autorizada em 2026-11-03

Substituir o papel de tracking/consolidação da Utmify usando o backend existente como fonte de confirmação. Não iniciar pela conexão de cada gateway.

## Evidência do código real

Repositório Cloudflare GOKOCO: analuiza214/gokoco-tiktok. Checkout de inspeção em site-source, HEAD inicial eca294edd3b7daf3dbdbf394c146de3615107e75. Sem modificações na loja nesta inspeção.

worker-src/purchase-tracking.js:
- purchaseDestination escolhe utmify/meta por PURCHASE_DELIVERY_MODE; modo auto usa configuração disponível.
- deliverPaidPurchase mantém tentativas e estado por destino no tracking do pedido.
- sendUtmify envia POST para api.utmify.com.br/api-credentials/orders usando x-api-token; inclui orderId, status, approvedDate, trackingParameters e commission.
- sendMeta usa event_id pix_<order.id>. Preservar identidade estável do evento e conferir responsáveis existentes antes de migrar.
- sendUtmify declara taxa zero/líquido igual ao bruto. Não reutilizar isso como líquido real no Verdefy; usar dados confirmados ou marcar estimativa.
- Pedido usa Supabase gokoco_orders, não os bancos Umbrella dos snapshots. Não aplicar ponte Umbrella à loja sem adaptar o contrato.

## Produto a implementar

Integrações separadas em Anúncios (Meta Ads/adicionar perfil), Webhooks/API (origens e credenciais de envio), UTMs (parâmetros e instruções), Rastreador Verdefy (script por instalação/origem) e Pixel Meta (destino CAPI).

Login Meta já implementado nesta instalação; não confundir isso com criação de conta multiusuário. A base atual é exclusiva por administrador. Autenticação/cadastro e isolamento multiusuário exigem desenho próprio, não remover Access nem compartilhar tokens.

## Migração necessária

1. Recebedor autenticado por origem com persistência idempotente e contrato documentado; só backend autenticado promove pagamento, rastreador público nunca promove PAID.
2. Fonte GOKOCO com adaptador explícito de pedidos/status/moeda/itens, sem copiar CPF para listagem.
3. Inserir destino verdefy na loja mantendo destinos anteriores até homologar. Não reenviar histórico para Meta automaticamente.
4. Reconciliar histórico e distinguir taxa real de estimada.
5. Fila CAPI com deduplicação estável, consentimento elegível e estados queued/accepted/failed. Não afirmar entrega ou atribuição Meta por mera aceitação HTTP.
6. Configuração assistida por origem e Pixel com status verificável, valores secretos só na Cloudflare.

## Estado

Pesquisa e inspeção realizadas. Novo recebedor, rastreador, migração de vendas e envio CAPI pelo Verdefy ainda não implementados. Nenhum evento ou pagamento de demonstração criado; modo de envio da loja não alterado.


## Recebimento publicado em 2026-11-03

- Painel: https://dd05fa52.verdefy-painel.pages.dev (produção verdefy-painel.pages.dev).
- Recebedor: verdefy-sales, POST /v1/sales, D1 verdefy-central; versão inicial 7832fc69-9e1a-4a4e-b31d-5e3579302f6e. SALES_TOKEN foi cadastrado por stdin diretamente na Cloudflare.
- Loja: commit 9d9b6415fad8bbd556e6a3fc05115449e164fd67 em analuiza214/gokoco-tiktok, deployment https://a9732f01.gokoco-tiktok.pages.dev. VERDEFY_SALES_TOKEN cadastrado na Cloudflare. JS publicado preserva utm_id.
- Adaptador consulta novamente o gateway e exclui manualPayment/manualExternal e gateways desconhecidos. Estado independente tracking._verdefy com CAS, lease, backoff e retry pela rotina existente; seleção automática limitada a pedidos atualizados nos últimos sete dias. Não equivale a migração histórica completa.
- Recebedor aceita só BRL/paid da fonte autenticada, limita tamanho, armazena sem cliente/CPF e deduplica por source+orderId. Não atualiza estornos; integração inicial apenas de pagamentos confirmados.
- Painel lê vendas do D1 e usa taxa cadastrada como estimativa; líquido confirmado não recebe segundo desconto. Sem regra/valor líquido, lucro e líquido ficam indisponíveis. Itens sem ID real permanecem sem ID, sem identidade inventada por posição/nome.
- Verificações: 15 testes centrais, 9 de integração, 4 do adaptador, teste multisite e check passaram. Build completo da loja passou com avisos de dependências anteriores. Prévia isolada abriu; UTMs conferidas. Produção autenticada mostrou 3 BMs/14 contas e áreas novas. Sem sessão: domínio/API principal 302 para Access, API no deployment alternativo 401, recebedor sem credencial 401; loja HTTP200.
- Primeira consulta após publicação: zero vendas recebidas. Entrada real ponta a ponta ainda não comprovada. Nenhuma cobrança, contato ou Purchase de teste criado. Envio Utmify/Meta anterior permanece responsável pelos eventos.
- Pendências: recebimento real/reconciliação, histórico completo, estornos, IDs de produtos e catálogo, rastreador próprio/Pixel/CAPI pelo Verdefy, métricas USD e remoção do projeto antigo após migração validada. Checkout Bella usa backend separado e ainda não tem este adaptador.

- Confirmação posterior: a rotina real importou duas vendas existentes, sem intervenção em pagamentos. Uma venda FlevoPay de 22/10 foi consultada em Máximo: status Pago, sem atribuição, sem líquido/lucro na ausência de taxa; detalhe abriu sem ações de entrega. Não prova migração completa.
- GitHub Actions publicou Pages com sucesso, mas falhou ao republicar gokoco-payment-reconciler por "No access to the specified service". O Worker existente continua executando e importou vendas; não houve mudança de permissões nem de código da rotina. Corrigir a credencial de publicação da rotina futuramente, sem expor valores.
