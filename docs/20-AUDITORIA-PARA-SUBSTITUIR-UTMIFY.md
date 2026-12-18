# Auditoria para substituir a Utmify — 07/11/2026

**Conclusão: ainda não retirar a Utmify.** O Verdefy possui painel, recebedor e rastreador próprios, mas o envio central Meta continua pausado e não há entrega real registrada. Foram encontrados outros pontos de cobertura, segurança e equivalência financeira. Esta auditoria não ativou destinos, não revogou tokens, não publicou código nem alterou anúncios.

## Escopo e método
Inspeção da sessão Utmify no Chrome (Resumo, Integrações/Meta, Webhooks/API, UTMs, Pixel e edição apenas para leitura, Taxas); sessão Verdefy (Meta e Pixel); leitura do código central e da loja; consultas agregadas D1 e configurações Cloudflare, sem valores secretos; GETs dos documentos HTML publicados sem executar seus scripts; testes locais com provedores interceptados.

Google/Kwai/TikTok/Taboola e funcionalidades comerciais de assinatura estão fora do escopo. A interface da Utmify não dá acesso ao seu código interno. Esta é uma auditoria funcional/técnica da instalação, não uma certificação de segurança integral nem prova de atribuição da Meta.

Raiz sem repositório Git. Loja site-source com Git limpo, main, commit3355dff, origin analuiza214/gokoco-tiktok. Nenhum arquivo da loja modificado. Pages loja99a64032 e Salesf4035c3f confirmados; reconciliador2e1fe032 com cron a cada minuto. Painel atual056c6a0c e Meta fdc7e1ed da etapa anterior.

## Comparação da configuração
| Parte | Utmify observada | Verdefy observado |
|---|---|---|
| Meta | Perfil cadastrado; lista de contas e autorização | Perfil conectado;3 BMs / 14 contas; todas habilitadas para consulta; conexão expira02/01/2027 |
| Credencial | Token Utmify cadastrado; webhook avulso não listado |1credencial ativa source gokoco; VERDEFY_SALES_TOKEN e SOURCE presentes na loja, valores não lidos |
| Rastreador | Pixel Escova ativo, produto Qualquer |1rastreador, origin https://gokoco-tiktok.pages.dev;710 PageViews totais (459 legados + 251 novos),47 InitiateCheckout |
| Destino Meta | Apenas vendas aprovadas; valor da venda; Lead/AddToCart/IC desabilitados nessa configuração | Pixel1542362403143695 localizado por OAuth na contaEscova1; destino salvo em pausa; fila e tentativas vazias |
| IP | IPv6 quando houver, senãoIPv4 | Captura CF-Connecting-IP/UA e fbp/fbc; CAPI recebe esses dados quando fornecidos |
| Taxas | FlevoPay6,99%+R$1,59; impostoMeta8,99% aplicado a1conta |7,99%+R$1,49 em7gateways e impostoMeta12%, conforme pedido anterior do proprietário |
| ROI | Tooltip: líquido/gastos totais | Desde 18/12/2026: igual à Utmify com lucro (1 + lucro ÷ gastos totais = líquido ÷ gastos); com prejuízo, negativo de −1 para baixo, por pedido do proprietário |

Não alterar taxas para copiar a referência automaticamente: valores Verdefy foram solicitados explicitamente. A diferença precisa ser considerada antes de comparar lucro/ROI dos dois painéis.

## O que existe e tem evidência
- OAuth e leitura dos ativos Meta, hierarquia de contas/campanhas/conjuntos/anúncios; controles e orçamento com autorização, revisão, testes isolados e leitura real anterior. Nenhuma mudança real de gasto foi feita nesta auditoria.
- Recebedor autenticado com token próprio, origem preservada source+orderId, estados Pix/pago/expirado/estornado, deduplicação e transições monotônicas. Adaptador principal reconfirma pagamento/estorno no gateway; confirmação manual restrita ao fluxo explicitamente autorizado do admin.
-500 recebimentos sourcegokoco, bruto históricoR$20.255,39; último pagamento registrado05/11. Pix:13 pendentes e1 pago na tabela de geração. Esses números não provam cobertura de todos os bancos/ofertas nem substituem conciliação por ID/data/valor.
-473 recebimentos têm algum campo de campanha; apenas 2 têm ID do rastreadorVerdefy. Grande parte é histórico anterior à instalação; não concluir falha de captura atual a partir desse total nem reenviar histórico para Meta.
- Script próprio público e ID próprio instalados no principal/pagamento/tl/upsell5. Captura por30dias e origem exata. Token não vai no script. CódigosMeta e geradorUTM existem no painel.
- Taxas cadastradas, BRL por PTAX vendaBCB, imposto12%, resumo e funil, gráfico horário, edição do dashboard, PWA e notificações implementados.
-3notificações com estado accepted pelo provedor; chegada de Pix no aparelho foi confirmada pelo usuário em etapa anterior. Notificação de pagamento real ainda deve fazer parte do aceite final.
- APIs centrais retornaram401 sem sessão; login200. Health da conexão central informa connectedtrue e validade futura, sem provar permissão de escrita/recebimento de Purchase.

## Pendências antes de desligar a Utmify
### 1. Corte Meta ainda não executado — bloqueador
D1 capi_destinations.enabled=0, cutoff=0; capi_outbox e capi_attempts sem linhas. A UI diz Em pausa. Não há Purchase central real comprovado.

Planejar corte por horário e destino, preservando histórico: encerrar o emissorUtmify para novas compras, ativar o destinoVerdefy e verificar uma compra legítima após esse horário (pagamento, valor, data, UTMs, notificações, fila e evento no Gerenciador de Eventos). Aceitação do endpoint não garante atribuição à campanha.

### 2. Modo central explícito e deduplicação — bloqueador
A loja tem UTMIFY_API_TOKEN e FB_ACCESS_TOKEN; PURCHASE_DELIVERY_MODE e PURCHASE_MIGRATION_AT estão ausentes. purchaseDestination usa auto: primeiroUtmify, depoisMeta direto. **Apagar só o tokenUtmify pode ativar o caminhoMeta direto da loja**, simultaneamente ao central. Além disso, com destinoUtmify o checkout suprime seu Purchase de navegador; é preciso alinhar essa decisão ao novo modo central e aos event_ids.

Adicionar/validar modoVerdefy explícito, sem fallback acidental para emissores antigos. Manter um único envio servidor por compra e a mesma identidade no navegador quando existir envio pelos dois canais. Verificar retorno público do checkout e reenvio/timeout, preservar rollback e não reenviar as500vendas antigas.

### 3. Cobrir /video e todos os checkouts — bloqueador se essas ofertas forem usadas
GETs dos HTMLs publicados: principal/pagamento/tl/upsell5 carregam purchase-attribution e scriptUtmify; /video só contém scriptUTM daUtmify no HTML, sem o carregadorVerdefy. CódigoVideo usa leads-store e envioUtmify/Meta próprios, não o adaptadorVerdefy de gokoco_orders. Seu tracking também não contém utm_id/verdefy_pixel.

Integrar esse fluxo se ele estiver na operação; confirmar Pix/pago/estorno, identificação real de produto e mesmo rastreamento em todos os caminhos. No /tl, helper chama getUTMs global que o scriptUtmify pode substituir, enquanto o principal mescla getVerdefyTracking explicitamente. Validar/corrigir independência antes de remover o fornecedor. Em aplicaçõesSPA, o tracker atual registra na instalação e não observa trocas de rota; conferir IC em navegação interna.

### 4. Rotas legadas de compra sem confirmação — prioridade alta
site-source/sites/bella/functions/api/utmify-order.js aceita POST com status/valor do cliente e enviaUtmify sem consultar pedido/gateway nem autenticar. A rota /video/api/fb-purchase segue padrão semelhante paraMeta. O roteador /video/api as expõe antes dos caminhos de admin. GET em produção respondeu405, confirmando os handlers; nenhum POST foi feito em produção.

Reprodução local com fetch interceptado: chamada sem sessão retornou200 e preparou uma venda paid; produçãoCalls=0. Bloquear/remover emissores públicos legados ou fazê-los depender de pedido confirmado no servidor, com identidade/deduplicação canônica. Não basta CORS. Não foi demonstrado abuso real; o teste comprova a ausência de validação nesse caminho.

### 5. Fila central e recuperação — antes de depender dela diariamente
Código drainCapi processa até3eventos/minuto. Resposta negativa vira failed; exceção vira uncertain. Não existe retry automático de failed; somente pending é selecionado. Isso reduz duplicação cega, mas não garante recuperação de recusa transitória/limite daMeta. Definir classificação de falhas, repetição segura com ID estável, reconciliação de incerteza, alertas e capacidade adequada ao tráfego. Se habilitar PageView/IC no servidor, eles competem pela mesma fila.

CAPI_BROWSER_EVENTS não está definido; eventos do navegador não são encaminhados pelo coletor central. PageView/IC atuais daMeta vêm do fbq independente. Para a proposta de instalar apenas um scriptVerdefy, ainda falta coordenar esse encaminhamento (ou carregar o pixelMeta pelo script) e deduplicar corretamente. O tracker não cria _fbp próprio quando o pixelMeta não carrega. Matching central usa fbp/fbc/IP/UA e não hashes de e-mail/telefone; avaliar cobertura real antes de prometer equivalência àUtmify.

### 6. Conciliação financeira e de atribuição — aceite
Comparar mesma janela/fuso/filtros por ID com fonte da loja/Utmify; conferir pendentes que expiraram, estornos, IDs dos produtos e campanhas/conjuntos/anúncios. Não inferir por nome parecido.500 recebimentos não comprovam histórico integral; não existe conciliação completa nesta sessão.

Todos os500 recebimentos têm netAmount ausente: líquido usa a taxa cadastrada como estimativa, não liquidação real do gateway. Taxas/imposto e fórmulaROI diferem daUtmify conforme tabela. PTAX atual é aplicada ao período selecionado, inclusive histórico; não é conversão diária histórica por data do gasto. FusoMeta por conta e pedidos emFortaleza também exigem comparação coerente. ARPU e métricas sem identidade de cliente continuam indisponíveis por desenho, sem zeros inventados.

### 7. Operação e manutenção
Observability retornou ausente nosWorkersMeta/Sales. Há tabela de tentativas, mas não monitoramento completo/alerta de falha, expiraçãoOAuth, fila parada ou divergência de vendas. Push envia até10porcron e não recupera estados sending após interrupção; testar falhas também. Planejar backup/restauração e renovação antes de02/01/2027.

README/INSTALAR e guias11/15/16 ainda têm trechos anteriores à instalação: dólar não convertido, estados ausentes, admin bloqueado paraCAPI e referência ao domínio antigo; PROJETO ainda contém pendência do domínio inexistente embora o domínio utilizado seja pages.dev. Atualizar o inventário antes do corte e colocar a raiz sob controle de versão privado, preservando oGit da loja.

## Testes e limites desta sessão
-77 testes centrais,9 de integração e check45scripts passaram.
- Conjunto adicional da loja:15 passaram,1 falhou. scripts/purchase-tracking.test.mjs carrega código via dataURL com import relativo ./verdefy-sales.js, causando ERR_UNSUPPORTED_RESOLVE_REQUEST. É falha do carregador de teste; não prova falha de pagamento em produção, mas impede homologar esse conjunto como verde.
- Reprodução isolada da rotaUtmify citada acima. Nenhum envio paraUtmify/Meta, cobrança, notificação ou pedido fictício em produção.
- Sem conciliação integral de clientes/pedidos, sem comprovantePurchase real daMeta e sem inspeção do código interno daUtmify. Não se afirma equivalência100%.

## Sequência de conclusão
1. Bloquear emissores legados sem confirmação e corrigir o carregador de testes.
2. Unificar modo central e a cobertura de todas as ofertas usadas, com UTMs/ID/cron independentes daUtmify.
3. Fortalecer fila/alertas e conferir relatórios com a política financeira escolhida.
4. Executar corte coordenado, mantendo rollback e sem Purchase paralelo com IDs incompatíveis.
5. Acompanhar compra legítima: Pix→pago→Verdefy→Meta, verificar valor/ID/dados de correspondência e notificação. Conferir outro pagamento assíncrono sem comprador manter a página aberta e uma falha/repetição em ambiente isolado.
6. Só após o aceite, retirar scripts/token/envioUtmify das ofertas migradas e encerrar assinatura separadamente, preservando exportações/histórico. Não apagar PixelMeta nem o banco.

Evidências na pasta de visualizações fora do repositório: auditoria-utmify-taxas.jpg e auditoria-verdefy-pixel-pausado.jpg. Capturas sem tokens ou dados de clientes.

Referência do contratoMeta: event_id/event_name usados na deduplicação no schema publicado pelaFacebook (arquivo histórico, não usado como prova de suporte de versão): https://github.com/facebookarchive/Facebook-Server-Side-API-Swagger/blob/main/server-side-api.yaml. As páginas atuais developers.facebook.com retornaram429 nesta sessão; não foi usada fonte terciária para afirmar requisitos atuais.
