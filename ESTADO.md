# Estado da instalação Verdefy

Atualizado em 2026-11-02.

- Base local adaptada para Verdefy; administrador solicitado: wsssfmeng@gmail.com.
- Sem deploy deste painel. Pasta recebida sem histórico Git.
- Endereço solicitado: verdefy-ingest.joazinhisonetinho44.workers.dev. Worker existente confirmado pela API; sua função e código ainda precisam ser inspecionados antes de qualquer substituição.
- Cloudflare Access não habilitado na conta: API retornou access.api.error.not_enabled. Configuração de identidade ainda pendente.
- Facebook: usuário deseja todas as BMs e contas atualmente acessíveis ao seu perfil. Preparação em modo consulta; app Meta e OAuth pendentes. Nenhuma conexão ou permissão Meta foi criada.
- Lojas e regras financeiras próprias ainda não definidas. Exemplos locais não são lojas conectadas.
- Validação: 11 testes centrais e check passaram após alteração de nome/e-mail; 9 testes do conector passaram na verificação inicial. Prévia visual e consultas autenticadas reais ainda pendentes.
- Nenhum recurso remoto alterado, nenhuma cobrança, contato ou evento Meta criado.

## Avanço confirmado
- Organização Cloudflare Access Verdefy criada: verdefy-wsss.cloudflareaccess.com. Aplicação/política do painel ainda pendentes.
- App Meta existente Verdefy: 2618018458634871, em desenvolvimento.
- Worker existente recebe POST /v1/sales e encaminha ao site verdefy-tracking.briskamber.chatgpt.site/api/v1/sales. Preservar essa rota; nenhuma alteração no Worker realizada.

- Configuração Meta Verdefy Consulta criada e confirmada na UI: 1827886051746095; token de usuário; ads_read e business_management. OAuth ainda não realizado. Organização Access criada, mas política do painel ainda não implantada. Nenhum Worker alterado.

## Substituição autorizada
- Usuário autorizou substituir o painel existente preservando recebimento de vendas.
- Sites list_sites retornou vazio para proprietário e editor na conta selecionada. Fonte e banco do site existente não puderam ser acessados pelo plugin.
- UI existente acessível no navegador; Integrações informa nenhuma conta Meta e 0 projetos ativos. Isso não comprova ausência de histórico no banco.
- Troca de produção pendente de acesso ao projeto Sites original; Worker de recebimento permanece intacto.


## Publicação real em 2026-11-02
- Pages verdefy-painel publicado em https://verdefy-painel.pages.dev; deployment https://df40b082.verdefy-painel.pages.dev.
- Conector verdefy-meta publicado, versão 2e451d6b-f854-4e4f-a235-bd807d920a6f, sem hostname público e com POST bloqueado. Migrações 0002/0003 aplicadas no banco próprio.
- Access permite apenas wsssfmeng@gmail.com via código por e-mail. Sem sessão: domínio retorna 302 para login; API /api/session no deployment alternativo retorna 401.
- Prévia desktop conferida; 11 testes centrais, 9 testes de referência e check passaram. Mobile e sessão autenticada ainda pendentes.
- META_APP_SECRET e META_TOKEN_ENCRYPTION_KEY ainda não cadastrados. Facebook ainda não conectado.
- Lojas fictícias removidas da produção. API de dashboard informa integração pendente, sem números inventados.
- Projeto antigo não excluído: recebimento e histórico ainda não migrados. Nenhuma cobrança ou evento criado.


## Atualização visual
- Layout inspirado na referência Utmify aberta pelo usuário: paleta azul-escura, menu estreito, filtros agrupados e cards em quatro colunas. Marca Verdefy preservada. Fórmulas mantidas; não há paridade visual/funcional integral com a referência.
- Desktop e viewport 390x844 conferidos. npm test (11) e check passaram.
- Deploy confirmado: https://6370c807.verdefy-painel.pages.dev. Atualização autenticada vista no navegador.


## Integração Meta em 2026-11-03
- Card Conectar com Facebook publicado em Integrações, com consulta autenticada de status via /api/meta/status.
- Deployment https://01f72d7f.verdefy-painel.pages.dev; conector 60a7ff82-d1aa-4d45-9bd6-deb94c5c9945.
- META_TOKEN_ENCRYPTION_KEY criada e cadastrada diretamente via stdin na Cloudflare, sem arquivo ou saída do valor. META_APP_SECRET ainda ausente.
- Callback Meta ainda precisa ser conferido/cadastrado; OAuth e listagem real de BMs/contas/campanhas não validados. 11 testes centrais, 9 de referência e check passaram.


- 2026-11-03: presença de META_APP_SECRET e META_TOKEN_ENCRYPTION_KEY confirmada por secret list, sem leitura dos valores. Callback https://verdefy-painel.pages.dev/api/meta/callback adicionado na Meta; UI confirmou alterações salvas. OAuth do proprietário e listagem real ainda pendentes.


- OAuth retornou exchange_failed após consentimento. Diagnóstico autenticado com client_credentials: HTTP 400, OAuthException, Error validating client secret. Token de usuário não obtido. Diagnóstico temporário removido do código; corrigir META_APP_SECRET na Cloudflare sem resetar chave Meta.


## OAuth real confirmado em 2026-11-03
- Após correção humana de META_APP_SECRET, OAuth retornou meta=connected e UI confirmou Facebook conectado.
- Catálogo autenticado carregou 3 BMs, 14 contas autorizadas; seletor atual apresenta 7 contas compatíveis com BRL/fusos previstos. Campanhas reais visíveis na lista de vínculos.
- Validade indicada pela Meta: 2027-01-02. Consulta de Insights e dashboard seguem pendentes: guard de lojas sem integração retorna 503 antes de consultar métricas.
- Nenhuma alteração de campanha, cobrança ou evento foi realizada.


- 2026-11-03: menu lateral expande em hover/focus e pode ser fixado; filtros compactos com Mais filtros. Referência Utmify capturada fora do código. Prévia e publicação verificadas; check passou. Deploy: https://66253d19.verdefy-painel.pages.dev.


- 2026-11-03: corrigida ocultação de contas USD no seletor. Catálogo de campanhas agora consulta todas as contas autorizadas. BM Edna validada na UI com 5 contas Escova USD. Consolidação financeira continua restrita a BRL/fusos previstos, sem conversão implícita. 11 testes centrais, 9 de referência e check passaram. Deploy https://8029e642.verdefy-painel.pages.dev.


- Busca por nome com lupa adicionada aos seletores de campanhas/produtos, mantendo seleção e consulta ao re-renderizar. Teste em prévia filtrou Loja A; npm test (11) e check passaram. Publicação https://534ed6c2.verdefy-painel.pages.dev. Verificação interativa final em produção limitada por timeout do navegador; import versionado para renovar cache.


- 2026-11-03: iniciada preparação de integração direta multi-gateway por webhook/API conforme docs/09-GATEWAYS-DIRETOS.md. MasterFy possui área de API/Webhooks; lista de gateways atuais pendente. Nenhum gateway conectado nem webhook modificado.


- Direção revisada: backend da loja confirma pagamento e envia venda ao Verdefy; não conectar cada gateway inicialmente. Código GOKOCO obtido por Git autenticado para inspeção, sem mudanças na loja. Arquitetura/evidência em docs/10-VERDEFY-TRACKING-LOJA.md. Novo recebedor/rastreador/CAPI ainda pendentes.


- Uso exclusivo do proprietário confirmado. Publicadas áreas UTMs (gerar/copiar parâmetros Meta) e Taxas (cadastro por gateway protegido por Access/origem, validando percentual e centavos). Configuração de taxas salva no D1; ainda não aplicada a pedidos, pois ingestão/migração pendente. 12 testes centrais e check passaram. Deploy https://38de7e45.verdefy-painel.pages.dev. Prévia iniciada, mas controle do navegador desconectou; QA visual final dessas áreas pendente.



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

- Publicação final desta etapa: https://84b293e5.verdefy-painel.pages.dev. Tela Taxas autenticada conferida, incluindo indicação de estimativa e ausência de segundo desconto. Evidência local verdefy-taxas-publicado.png, sem credenciais.
## Atualização visual e login — 2026-11-03
- Referência Utmify inspecionada no navegador, incluindo captura visual. Resumo sem tabela inferior de pedidos e sem tabela de campanhas; campanhas ficam em Meta Ads, pedidos na aba própria.
- Cabeçalho mostra faturamento do período carregado e botão Perfil para nome editável. Nome salvo somente no navegador (localStorage), ainda não sincronizado entre dispositivos.
- Login /login implementado após Access, ativado por ADMIN_PASSWORD em Pages Production; usa ADMIN_EMAIL existente, cookie assinado HttpOnly/Secure com 12h e limite de tentativas por IP. Access permanece obrigatório também para conectores. Não é substituição integral do Access.
- Usuário confirmou que cadastrará a senha diretamente na Cloudflare. Nenhuma senha definida pelo agente. A ativação depende do segredo e de publicação com essa configuração.
- 16 testes centrais, 9 de integração e check passaram. Prévia conferida e publicação confirmada: https://a2df11ad.verdefy-painel.pages.dev. Tela autenticada abriu; não foi realizado login real por senha pois segredo ainda não cadastrado.
`n- Cabeçalho ajustado conforme imagem: faturamento compacto / meta visual R$ 1M, barra proporcional, PT-BR e avatar com iniciais. Valor acompanha período/filtros, sem promessa de prêmios. Nome continua editável no perfil. Prévia e cabeçalho em produção conferidos; check passou. Deploy https://16286b7a.verdefy-painel.pages.dev.

- 2026-11-03: faturamento/perfil alinhados no extremo direito. Menu do perfil abre Meu perfil e Sair da conta; fecha ao clicar fora/Escape. Logout limpa cookie local e segue para logout Access. 16 testes e check passaram; menu e formulario de perfil conferidos em producao sem alterar nome nem encerrar sessao. Deployment https://82a33071.verdefy-painel.pages.dev.

- Botao PT-BR com bandeira SVG local substitui emoji, conforme referencia enviada. Aparencia apenas; idioma unico portugues mantido. Check, previa e producao conferidos. Deploy https://248b7611.verdefy-painel.pages.dev.
Tipografia inspecionada na Utmify via estilos computados: UberMove em titulos/controles, valores 24px peso600, titulo19.6px peso500, filtros12px. Aplicada aproximacao Manrope local (Google Fonts, OFL incluida), medidas e espacamento .14px. Check e previa passaram, CSS publicado conferido. Deploy https://907295e5.verdefy-painel.pages.dev.
Marca SVG original V adicionada: simbolo branco/azul sozinho no menu recolhido, Verdefy aparece em hover/foco/fixado. Previa fechada/expandida e producao conferidas; check passou. Deploy https://6821cb79.verdefy-painel.pages.dev.

- Funil redesenhado com curvas simetricas, colunas, percentuais sobre cliques e contagens inferiores; cores proprias preservadas. 17 testes/check passaram. Consulta D1 pelo plugin confirmou 25 vendas/25 IDs, todas com nome UTM, nenhuma com utm_id. Formato legado nome|ID observado e reconhecido por ID completo em campaignFor (teste prioridade/ID inexistente). Campanhas USD ainda nao entram na consolidacao financeira; nao afirmar atribuicao completa. API D1 via CLI retornou 7403, consulta pelo plugin autorizada funcionou. Deployment https://8e616a79.verdefy-painel.pages.dev.

- Integracoes reorganizadas em Anuncios/Webhooks/UTMs/Pixel, sem projetos/vinculos de campanha. API de credenciais por source (hash no D1, token exibido uma vez), revogacao, preferencias reais de contas e rastreadores publicos por dominio. Rastreador principal criado e instalado na loja; 1 visita real confirmada no painel, nenhum Purchase de teste. Guia docs/11-INTEGRACOES-VERDEFY.md. Receiver 498e620d-ca9e-4cc0-87d1-efb4a6be7fd9, Meta b081b676-34b7-4b18-8e99-23bbbb21a431. Tests centrais21/integracao9/adaptador4/multisite/check passaram. CAPI proprio e USD continuam pendentes.

- Publicacao final Integrações https://198be464.verdefy-painel.pages.dev. Conferencia autenticada: perfil Welliton, 3 BMs/14 contas, Webhooks25 vendas e Pixel1 visita real com ultima visita. API de integracoes no hostname alternativo sem sessao401; loja200. Credenciais criadas/revogadas apenas nos testes isolados, nenhum token novo de producao emitido pelo agente. Fonte existente mantida. Evidencias locais verdefy-integracoes-anuncios.png/verdefy-rastreador.png.

- Refinamento visual moderno: camada modern.css com paineis azul-escuros, bordas e sombras discretas, cantos arredondados, hierarquia tipografica, controles e abas consistentes e icones SVG no menu. Alteracao visual sem formulas/contratos. Check passou; previa e estilos autenticados em producao conferidos. Deployment https://d80019f4.verdefy-painel.pages.dev.

- Login proprio ativado por solicitacao explicita do proprietario. ADMIN_PASSWORD cadastrado como segredo no Pages; SESSION_SIGNING_KEY aleatoria separada no Pages/Meta. Access intersticial substituido por politica bypass apenas apos testes do login/backend; /login publico, API sem sessao401 e assets privados protegidos por sessao assinada. Logout volta para /login. Login real no dominio e status Meta autenticado confirmados.22 testes/9 integracao/check passaram. Deployment b62924ae, Meta71c4b5c2-7dfb-47a9-a207-b50a38dfd4a1. Guia docs/12-LOGIN-PROPRIO.md. Nenhuma senha gravada no repositorio.

- Menu: hamburguer substituido por botao circular junto a marca. Quando fixado (bolinha preenchida), header/main deslocam para a direita; hover continua sobreposto somente no modo nao fixado. Preferencia persiste no navegador. Check passou. Previa confirmou fixar/desfixar e persistencia; producao mediu menuRight238/mainLeft238/headerLeft262, sem sobreposicao. Deployment https://8d520428.verdefy-painel.pages.dev.

- Menu nao fixado agora expande com hover ou foco visivel de teclado, sem manter aberto pelo foco de um clique. Teste real: clicar Pedidos, mover mouse sem clicar fora manteve foco em orders e menu recolheu80px; fixado permaneceu238px. Check passou, previa/producao conferidas. Deploy https://63601133.verdefy-painel.pages.dev.

- Area Campanhas adicionada abaixo de Resumo, com Contas/Campanhas/Conjuntos/Anuncios, filtros e navegacao por IDs exatos. Consultas reais USD na moeda original nesta area, sem conversao implicita nem lucro misturando moedas.24 testes/9 integracao/check passaram. Validacao real14 contas, campanha escolhida4 conjuntos e conjunto3 anuncios; venda recebida atribuida a Img1 por ID. API anonima401. Painel41198974 e conector9b628aa0-1077-4fce-a86d-2ad79b7ba1d8. Guia docs/13-CAMPANHAS-META.md.

- 2026-11-04: publicacao final da area Campanhas confirmada em 41198974; status herdados de campanha/conjunto pausados traduzidos e incluidos no filtro Pausados. Conferencia autenticada no dominio principal.

- 2026-11-04: Resumo libera leitura USD/outros fusos, gastos separados por moeda sem conversão implícita. Campanhas ganhou períodos de até 36 meses, Compras Meta, cores financeiras, interruptor e editor restrito de orçamento. Editor real identificou ausência de ads_management: escrita depende de novo consentimento; nenhuma campanha alterada. Prévia revisou orçamento apenas simulado; 31 testes centrais/9 integração/check passaram, POST sem sessão401. Painel8efbab66, Meta7645b646-6bf7-4e32-a4b7-8ee708fb9529. Guia13 atualizado.

- 2026-11-04: auditoria de conexões confirmou 25 vendas distintas (FlevoPay13, MasterFy8, UniPay2, IronPay1, VenusPay1) e3 visitas reais. Pages GOKOCO preserva UTMIFY_API_TOKEN e VERDEFY_SALES_TOKEN; não possui FB_ACCESS_TOKEN entre os segredos listados. Envio Meta atual depende do fluxo Utmify; não habilitar CAPI paralelo sem validar destino/deduplicação. App Meta tem ads_management disponível para teste, mas login config1827886051746095 solicitava só ads_read/business_management. Terceira opção preparada no editor, sem salvar, aguardando confirmação do proprietário por exigência do controle do navegador para ampliar acesso.

- 2026-11-04: proprietário confirmou salvar ads_management e renovar conexão. Clique em Salvar não trouxe confirmação; ao recarregar, sessão Meta estava expirada. Login do perfil Welliton foi aberto e pede senha; aguardando proprietário entrar, sem pedir senha no chat. Não declarar configuração persistida nem permissão concedida. Inspeção somente leitura da Utmify confirmou Pixel Escova apontando para Meta1542362403143695, Purchase somente vendas aprovadas, valor da venda; nada alterado na Utmify.

- 2026-11-04: após novo login do proprietário, login config1827886051746095 foi salva com ads_management+ads_read+business_management. OAuth renovado no Facebook e3 BMs atuais selecionadas; acesso automático a BMs futuras não selecionado. Servidor /api/permissions confirmou canManage:true. Editor real da campanha10/10 CBO Bid Cap abriu com orçamento diário atual US$5,00 e revisão habilitada. Nenhuma alteração de campanha nem orçamento executada. Evidência verdefy-meta-edicao-autorizada.png. CAPI próprio continua pendente; envio Utmify preservado.

- 2026-11-04: seleção de campanhas e ações em lote (ativar/pausar/orçamento CBO) publicadas66546a2a. Até50, revisão por campanha, ABO ignorada no orçamento e execução sequencial interrompida na primeira falha. Textos Ativo/Pausado removidos ao lado da chave.33 testes/9 integração/check passaram. Produção selecionou3 campanhas USD e abriu editor em lote sem enviar alteração; POST anônimo401. Evidência verdefy-campanhas-lote.png. Nenhum status/orçamento real modificado.

- 2026-11-04: chaves individuais de conjuntos/anúncios e identidade esmeralda publicadas02264ed4; conector69fe60e1-635c-46ee-82f5-5eeebe61b39c.35 testes centrais/9 integração/check passaram. Prévia verde conferida; produção leu editores de conjunto120249651978290694 e anúncio120249652037910694, com status herdado CAMPAIGN_PAUSED informado e sem POST de alteração real. API sem sessão401, login200. Orçamentos/anúncios existentes preservados.

- Publicação final da identidade esmeralda:2ecfe2a5. URLs dos estilos/logo/funil versionadas para atualização nos navegadores que mantinham o tema azul em cache. CSS verde e editores reais de conjunto/anúncio conferidos no domínio principal.

- 2026-11-04: temas Claro/Preto/Esmeralda e acabamento com relevo, luz e sombras publicados em6a74439b. Seletor ao lado do usuário, preferência por navegador aplicada antes do CSS e preservada após recarregar; respeita redução de movimento. Prévia desktop e cabeçalho390px conferidos; produção autenticada conferiu os três temas e persistência Esmeralda. Check passou. Mudança visual, sem alteração de campanhas, vendas ou autenticação. Evidência verdefy-black-esmeralda-temas.png.

- 2026-11-04: proprietário esclareceu que o fluxo desejado inclui confirmação manual do admin existente, enviado hoje à Utmify. Espelho adaptado para source gokoco com confirmationSource=admin/confirmedByProvider=false; automáticos preservam consulta ao gateway. Rastreio manualExternal excluído. Sem reenviar Purchase/contatos pela sincronização. Painel480d9c73, receiver c6e4793e-6310-46f2-869b-acbf2ed3ac6b, loja13a64c6e, commit3a5760d. Atualizações remotas e47bb74/e0e5aba incorporadas via rebase.36 testes centrais/9 integração/5 adaptador/multisite/check passaram; build loja passou. Suíte ampla scripts da loja apresenta falhas preexistentes, incluindo expectativas antigas do reconciliador para rota video; não foi alterada nesta tarefa. Pedido real de hoje identificado, aguardando comprovar espelhamento pela rotina. Não afirmar equivalência com3 vendas/R$77,74 até reconciliar origem e período.

- Confirmação real posterior: rotina recuperou pedidos antes ineligible, incluindo b651bbfe de hoje; D1 confirmou3794 centavos, confirmationSource=admin e UTMs campanha120250073311300694/anúncio120250073349610694 preservadas. Produção autenticada Hoje mostrou faturamentoR$37,94 e1 aprovada. Evidência verdefy-venda-admin-confirmada.png. Publicação final loja da542a5d/commit5e6ae4b; fase Verdefy isolada do fluxo de contatos. Testes específicos do reconciliador2 passaram após atualizar expectativas de rota video já existente e fase nova. Total3/R$77,74 da imagem ainda não reconciliado; não declarar igualdade com Utmify.

- Tokens API: gerador existente tornado explícito em Integrações > Webhooks/API > Criar token de API, com orientação Cloudflare e token mascarado/copiar uma vez. Credencial atual preservada; nenhuma chave de produção criada/rotacionada.36 testes/check passaram. Prévia conferida visualmente (mock de recebimento sem fixture receipt, erro preexistente); produção autenticada mostrou37 vendas recebidas e instruções. Publicação d3e1a936; CAPI próprio ainda pendente. Evidência verdefy-tokens-api.png.

- Migracao Meta solicitada: leitura de metadados Cloudflare confirmou ausencia FB_ACCESS_TOKEN/FB_PIXEL_ID/PURCHASE_DELIVERY_MODE no Pages da loja. Protecao preparada localmente em purchase-tracking.js: nao redirecionar compras com estado Utmify para Meta e corte temporal PURCHASE_MIGRATION_AT.2 testes isolados migracao e5 adaptador passaram. Nao publicado/ativado; aguardando proprietario cadastrar FB_ACCESS_TOKEN diretamente na Cloudflare. Nenhum Purchase enviado. Fluxo Utmify preservado.

- 05/11/2026: validacao privada Meta executada com sessao admin do proprietario, Graph Pixel1542362403143695 retornou codigo100; sem Purchase.38 vendas unicas no D1, historico parcial e taxas ausentes. Diagnostico/protecao migracao publicadosbc4b02f3, commitcbfe7db; Utmify ativa. Relatorio docs/15-VALIDACAO-MIGRACAO.md, evidencia verdefy-validacao-meta.png. Nao homologado como substituicao integral.

- 05/11: corrigido corte de7 dias na fila de espelhamento; busca historica sem corte em lotes3, preservando confirmacao/idempotencia. Publicacao loja5e5b4fbe/commit265478f; D1 avancou38 para44 recebimentos reais. Proprietario informou7,99%+R$1,49 e impostoMeta12%; regras salvas para7 gateways suportados, modelo/textos/testes ajustados a12%.36 testes/check passaram, painel e30d349b. Historico ainda em andamento, Pixelcodigo100 nao resolvido, pendentes/estornos/reentrega ainda sem consolidacao. Utmify preservada.

- 05/11: Pixel1542362403143695 confirmado no Gerenciador de Eventos do proprietario. Diagnostico adicional GET /me confirmou token reconhecido; GET Pixel segue100. Nao interpretar100 como token invalido. Proprietario optou gerar credencial nesse Pixel e substituir segredo pessoalmente por exigencia da politica do navegador. Utmify continua ativa. Fallback financeiro1,99 corrigido1,49;36 testes/check passaram; painel8e081465. Diagnostico loja499bc95a, commit7012a24. Estados pendentes/estornos/reentrega continuam pendentes; nao declarar tudo corrigido.

- Proprietario informou substituicao deFB_ACCESS_TOKEN. Loja republicada a9983d1e para carregar segredos atuais. Contagem fonte84 pedidos espelhados; Utmify permanece ativa. Validacao GET Pixel nao equivale a teste de permissao CAPI; nao solicitar novas rotacoes apenas por codigo100 sem investigar escopo.

- Direcao final: tracking e CAPI centralizados no Verdefy, loja somente script/UTMs/tokenVerdefy. Nao continuar arquitetura comMeta token no backend da loja. Preparada localmente consulta autenticada Pixels por conta viaOAuth existente (/api/meta/pixels), sem alteracao de permissoes nem envio;36 testes/9 integracao/check passaram. Nao publicado ainda. Guia docs/16-TRACKING-CENTRALIZADO.md. Coletor deCheckout/filaCAPI/vinculo de destino e migracao permanecem trabalho a implementar, Utmify ativa.

- Tracking central implementado/publicado: docs/16-TRACKING-CENTRALIZADO.md.39 testes/9 integracao/check passaram; RPC real connected:true,499 vendasD1. Zero destinos/zero eventosCAPI; Utmify ativa. Login do Verdefy no navegador atual solicitado ao proprietario para conferir Pixels porOAuth; configuracao real de destino e aceitacaoMeta pendentes. Site-source remoto avancou d7a40f6 por alteracoes do proprietario; nenhuma alteracao/deploy da loja nesta etapa.

- Sessao autenticada correta localizada no Chrome Wellington(browser4). UI real listou ContaEscova1 e PixelEscovaSecadora1542362403143695 viaOAuth Verdefy. Destino salvo em pausa para rastreador98988e4c-9c44-4d29-afea-9759b20d8604, sem ativar nem enviar evento. Evidencia verdefy-tracking-central-publicado.png. Conexao OAuth central funciona para consulta desse ativo; capacidadeCAPI de escrita segue sem comprovacao real. Utmify preservada.

- 05/11: retomada confirmou 500 vendas no D1, destino central desativado/cutoff0 e fila CAPI vazia. Corrigido localmente uso indevido do hash do pedido como external_id: deduplicacao continua no event_id; identificador de comprador nao e inventado. Tres testes CAPI/check passaram. Correcao ainda nao publicada. Loja limpa, main atrasada12 commits; preservar e atualizar antes de modificar. Remote Desktop Commander indisponivel nesta sessao. Migracao e escrita Meta ainda nao homologadas; Utmify permanece responsavel pelo envio.

- 05/11: correcao external_id publicada no verdefy-sales, versao e2c7457e-4ed1-447c-ad27-7c06154deadb, apos testes CAPI/check e dry-run. Login200, API privada401 e receiver sem credencial401. D1:500 vendas, fila0, destino pausado. Sem escrita Meta/compra ficticia. Migracao ainda depende de preservar dados browser no payload de compra e homologar entrega real; nao desligada Utmify.

- 05/11: pesquisa publica e inspecao real Utmify Webhooks/UTMs/Pixel realizadas sem mudar credenciais ou configuracao da referencia. Publicado painel5ff33fda: seletor de oferta e copia do script Verdefy diretamente em Integracoes>UTMs; mesmo script de captura ja existente, sem segundo carregador. Check passou; sessao autenticada confirmou rastreador principal, snippet correto e botao habilitado. CAPI permanece pausado/nao homologado.

- 05/11: proprietario solicitou explicitamente excluir Worker legado verdefy-ingest. Busca em dist/services/adaptador da loja nao encontrou referencias. Exclusao sem force confirmada Cloudflare; consulta posterior retornou10007 Worker inexistente. Sales c42e997e preservado; Pages/Meta nao alterados. Nao equivale a homologacao CAPI.

- 05/11: ciclo de estados publicado. Recebedor a26e3e2d-d48c-490b-9e8b-423bb5631108 aceita pending(Pix gerado pelo gateway)/expired/paid/refunded com identidade source+orderId, avanco monotonico (pendente atrasado nao reverte pago nem estorno), sem duplicar receita. Nova tabela verdefy_pix_orders; backup D1 anterior fora do Git em Downloads/verdefy-backups. Purchase central usa event_id fornecido pela origem (loja envia pix_<orderId>, mesmo do Pixel do navegador), somente confirmacao do gateway; confirmacoes do admin registram venda sem CAPI (admin_confirmation). Motivos de nao enfileiramento retornados (no_tracker, inactive, before_cutoff, origin_mismatch); capi_attempts registra aceito/recusado/incerto com codigo Meta, sem dados pessoais. Acao deactivate-destination pausa e cancela pendencias (rollback). Eventos de navegador (PageView/InitiateCheckout) so entram na fila com CAPI_BROWSER_EVENTS=true para nao duplicar o fbq sem event_id. Credencial pode ser criada para origem existente (mesma source) sem duplicar pedidos.

- 05/11: funil alimentado por Pix gerados reais pela data de geracao; aprovados pela data de pagamento; estornos marcados sem sumir o registro. Pedido aparece uma unica vez na lista. 47 testes centrais/9 integracao/9 adaptador/check passaram; teste ponta a ponta loja->recebedor->fila coberto em isolado. Painel8e45b3dd, sales a26e3e2d, loja commit0d090d8 deployment95e9a3cb. Sem sessao: / redireciona login, APIs 401, receiver 401/404, tracker.js 200. Cron atualizou capi_health. D1:500 vendas, pix_orders0 (preenche em pedidos reais novos; historico de Pix nao reconstruido), fila CAPI0, destino pausado. Falhas preexistentes da loja (4 em purchase-routes, import em purchase-tracking) inalteradas.

- 05/11: ALERTA - dominio gocoko-tiktok.shop retorna NXDOMAIN sem NS/SOA (1.1.1.1 e resolver local); gokoco-tiktok.pages.dev responde200. Origem do rastreador e campanhas apontam para o dominio proprio: checkout real, script e envio ficam indisponiveis ate o registrador/DNS serem corrigidos pelo proprietario. Fora do codigo; nenhuma alteracao de dominio feita.

- 05/11: CAPI central segue pausado e sem comprovacao de entrega Meta; Utmify permanece o emissor. Corte depende de revisao com o proprietario: modo Utmify desativado, pedidos em andamento, Purchase so apos pagamento, rollback pela nova acao de pausa. Pendentes: comprovacao real apos corte, voltagem de PageView/IC central opcional, mapeamento de estorno da Utmify fora do escopo.

- 05/11: revisao independente confirmou destino CAPI pausado/fila e tentativas vazias,11 Pix(10pendentes/1pago),1sem tracker. Publicada4cd184d6: pagamento preserva UTMs/tracker do Pix anterior somente por source+orderId exatos; nao infere nem corrige historico sem prova.48 testes/check/dry-run passaram; receiver anonimo401. Regra de admin preservada: auto-review bloqueou ampliacao CAPI manual por AGENTS; solicitada decisao explicita. Dominio configurado NXDOMAIN; solicitada grafia do dominio atual. Nenhum eventoMeta enviado.

- 05/11: proprietario confirmou dominio real https://gokoco-tiktok.pages.dev e autorizou explicitamente CAPI para confirmacoes manuais do admin. Receiver6c632cad aplica regra restrita existente gokoco/admin e preserva confirmationSource;48 testes passaram. Backup D1 fora do repositorio; origem do rastreador principal alterada de dominio antigo para pages.dev. Loja commit2e1cbbd ajusta carregador, push realizado; publicacao automatica em verificacao. Destino Meta segue pausado; nenhum evento real enviado.

- Confirmacao: Pages da loja publicou ada2343b/commit2e1cbbd; consulta HTTP200 ao script publico confirmou pagesOrigin=true. Sem geracao de Pix nem evento Purchase de teste.

- 05/11: usuario criou credencial GOKOCO comparacao Verdefy e informou cadastro Cloudflare. Metadados D1 confirmam credencial ativa/source gokoco, sem leitura do token. Republicacao sem mudanca de codigo commit3355dff/deploy99a64032 para carregar segredos atuais, loja/login HTTP200. Destino central pausado para comparacao com Utmify. Nao comprovado novo recebimento autenticado com essa credencial; nao criada compra ficticia.

- 05/11: PWA e notificacoes publicados Pages6edd8c2b/Sales4deaea54. Menu Instalar app, manifest/icones, tela offline sem cache privado, API push com sessao/origem e fila deduplicada para Pix/pago. Chave privada somente Cloudflare.50 testes/9integracao/check; mobile390x844 e assets200/API401 conferidos. Zero dispositivos/nenhum push real. Entrega no celular ainda depende da instalacao/permissao e evento legitimo. Guia17. CAPI Meta pausado. Revisao automatica inicial exigiu auth explicita; implementacao ajustada e aprovada.

- Teste real do proprietario: Pix recebido,1assinatura e1aviso uncertain. Corrigido redirect:error nao suportado em Workers para manual; testes push/check/dry-run passaram. Aviso real reprocessado uma vez: provedor recusou e assinatura foi removida (ramo404/410). Adicionado registro de HTTP/motivo padronizado sem dados sensiveis, Sales02064b43. Zero dispositivos, aviso pendente aguardando reinscricao do mesmo aparelho; solicitada desativacao/reativacao no app. Nao afirmar entrega no celular. Nenhum pagamento alterado/nenhum evento Meta.

- Apos proprietario desativar/reativar notificacoes:1dispositivo reinscrito, aviso do Pix real passou de pending para accepted pelo provedor. Falta confirmacao visual do proprietario no celular; nao reenviar aviso aceito.

- Proprietario confirmou chegada da notificacao no celular. Em seguida solicitou titulo Pix Gerado - Verdefy e corpo Valor:R$ do pedido. Implementado para novos avisos (pagos:Venda Aprovada - Verdefy), centavos inteiros/BRL e formatacao pt-BR testados, sem nomes. Push tests/check/dry-run passaram; Salesf4035c3f/Pages7e06b701 publicados. Nenhum aviso antigo reenviado.

- 06/11: publicado Pages3e3101cc com conversao USD->BRL pela ultima PTAX de venda BCB disponivel (data/taxa explicitas, cotacao atual aplicada ao periodo); contas Meta preservadas, editores de gasto mantem moeda nativa e revisao. Corrigido guard projects.length que ocultava Pix/pendentes do recebedor; reentregas removidas do resumo/catalogo. Lapis abre editor opcional com catalogo da referencia, arraste/setas/largura/remover/salvar/cancelar/redefinir; preferencia local separada desktop/mobile. Fontes ausentes sinalizadas, sem valores inventados.55 testes/9integracao/check; previa desktop/mobile e publicacao autenticada verificadas. Ontem:4iniciadas/3pendentesR$214/1aprovada; gastoBRL/ROI/lucro disponiveis. APIs anonimas401/login200. CAPI seguepausado; loja/anuncios nao alterados. Guia18.

- 06/11 tarde: retomada leu500vendas, ultimo pagamento05/11,13Pixpendentes,3avisos accepted e1aparelho; admin Hoje0pagos e alerta de limitacao temporaria do gateway. Nenhum pagamento gerado/alterado. A pedido do proprietario, removidos subtitulos fixos do resumo/cards/funil, linha de atualizacao e faixa informativa de cambio/fuso; explicacoes preservadas em title dos rotulos/Atualizar, erros e falha cambial continuam visiveis.55testes/check e previaisolada passaram; Pages81b4f091 publicado. CAPI preservadoempausa.

- 06/11: Pages e3e6f067 publicou ordenacao de cabecalhos em Contas/Campanhas/Conjuntos/Anuncios e tabela Meta Ads. Setas alternam crescente/decrescente, valores numericos/datas originais sem parse de moeda formatada, nomes pt-BR naturais, indisponiveis por ultimo e empates estaveis. Estado por tabela preservado durante filtros/refresh da sessao; selecoes e acoes Meta permanecem independentes.57 testes/check; previa validou alternancia alfabetica e indicadores em todos os niveis. Nenhuma alteracao de anuncio ou consulta extra a provedor ao ordenar.

- 06/11: a pedido do proprietario, aparencia limitada a Claro e Escuro. Claro: branco suave/cards brancos/menu verde floresta. Escuro: canvas quase preto/cards grafite/destaques verdes. Opcao Esmeralda removida; preferencia antiga emerald migra para black sem perder layout, light/black preservadas; novos navegadores iniciam Claro. Seletor sol/lua com escolha persistida por navegador e sincronizacao entre abas. Contraste da marca, textos auxiliares, campos e percentuais do funil conferidos.57testes/check, verificacao isolada da migracao e previa desktop390mobile passaram. Pagesffa8c46b publicado; backend/vendas/Meta inalterados.

- 06/11: implementado contraste Verde solido aprovado nas previas Claro/Escuro. Abas Contas/Campanhas/Conjuntos/Anuncios selecionadas usam fundo#087f53/textobranco; nomes clicaveis brancos noEscuro e verdeescuro noClaro, setas de navegacao, linhas alternadas suaves noClaro. Somente CSS/index; nenhuma mudanca de dados ou anuncios. Check e previa dos dois temas conferidos por screenshot/estilo calculado; Pages7f2ba3fb publicado.

- 06/11: contas de anuncio exibem account_status1 como Ativado/bolinha verde e2 como Desativado/bolinha vermelha, nos dois temas. Outros codigos preservados com indicador neutro; ausenteNao informado. Ordenacao usa o novo rotulo. Check/previa passaram, Pages3ed23013 publicado. Sem alteracao de status naMeta.

- 06/11: corrigida divergencia visual apontada pelo proprietario entre a previa Verde solido e o temaEscuro publicado. Superficies antes grafite-esverdeadas agora preto/carvao neutros(canvas#080a09,surface#171a19,top#1d201f), removido brilho verde de fundo/primeirocard, header/sidebar/table ajustados. Verde restrito aos destaques/controles/metricas positivas; Claro preservado. Check e previa conferidos; Pages7cb509d4 publicado.

- 06/11: funil recebeu gradiente Floresta e Tangerina escolhido pelo proprietario: #047857,#16A34A,#65A30D,#D5A312,#F97316 em0/25/50/75/100%. Mesma paleta Claro/Escuro; curvas, percentuais, contagens e filtros preservados. Os100% das imagens eram apenas ilustrativos e nao foram inseridos nos dados. Check e previa dos dois temas conferidos; Pageseec7bb1f publicado.


## Editor redimensionavel e lucro horario — 06/11/2026
- Publicado Pages f25a7e95; conector Meta 4a0f14f7-fd7c-4b33-8d77-464fad4e1d4f. Guia: docs/18-EDITOR-E-CAMBIO.md.
- Alca inferior direita permite largura e altura por arraste/teclado, com Salvar/Cancelar e migracao compativel do layout. Corrigida aplicacao de ordem/tamanho sob CSP por CSSOM, sem enfraquecer a politica de seguranca.
- Lucro / Horario conectado aos gastos reais Meta por hora e pagamentos por paid_at; 24 barras, Liquido/Bruto, BRL, imposto 12%, fuso Fortaleza, limite31dias; falhas explicitas. Consulta opcional, apenas para card selecionado.
- 62 testes centrais,9 integracao,check; previa desktop/mobile e producao autenticada. Hoje/ontem com dados reais; soma das barras de ontem conferiu com gasto R$93,47 e lucro -R$71,29 do resumo. APIs privadas401 sem sessao, login200.
- CAPI permanece pausado (consulta agregada enabled0), Utmify preservada. Loja/recebedor/segredos/anuncios sem alteracoes. Nenhuma cobranca ou evento ficticio.


## Editor livre de cards — 06/11/2026
- Publicado Pages abcba212; guia docs/18-EDITOR-E-CAMBIO.md atualizado. Somente X no topo; arraste opaco com espaco reservado e reencaixe dos vizinhos.
- Dimensoes independentes em pixels; redimensionamento continuo, sem saltos por colunas/linhas. Preferencias antigas preservadas no mesmo armazenamento; width/height adicionados ao salvar.
-66 testes centrais,9 integracao,check45scripts. Previa desktop/toque390x844, salvar/reload/cancelar; producao confirmou passos de1px no funil e card opaco durante movimento. Testes visuais descartados por Cancelar, preservando organizacao do proprietario. Login200/API401 sem sessao.
- Apenas editor/layout alterados; loja, recebedor, conector Meta, dados financeiros e tracking preservados. Nenhuma cobranca, contato ou evento criado. Previa encerrada.


## Correcao do layout durante carregamento — 07/11/2026
- Publicado Pages015d0d40. HTML/CSS inicial ja apresenta composicao oficial; editor aplica layout salvo antes das APIs. Removido flash de placeholders antigos com funil sobreposto.
- Dados pendentes/indisponiveis usam travessao, sem zeros inventados; erros preservam cards e medidas. Tema/default e ordem dos modulos inicializados de forma consistente. Personalizacoes mantidas.
-66testes centrais,9integracao,check45scripts. Previa: antes dos scripts, APIs lentas14s, erro503, mobile390x844 sem colisao. Producao:17cards com posicoes exatamente iguais antes/depois dos dados; login200, APIs privadas401 sem sessao.
- Apenas frontend/previa e documentacao alterados. Loja/recebedor/conector/segredos/formulas/Meta preservados. Evidencia verdefy-carregamento-organizado.png fora do repositorio. Previa encerrada.


## Carregamento progressivo e consultas rápidas — 07/11/2026
- Publicado Pages056c6a0c e Meta fdc7e1ed-8fdf-44c4-a06d-5b8c1f79f3a5. Guia docs/19-DESEMPENHO-DO-PAINEL.md. Vendas independentes da Meta; catálogo/resumo concorrentes; horário separado e alinhado ao mesmo snapshot de vendas. D1 sem schema repetido e leituras concorrentes.
- Cache Meta privado no servidor até60s, isolado por conexão/parâmetros após autenticação; horário real visível e Atualizar força consulta. Erros não viram zero; sem persistência privada adicional no navegador.
- Real: antes8,1s até valores; final vendas215/216ms, resumoMeta3.457ms frio/811ms na reabertura. Atualização forçada confirmada.77testes+9integração+check45scripts; prévia lenta/falha/mobile e APIs401 sem sessão. Evidência verdefy-carregamento-rapido.jpg fora do repositório.
- Loja/recebedor/segredos/anúncios/CAPI e fórmulas preservados. Utmify permanece ativa. Nenhum evento fictício. Prévia encerrada.


## Auditoria de substituição Utmify — 07/11/2026
- Relatório docs/20-AUDITORIA-PARA-SUBSTITUIR-UTMIFY.md. Leitura autenticada Utmify/Verdefy, configuraçãoCloudflare e agregadosD1; sem alteração de operação/deploy. DestinoMetaenabled0/cutoff0, fila/tentativas vazias;500recebimentos e1credencialativa, rastreadorpages.dev.
- Bloqueadores: corte/modeVerdefy explícito sem fallback para FB_ACCESS_TOKEN, coberturaVideo separada e rotaslegadas sem validação de pagamento (reprodução isolada, zero chamadas produção), recuperação dafila e prova realPurchase. Diferenças de taxas/ROI documentadas.
-77centrais+9integração+check passaram; loja15passaram/1falhou por import relativo em dataURL no carregador purchase-tracking.test.mjs. Nenhuma compra/evento/anúncio alterado. Utmify mantida; não homologado para corte definitivo.


## Correção pré-troca — etapa1 — 07/11/2026
- Loja: rotas legadas /video/api/utmify-order e /video/api/fb-purchase encerradas com410/no-store, sem ler credenciais/corpo nem enviar eventos. Handlers protegidos também quando reutilizados. Fluxos canônicos internos permanecem.
- Corrigidos carregador purchase-tracking, mocks de listagemOR, contextoPRODUCTS, verificação de link de rastreio e configuraçãoSITE_URL nos testes do reconciliador.55testes selecionados passaram; multisite e check central passaram. Nenhuma cobrança ou evento fictício.
- Antes de publicar, fetch encontrou4commits remotos novos até5a964c4. Integração preservou migraçãoWorkers, imagens e endpoints loja-oficial. Proprietário confirmou que usa https://gokoco-tiktok.loja-oficial.workers.dev nos anúncios. Commits5ca82ee/8d4accc/2ff079b enviados; WorkersBuilds8d4accc publicou versão ccfff6c4-bd06-4578-babc-e8fbaba3934b. Endpoints410, páginas principal/pagamento/tl/video200, admin401 sem sessão. Commit2ff079b somente testes/documentação, nova execução automática acompanhada separadamente.
- APICloudflare mostrou Worker principal sem segredos de banco/login/gateway; Pages preserva os segredos antigos. Proprietário respondeu Vou cadastrar no Worker, ainda sem confirmação de conclusão. Não afirmar checkout funcional enquanto isso. Não foram lidos/redefinidos valores secretos.
- Namespace da conta passou para loja-oficial.workers.dev. Verdefy-sales nesse endereço responde200 para tracker válido; hostname joazinhisonetinho44 não conectou. Painel/configuração/scripts ainda têm referências antigas e tracker limitado ao originpages.dev: atualizar e testar no próximo passo antes da migração central. Reconciliador em produção preservado (Pages antigo); não publicou o ajuste remoto que o apontaria ao Worker sem segredos.
- Utmify ativa, CAPI central não ativado. Etapa1 do bloqueio publicada; corte e compra real continuam pendentes. Relatório da loja CORRECAO-TRACKING-ETAPA-1.md. Evidência verdefy-etapa1-rota-bloqueada.jpg fora doGit. Prévia encerrada.

- Fechamento automático confirmado: WorkersBuilds2ff079b concluiu sucesso; versão b63b2708-4ce9-40d6-88f7-b5f28a18af6f ativa100%. As duas rotas continuam410 com código legacy_purchase_route_disabled.


## Credenciais do Worker como Secret — 07/11/2026
- A pedido explícito do proprietário,20bindings plain_text de credenciais do Worker gokoco-tiktok foram convertidos para secret_text preservando exatamente os valores fornecidos, apenas em memória no conectorCloudflare. Sem valores em arquivos/logs/chat; nenhuma senha/token foi regenerado.
- Conversão atômica por PATCHsettings, preservando todas as33bindings (20Secrets+11variáveis comuns+ASSETS+PIX_RATELIMIT). URLs/IDs/origem/remetente permanecem variáveis comuns. PUTsecret e PATCHsecrets-bulk recusaram conflito de nome antes da conversão, sem efeitos.
- Versão ativa100%:2f896b0f-c9fc-46bf-afc3-f94b8d27f9b2. Readback confirmou20Secrets e nenhum nome de credencial selecionado em plain_text. Principal/pagamento200, admin401 sem sessão, atalhos antigos410. Nenhum evento/cobrança/login de cliente foi gerado.
- Presença das credenciais agora confirmada; valores/autorizações de banco/gateway, origem de tracker e modo central ainda dependem de validação própria. Não se afirma migração completa; Utmify e CAPI central não alterados nesta etapa.


## Integração pré-troca — etapa 2 — 07/11/2026
- Preparação publicada: loja aca823a/versão1542300d, reconciliador375cffd0, Sales1ce34144, Meta84be2f33, Pages1daefbb3. Relatório docs/21-PREPARACAO-DA-TROCA-VERDEFY.md.
- Diagnóstico privado real autenticado passou seis verificações: login/banco/token/origem/cron/destino. Corrigida comunicação Workers por bindings privados; nenhum token regenerado;20Secrets preservados. OAuth lista o Pixel1542362403143695.
- Domínio principal do tracker alterado para loja-oficial, aliasPages exato preservado. Filas CAPI/push com lease/retry seguro, SPA e coberturaVideo, modoVerdefy explícito sem fallback preparados. 84centrais+9integração+65loja+check/build/prévia passaram; APIs401/login200/tracker200.
- Utmify permanece emissor atual; central enabled0/cutoff0, fila e tentativas vazias.500recebimentos/14Pix. Corte coordenado e comprovação de Purchase legítimo ainda pendentes; não homologado para remover Utmify. Limitações financeiras, histórico e browserSDK no relatório. Sem cobrança/evento/anúncio fictício. Prévia encerrada.

Final follow-up: documentation/test-label commit a25cda808c50165c149e335f288b72df9a4b7491 also built successfully (78b79f1b-8703-467d-92b2-7a61aac20383); runtime3f683912-07e1-4044-a9aa-f9016ecdf60f active100%. No functional changes after authenticated six-check verification. Cutover approval requested; pending, no sender switch performed.


## Corte autorizado e aplicado - 07/11/2026
O proprietario autorizou explicitamente trocar o emissor Purchase para Verdefy, apenas pagamentos novos. Configuracao do Worker alterada sem deploy de codigo: PURCHASE_DELIVERY_MODE=verdefy; PURCHASE_MIGRATION_AT=2026-11-07T21:24:18.515Z (18:24:18 America/Fortaleza). Secrets20 e37bindings preservados. Versao e6592636-543b-4a24-ab31-6a35724986e4 ativa100%.

Destino central do rastreador98988e4c-9c44-4d29-afea-9759b20d8604, conta1966409300708807, Pixel1542362403143695 ativado enabled1 com cutoff1794086658515. Ativacao concluiu pelo conectorCloudflare apos travamento da confirmacao no navegador; destino e saude OAuth conferidos antes. Navegador novo confirmou Pixel ativo e diagnostico privado com seis verificacoes positivas/Envio atual:verdefy. Nenhuma chave regenerada ou historico reenviado. Utmify deixou de ser o destino de pagamentos da loja; credenciais e scripts antigos preservados para rollback. PV/IC nativos Meta permanecem.

Consulta apos ativacao: zero pagamentos no D1 desde o corte, filaMeta0/tentativas0. Portanto nao houve recibo no intervalo de configuracao a recuperar e NAO se afirma Purchase aceito pela Meta. Proxima compra legitima confirmada no gateway deve ser acompanhada no Verdefy, push e Meta. Nao gerar cobranca/evento ficticio para provar isso. Cancelar assinatura/remover scriptsUtmify definitivamente ainda nao foi feito.

Rollback: pausar primeiro destino central no painel, confirmar cancelamento das pendencias ainda nao enviadas, depois restaurar PURCHASE_DELIVERY_MODE=utmify. Nao reenviar historico nem eventos uncertain/accepted sem revisao individual. A configuracao usa keep_vars=true para preservar modo/corte em deploys futuros. Evidencias fora doGit: verdefy-envio-central-ativo.png e verdefy-loja-emissor-ativo.png.


## Rechecagem apos corte - 07/11/2026
Verificacao solicitada pelo proprietario para concluir integracoes existentes de pagamentos legitimos. Loja permanece PURCHASE_DELIVERY_MODE=verdefy,20Secrets e bindings privados preservados; destinoMetaenabled1 com cutoff1794086658515. SaudeOAuthconnectedtrue, expiracao2027-01-02. Recebedor registrou2Pix apos o corte, ambos com o tracker correto; nenhuma venda paga recebida apos o corte. Push:5registros accepted no total, o que prova aceitacao pelo servico de push, nao entrega/exibicao garantida no aparelho. Fila e tentativasCAPI vazias; ausencia de Purchase nao significa falha enquanto nao houver pagamento confirmado recebido.

Reexecutados84testes centrais+9integracao+65loja (158) e check45scripts, todos passaram. GETprincipal/pagamento/tl/video200 com loader; script200 com ID/receiver/utm_id corretos; APIs privadasloja/receiver/painel401 semsessao. Nenhuma alteracao de configuracao/codigo/deploy necessaria nesta rechecagem; nenhum evento/cobranca/contato/anuncio gerado. O fluxo de taxa alfandegaria simulada nao foi integrado nem ampliado.

Pendente: compra legitima apos corte para verificar pagamento canonicogateway, valor/UTMs do recibo, aprovacao/push e resposta realMeta. Nao afirmar homologacao total, integracao universal de gateways/checkout, produto multiusuario, SDKunico ou cancelamentoUtmify; limites do relatorio permanecem. Nao reemitir historico para preencher fila de teste.


## Taxas configuraveis e status - 07/11/2026
- Pages e89f8d10 publicado. Rastreio removido do menu/secao; marketing pixel preservado. MetaAds com pontos verdes/vermelhos e rotulosAtivo/Pausado.
- Nova tela Imposto/Taxas/CustoProdutos e formularios funcionais; regras persistidas, imposto por conta, custos por IDexato/data, lucro e horario conectados. Preservados12%Meta e7taxasgateway7,99%+R$1,49; nenhuma regra/taxa de teste salva emproducao.
-89centrais+9integracao+check47scripts passaram; previa e producaoautenticada conferidas, APIs401/login200. Detalhes/limites/rollback em docs/22-TAXAS-E-STATUS.md. Sem alteracao loja, anuncios, segredos, tracking ou CAPI. Previa encerrada.


## Largura ajustavel das colunas - 07/11/2026
- Pages a6a6a04c publicado. Modulo table-resize.js integrado ao table-sort para Contas/Campanhas/Conjuntos/Anuncios e tabelaMetaAds. Divisorias verticais independentes da ordenacao; arraste continuo por PointerEvents, limites48-1200px, duplo clique/Home restaura largura natural, setas10px/Shift1px. Outras colunas mantem largura; tabela ganha rolagem horizontal quando necessario.
- Preferencias locais por tabela em verdefy:table-widths:v1, sem nomes/valores/credenciais. Larguras preservadas em rerender/reload; schemas incompatíveis e dados corrompidos ignorados. CSSOM em folha existente, sem styleinline ou enfraquecerCSP. Nenhuma API de mutacao ou alteracao de anuncio/dados.
-91testescentrais+9integracao+check48scripts passaram. Previa: arrasteConta503,44->583,44 (+80px), demais colunas identicas; reloadpreservou; ordenacao funcionou sem mudar medidas. Producaoautenticada:5divisorias; Shift+direita536,83->537,83 eHome restaurou536,83, demaiscolunas identicas. APIs401/login200; modulo protegido com303 semsessao. Evidencia verdefy-colunas-redimensionaveis.png fora doGit. Previa encerrada.


## Correcao da tabela Meta Ads - 07/11/2026
- Pages f1034716 publicado. Causa: tabela Meta montada ainda oculta recebia medidas zero, normalizadas para48px, e preferencias podiam perpetuar essa composicao comprimida. Meta-report agora usa larguras iniciais legiveis independentes de visibilidade, total1795px, e namespace proprio campaign-report-readable2 para descartar somente a composicao defeituosa dessa tabela. Preferencias das outras tabelas intactas.
- Valores e botoes sem quebra de linha, nomes de campanha continuam podendo quebrar normalmente, olho de privacidade com espaco reservado; tabela rola dentro do container. Arraste e ordenacao preservados.92testescentrais+9integracao+check48scripts passaram. Previa e producao mostraram colunas260/110/125/110/... em vez de48px; produto real container1552/tabela1796 com bordas. Ajuste fino260->261 eHome260 confirmado. Nenhum anuncio, APIfinanceira ou dado alterado. Previa encerrada; evidencia verdefy-meta-colunas-corrigidas.png fora doGit.


## AbaTestes de integracao - 07/11/2026
- Pagesa7411a54 eSalesab36b2a4 publicados, guia docs/23-TESTES-DE-INTEGRACAO.md. AbaaposPixel gera linkdeoferta comdiagnostico separado30min; historicodevisitas/checkout/chavesUTMs e saude dasconexoes.
-96centrais+9integracao+check50scripts passaram; isolamento doendpointpublico confirmado emSQLite. Producaogerou1sessao,0sinais aguardandoabertura. Nenhuma cobranca/compra/email/eventoMeta/push criado; Purchase real continua semcomprovacao. Previa encerrada. BackupD1 previo fora dorepo; credenciais/corte/destinoMeta preservados.


## Verificacao do Pixel e teste informado - 08/11/2026
- Inspecao real na Utmify/AddPixel: cadastro tem nome/tipoMeta, PixelsdaMeta/Adicionar pede IDdoPixelMeta+Token+apelido, regrasLead/AddToCart, IC por texto/CSS/URL/S2S e autodeteccao, Purchase apenasaprovadas oupendentes/aprovadas, valorbruto/comissao, filtroproduto e IP. Nao salvou nem informou token; adicao temporaria da linhaMeta foi fechada, preservando formulario do usuario.
- Verdefy: destino ativo1542362403143695, ContaEscova1. ConsultaOAuthreadonly listou PixelEscovaSecadora1542362403143695, comprovando leitura/disponibilidade do ativo, nao escritaCAPI. Nao houve alteracao de destino/segredo/regra ou envioMeta.
- Sessao de diagnostico criada07/11as23:42:48 expirou08/11as00:12:48Fortaleza;0sinaisassociados. UltimoPixreal recebido08/11as00:37:47, R$71,34/ironpay, pendente, produtoEscovaPreta+freteSEDEX, rastreadorVerdefycorreto, utm_sourcepresente/utm_idausente. Push6aceitos no total (ultimo00:37:49), semgarantir exibicaoaparelho. Nenhuma tentativaCAPI; ultimopago05/11. Nao atribuir Pix a sessao apenaspor horario; recibo nao carregaidtestedo servidor. AbaTestes atualnao correlacionageracaoPix; mostra diagnostico e resumo geral do recebedor. Nao afirmar que fluxoPurchase ficouhomologado. Nenhuma cobranca gerada ou paga peloagente.
- Evidencia fora dorepo: verdefy-verificacao-pixel-meta.png. Sem deploy nesta verificacao. Falta pagamento legitimo/aceiteMeta e clickreal comIDsUTM parahomologacao final.


## Ações diretas e seleção Meta — 08/11/2026
- Pages f732fc4f publicado; guia docs/24-ACOES-E-SELECAO-META.md. Status individual/lote sem confirmação extra; orçamento com um salvar. Proteções do servidor, expected, auditoria e releitura preservadas; bloqueio de duplicados e ausência de repetição automática.
- Campanhas/conjuntos selecionados persistem entre abas e restringem seus filhos por IDs exatos; múltiplos pais, limpar seleção, troca de conta e erro sem fallback amplo tratados.
- 101 testes centrais + 9 integração + check52 passaram. Prévia simulou ações individuais e lote; produção autenticada confirmou campanha→4conjuntos→3anúncios e editor sem gravar. Login200/APIs401 sem sessão. Nenhum anúncio real, pagamento, CAPI ou segredo alterado. Prévia encerrada; raiz semGit, site-source limpo.


## Pré-carregamento com a logo — 08/11/2026
- Pages a05f12e9 publicado. boot.css/boot.js e marca SVG existente compõem a abertura com órbita, pulso leve e barra indeterminada, em claro/escuro. A estrutura fica coberta até a primeira renderização de dados ou erro; não há espera mínima artificial nem bloqueio até a Meta terminar.
- theme-init ativa a proteção antes da montagem. Saída independente após15s evita bloqueio mesmo se o script principal/loader falhar; após6s há aviso de conexão lenta. Erros do dashboard liberam a tela com erro real. prefers-reduced-motion desativa movimentos. Sem novos serviços/dependências, sem alterações em APIs/dados/anúncios/pagamentos.
- Prévia: espera de duas consultas dashboard, liberação após resposta, falha das duas consultas com erro visível, mobile390x844 sem overflow, movimento reduzido e escape automático15s confirmados. Interceptações temporárias/viewport restaurados; prévia encerrada.
- 101testescentrais+9integracao+check53scripts passaram. Produção autenticada mostrou a abertura e depois o Resumo com dados; login200/APIs401 semsessão. Captura verdefy-pre-carregamento-publicado.png fora dorepo. Raiz semGit, site-source intacto.


## Restaurar página ao atualizar — 09/11/2026
- Pages c65b892e publicado; docs/25-NAVEGACAO-AO-RECARREGAR.md. Seção e aba interna restauradas antes das consultas, sem voltar ao Resumo. Campanhas preserva conta/período/busca/status/pais selecionados; link da marca leva ao início. Contexto por aba em sessionStorage, sem valores financeiros/credenciais/ações pendentes.
- Pré-carregamento acompanha o resultado da tela restaurada. Conta indisponível e estado inválido tratados sem ampliar recorte silenciosamente; nada de escrita repetida no refresh.
- 104centrais+9integração+check54scripts passaram. Corrigido apenas o relógio de um teste antigo de fila para não expirar sua fixture; integração financeira inalterada. Prévia validou múltiplas seções e contexto; produção autenticada confirmou Taxas/UTMs e Anúncios com os mesmos três filhos e pais após reload. Login200/APIs401. Nenhuma mutação real. Prévia encerrada; site-source limpo.


## Editor de colunas Meta — 15/11/2026
- Pages c5d4abae eMeta b24aa0f2-1683-42d2-8fca-2fb1859a1e73 publicados. Editor com75 opções, busca, mostrar/ocultar, ordem, restaurar/cancelar/salvar, preferências locais por tabela; Contas/Campanhas/Conjuntos/Anúncios eMeta Ads. Guia docs/26-COLUNAS-META.md.
- Vídeo, criação, gasto histórico, lances/limites e métricas de conta ligados a consultas somenteGET, fallback opcional, ausência semzero fictício. Custo deproduto separado sem novo desconto; fórmulas financeiras anteriores preservadas. Cartão/ciclo/ARPU sem fonte disponível continuam indisponíveis. Não foram ampliados acessos.
- 111centrais+9integração+check58 passaram, dry-run eprévia emclaro/escuro/mobile. Produção autenticada confirmou editor, persistência e126campanhas; consultaaccount comInsights/vendas disponíveis eBRL. Nenhum anúncio/evento/pagamento alterado. Detalhes, limites eevidência noguia. Prévia encerrada; site-source limpo.


## Editor de colunas compacto — 15/11/2026
- Pages67b21367: lista plana em linhas30px, título16px, subtítulos removidos e explicações no tooltip; layout compacto inspirado na referência Utmify aberta. Preferências e catálogo75 preservados.
- 111centrais+9integração+check58 passaram; prévia claro/escuro/mobile390x844 e produção autenticada conferidas. Login200/APIs401. Nenhum anúncio ou pagamento alterado. Guia docs/26-COLUNAS-META.md.

## Aviso de atualização do Resumo - 19/11/2026
- Ajuste local: texto genérico do servidor corrigido em UTF-8. Se as vendas carregarem e o Resumo completo falhar, manter as vendas e mostrar o estado da Meta ao lado de Atualizar, com detalhe no tooltip. Quando o Resumo e a consulta de vendas falham, o aviso de erro continua visível.
- 115 testes centrais, 9 de integração e check de 60 scripts passaram. Sem deploy ou confirmação da causa em produção.

## Cadastro e login de clientes - 19/11/2026
- Worker isolado local com cadastro e confirmação por código, login por senha, Google PKCE e recuperação de senha por código. Prévia em /login e instruções em docs/27-CADASTRO-E-LOGIN.md.
- Sessão de cliente com cookie próprio e verificação no provedor. Destino inicial /conta, sem acesso ao painel administrativo. Provisionamento dos dashboards, credenciais dos provedores, envio real e publicação pendentes.

## Verificação de publicação do portal de clientes - 19/11/2026
- Compilação Wrangler em dry-run confirmada. A conta Cloudflare da instalação foi identificada. O único projeto Supabase acessível é Escova, da operação da loja. A autenticação pública depende de um projeto próprio, provedor Google e remetente transacional verificado.
- 119 testes centrais, 9 de integração e check passaram. Sem envio de e-mail real, criação de recursos ou deploy. A prévia local exibe os formulários e bloqueia submissões.

## Projeto Supabase do portal - 19/11/2026
- verdefy-auth ativo na organização independente Verdefy Free (ref pxtpudjyuctbdhhnftku). Site URL https://verdefy-auth.loja-oficial.workers.dev e callback /google/callback salvos e conferidos. Cadastro por e-mail e confirmação estavam habilitados. OTP de oito dígitos, validade reduzida de 3600 para 600 segundos e conferida.
- Google permanece desabilitado, aguardando cliente OAuth próprio com callback https://pxtpudjyuctbdhhnftku.supabase.co/auth/v1/callback. A UI exige SMTP próprio antes de editar os dois modelos com código. Sem deploy, envio real ou alterações na operação Escova.

## Acesso somente por e-mail - 19/11/2026
- Removidos botão, rotas e fluxo Google do portal e o callback da lista de redirecionamentos do verdefy-auth. Provedor Google conferido desativado. Cadastro, confirmação por código, login por senha e recuperação preservados.
- Envio real segue pendente de SMTP próprio e dos modelos de confirmação e recuperação. Sem publicação do portal.

## Acesso imediato e boas-vindas - 19/11/2026
- Portal local no modo sem envio. Supabase deve desativar Confirm email para devolver sessão no cadastro. Quiz opcional de nome, origem e faixa mensal, salvo no perfil da sessão. /conta é a página inicial do cliente; vendas, campanhas e pixels individuais seguem pendentes.
- AUTH_EMAIL_DELIVERY=true volta a oferecer confirmação e recuperação por código após restaurar confirmação no Supabase e validar SMTP. Manter o modo sem envio em ambiente separado da operação administrativa. Sem deploy ou mudança remota neste ajuste.

## Portal de clientes publicado - 19/11/2026
- Worker independente verdefy-auth publicado em https://verdefy-auth.loja-oficial.workers.dev, com Supabase pxtpudjyuctbdhhnftku e modo sem envio. Confirm email desativado por autorização do proprietário. Login e cadastro renderizados no Chrome; /conta sem sessão redirecionou para /login. Quatro testes isolados passaram. Sem cadastro fictício em produção.
- Push Git pendente: pasta principal sem remoto e conexão GitHub sem repositório disponível. Dashboard inicial segue sem dados das integrações.

## Redução da latência de confirmação e push - 19/11/2026
- Alteração local: propagação da hora de confirmação ao espelho Verdefy com revalidação do gateway, primeira retentativa elegível em 15 segundos e disparo assíncrono do push recém-enfileirado sem esperar o cron no caminho normal. Cron, lease e deduplicação preservados.
- Testes principais, de integração e específicos de espelho/push passaram. Sem publicação: sessão Wrangler expirada e servidor de autenticação inacessível nesta execução. Latência em produção ainda não medida.

## Publicação da redução de latência - 19/11/2026
- Cloudflare confirmou a loja gokoco-tiktok 52bdc7f2-8fac-45fe-beff-db948311927a e verdefy-sales b51524ce-50be-4dd9-9501-979312af5659 a 100%. A loja preservou 37 bindings e o binding de assets. O recebedor preservou 4 bindings e o cron de recuperação por minuto foi registrado novamente após a API mostrar lista vazia.
- Chrome confirmou carregamento da loja e bloqueio do endpoint de conexão sem credencial. Sem pedido, cobrança ou push de teste em produção. Tempo real de entrega ainda não medido.

## Atualização do painel e publicação - 19/11/2026
- Preferência do proprietário: publicar e verificar as correções após testes. Ajuste de atualização permanece local: o Worker verdefy ativo fd9a4c1c usa uma distribuição combinada com META_DB e configuração própria, diferente do dist/_worker.js local que espera META_CONNECTOR. A distribuição local não está validada como substituta.

## Portal de clientes e preparação da GOKOCO — 20/11/2026
- O Worker unificado `verdefy` recebeu os commits `9cc0770` (Resumo) e `55787c2` (push na rota de vendas). Versão ativa `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`. O binding da loja aponta ao unificado e o cron de minuto foi conferido. A consulta dos estados reais mostrou aceitação pelo serviço tanto para Pix gerado quanto para venda aprovada. Exibição no celular depende de verificação no aparelho.
- Portal privado no GitHub `analuiza214/verdefy-customer`. O Worker `verdefy-auth` está a 100% na versão `9a97e239-73d7-4271-bc22-b7583671e86a`, commit `551e4ca`. A causa de “Acesso temporariamente indisponível” foi a opção de redirecionamento incompatível com o runtime. A correção foi reproduzida e testada no Workerd antes da publicação. Login/cadastro 200, perfil 303 sem sessão, API de notificações 401 e loja 200.
- O D1 individual `verdefy-customer-gokoco` recebeu uma cópia conciliada de 504 pagamentos, 29 registros Pix e seis regras financeiras. A origem e o rastreador foram preservados. Até a conferência da conta autenticada, o D1 está separado do portal e sem tráfego da loja. O recebimento segue no Worker unificado.
- Testes locais: 125 centrais, 9 do conector de referência e check de 92 scripts. Repositório de clientes: 8 testes, 3 testes de integração e prévias em Chrome e Workerd com dois Workers privados e dois D1 locais. Asaas e Meta simulados. Meta para clientes externos depende de revisão e publicação do app.
- Mapa de serviços, provisionamento, limites e rollback em `docs/28-PLATAFORMA-INDEPENDENTE.md`.


## Interface oficial no portal de clientes — 20/11/2026
- Fonte canônica: `customer-source`, remoto privado `analuiza214/verdefy-customer`. Código publicado do commit `85d2051`, CI com sucesso. Arquivos do painel oficial `55787c2`: perfil, filtros, tabelas, editor, temas, Taxas e UTMs.
- Portal ativo `9b0ed338-64c6-442a-94f2-d09d5411daf0` a 100%; Worker privado `3795c734-fb3a-4d39-9dc0-2a43283b4071` a 100%, banco individual vazio e cron por minuto.
- 10 testes, 3 de integração e dois dry-runs passaram. Chrome desktop/mobile e Workerd com dois bancos isolados aprovados. Produção autenticada confirmou nome e controles originais. Login 200, painel sem sessão 303 e APIs 401. Oficial permanece `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`.
- OAuth Meta e VAPID próprios ainda exigem configuração nessa instalação. Provisionamento por script; criação automática de recursos no cadastro não implementada. Snapshot GOKOCO separado. Guia `customer-source/docs/29-PARIDADE-DO-PAINEL.md`. O `dist/` da matriz não é a distribuição ativa do portal.


## Correção da página de conexão Meta — 20/11/2026
- Clique real na sessão aberta reproduziu `/conta/meta` sem CSS e com bandeira enorme. CSP dos formulários bloqueava seus próprios estilos/fontes. Corrigido no repositório canônico `customer-source`, commit `65bf8c2`; tema das páginas adicionais separado do boot do dashboard.
- Portal ativo `f92160df-5084-4331-9c42-618cee34486f` a 100%, layout autenticado conferido. 16 testes, três de integração, três dry-runs, CI e prévia desktop/mobile passaram. Oficial permanece `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`.
- OAuth não iniciou: faltam META_APP_ID, META_LOGIN_CONFIG_ID e META_APP_SECRET na instalação/provisionador. Facebook novo não foi conectado. A configuração única do app ainda exige o administrador do Verdefy. CF_API_TOKEN do provisionador também não foi armazenado. Detalhes e evidências em `customer-source/docs/30-PRONTIDAO-PARA-CLIENTES.md`.


## Reutilização do app Meta oficial para clientes — 20/11/2026
- A configuração do app existente foi disponibilizada por ligação privada entre verdefy-meta-app e verdefy, sem copiar secret ou token administrativo. Callback registrado preservado, com relay limitado ao portal para estados de clientes e validação única na instalação individual.
- Oficial commit265bb2c ativo91b30a35; clientes commit04675b4, portal d8040a0f, app d5074a2b, instalação fafe39c9 e provisionador ec23cb76, todos100%. Bancos, secrets e agendamentos preservados. Guia canônico `customer-source/docs/31-APP-META-CENTRAL.md`.
- 21 testes de clientes, 119 do oficial mais1skip, integrações, checks e prévias passaram. Sessão real Joseane abriu o OAuth do app existente; Facebook pediu senha de Wyara. Consentimento, retorno e leitura das BMs ainda não comprovados. CF_API_TOKEN do provisionador continua ausente; lançamento geral ainda pendente.

## Credencial única para o webhook administrativo — 20/11/2026

- O Worker `verdefy` serve a versão `6d7b69d2-ca90-4254-8882-11ad7302f688` a 100%, publicada pelo GitHub a partir do commit `3485795` em `analuiza214/verdefy-painel`.
- Em Integrações → Webhooks / API, o cadastro pede o nome e gera um token de uso no backend. A API identifica a origem por credencial. Conectores já configurados podem continuar enviando a origem correspondente. A emissão para uma integração existente fica nas opções avançadas e preserva a origem dos pedidos.
- Prévia isolada em Workerd confirmou emissão, consulta de conexão, venda sem `source`, associação e deduplicação. 119 testes centrais e nove de integração passaram, com um teste central já marcado como skip. Check passou. A sessão administrativa real exibiu o novo formulário e os registros existentes. Sem sessão, a API retornou 401. Bindings e cron presentes. Nenhuma credencial ou venda de teste criada em produção.

## Conexão direta Meta via Token e links sem dependência de app para clientes — 21/11/2026
- Ajustada a integração no portal de clientes (`customer-source`) para permitir conexão direta via Token de Acesso da Meta, sem exigir aplicativo Meta aprovado ou submissão à análise de permissões da Meta.
- Em `/conta/meta`, o usuário encontra instruções passo a passo com links diretos oficiais para o Gerador de Token da Meta (Graph API Explorer) e Configurações de Usuários do Sistema, com indicação das permissões (`ads_read`, `read_insights`, `ads_management`), campo para colar o Token de Acesso (EAAB...) e botão de conexão com token.
- Backend valida o token diretamente com a Graph API (`me/adaccounts`), associa a conta e criptografa a credencial em AES-GCM na instalação individual. Caso o usuário queira atualizar ou substituir o token, o formulário permanece disponível na tela de gerenciamento.
- Testes: 24 testes do cliente (incluindo teste específico de conexão e desconexão via token) e check passaram a 100%. Publicado no GitHub (`analuiza214/verdefy-customer`, commit `df3efee`) e implantado na Cloudflare (`verdefy-customer-shared` versão `cab326ae-1517-4e47-b0b8-db2f83a9a485` e `verdefy-auth` versão `446514ca-d18e-44c0-869a-91b577c8b753`).

## Revisão no painel da Meta — 21/11/2026

- O app Verdefy `2618018458634871` está publicado. A caixa de entrada mostrou o aviso de boas-vindas da API de Marketing e a confirmação de publicação. A tela indicou zero ações necessárias. Nenhuma solicitação de Data Use Checkup apareceu.
- O OAuth na Web já estava ativo. O callback `https://verdefy-auth.loja-oficial.workers.dev/conta/meta/callback` foi adicionado e confirmado após reabrir a tela. O callback canônico `https://verdefy.loja-oficial.workers.dev/api/meta/callback` continua cadastrado. As URLs de privacidade, termos e instruções de exclusão coincidem com os endereços oficiais do portal.
- A configuração Verdefy Consulta `1827886051746095` usa token de usuário e lista `ads_management`, `ads_read` e `business_management`. A Meta informa que esse tipo de token não oferece seleção de ativos na configuração.
- `public_profile` e `ads_read` já estavam no rascunho `2665167877253262`. `email` foi adicionado ao mesmo rascunho. A análise permanece não enviada e sem aprovação de acesso avançado para essas permissões. `read_insights` não apareceu no caso de uso ativo. No rascunho, faltam Uso permitido, Tratamento de dados e Instruções para o analista. A tela das instruções exige o cadastro de uma plataforma para o app.
- A mudança foi salva diretamente na Meta. Nenhum deploy do Verdefy foi necessário. O login com um perfil externo continua sem validação após essas mudanças.

## Submissão de análise pública da Meta e plataforma Web cadastrada — 22/11/2026

- Plataforma Web ("Site") adicionada no painel da Meta com a URL oficial `https://verdefy-auth.loja-oficial.workers.dev`.
- Ícone oficial 1024x1024 (`verdefy-icon-1024.png`) gerado e carregado no app da Meta e no catálogo de assets estáticos.
- Questionário de Tratamento de Dados (Data Handling Questions / compliance) preenchido e validado com sucesso.
- Instruções de teste, credenciais dedicadas do revisor e dados de plataforma preenchidos no rascunho de análise.
- O formulário de análise pública (App Review) para `ads_read`, `public_profile` e `email` foi submetido oficialmente para avaliação da equipe da Meta.
- Durante o período de análise da Meta, novas contas ou contas de teste podem ser adicionadas diretamente na seção de Testadores (`developers.facebook.com/apps/2618018458634871/roles/`) para conexão imediata via botão de 1-clique no portal Verdefy. Todas as 24 suítes de testes em `customer-source` e 121 testes centrais permanecem verdes a 100%.

## Faturamento Bruto e Métricas Acumuladas Permanentes no Painel — 22/11/2026

- **Problema identificado:**
  1. No endpoint `/api/dashboard` e `/api/catalog`, chamadas ao conector Meta (`accounts`, `campaignsFor`) não tinham tratamento de exceção resiliente. Quando o usuário desconectava o Facebook, trocava de perfil Meta ou ocorria erro de sessão/análise, a API quebrava e o frontend limpava todas as métricas para `"—"` e esvaziava os pedidos.
  2. O período padrão na inicialização era `preset='today'`, o que fazia o faturamento visualmente "resetar" para zero a cada virada de dia (à meia-noite), ocultando as vendas confirmadas de dias anteriores.
  3. Não havia cálculo em tempo real do faturamento bruto e vendas aprovadas acumuladas de todo o histórico no painel (`allTimeRevenue` e `allTimePaid`).

- **Solução implementada:**
  1. **Resiliência total a reconexões e falhas da Meta:** Em `services/customer-installation/panel.js`, as consultas à Meta em `/api/dashboard` e `/api/catalog` foram blindadas com `try/catch`. Caso o Facebook esteja desconectado, em atualização de token ou indisponível, o painel NUNCA falha: as vendas do banco D1 (`verdefy_sales`) são 100% preservadas e carregadas normalmente.
  2. **Faturamento Acumulado Permanente:** Em `dist/modules/stored-sales.js`, foi adicionada a consulta do total histórico acumulado direto em `verdefy_sales` (`allTimeRevenue` e `allTimePaid`). Em `dist/modules/dashboard-metrics.js` e `dist/dashboard-editor.js`, o card "Faturamento Bruto" exibe permanentemente o faturamento acumulado total da loja, somando a cada nova venda e nunca resetando para zero ou traço.
  3. **Visão do Período no Subtítulo:** Quando um filtro como "Hoje" ou período específico for selecionado, o subtítulo do card exibe `Hoje: R$ X · Total acumulado`, mantendo a transparência financeira sem perder o acumulado.
  4. **Período padrão ajustado:** O preset inicial no `dist/app.js` e `dist/index.html` foi configurado para `maximum` por padrão, garantindo que ao abrir o painel o usuário visualize imediatamente todo o histórico de pedidos e vendas da sua operação.
  5. **Auto-reset de filtro de conta:** Se um usuário reconectar outro perfil do Facebook com novas contas, o filtro `account` é automaticamente reajustado para `all`, evitando que contas antigas escondam as vendas do banco.

- **Validação e Deploys:**
  - Adicionado teste automatizado específico (`faturamento accumulates across sales and persists even when Meta is disconnected or in error`) comprovando a permanência do faturamento acumulado entre dias e com a Meta desconectada.
  - Todas as 25 suítes de testes passaram com sucesso (`npm --prefix customer-source test`).
  - `npm run check` concluído com sucesso em todos os Workers.
  - Commit `0afb33d` enviado para o GitHub (`analuiza214/verdefy-customer`).
  - Deploy efetuado na Cloudflare:
    - `verdefy-customer-5ed9b15944c04e3084d573b6d7226751`: versão `cdb02594-ca7c-4def-9cf1-20389e7a2ef4`.
    - `verdefy-customer-shared`: versão `6a7cec9f-9410-4ffc-9f11-a64dec42bd2c`.
    - `verdefy-auth` (`https://verdefy-auth.loja-oficial.workers.dev`): versão `028d966a-d3ab-4559-a1ac-9178d1c23d10`.

## Funil e gasto sumindo com várias contas Meta — 22/11/2026
- Causa confirmada em produção: `/api/dashboard` retornava `meta.available=false` com "Too many subrequests by single Worker invocation". O Resumo consultava Insights e campanhas conta a conta (token, cache, Graph e gravação por conta); com 14 contas o limite de subrequests do Worker estourava, e Cliques, Vis. Página, ICs, gasto, lucro e ROI ficavam "—".
- Correção: `services/meta/src/batch-read.js` lê todas as contas numa única requisição Graph Batch (até 50 por requisição), com paginação por conta, campos mínimos quando a Meta recusa os estendidos e falha explícita se qualquer conta falhar (sem zero inventado). `insights`, `campaigns` e `hourly` aceitam `accounts=`/`ranges=` e o painel faz uma leitura de cada tipo por Resumo. Cache de 60 s preservado.
- Testes: `tests/meta-batch.test.js` (14 contas → 1 Graph, paginação, fallback, erro, divisão em 50, Resumo com funil preenchido). 127 centrais + 1 skip, 9 de integração e check passaram.
- Pendente/observação: `pixels?account=` em Integrações continua por conta. O portal de clientes (`customer-source`) tem a mesma estrutura por conta e pode precisar da mesma correção.

## Consulta Meta em lote também no portal de clientes — 22/11/2026
- Mesma correção do painel oficial aplicada ao portal (`analuiza214/verdefy-customer`, commit `875fe56`): Insights, campanhas e lucro por hora de todas as contas do cliente numa única requisição Graph Batch (`services/meta/src/batch-read.js`).
- Publicado a 100%: `verdefy-customer-5ed9b15944c04e3084d573b6d7226751` `a9bbd9f6-1a83-4ceb-8606-d88537ee1ef7` (cron por minuto preservado), `verdefy-customer-shared` `70131cd8-4dba-47d6-8dcc-96711d7491a4` e `verdefy-provisioner` `c298b429-2e52-474f-8cd2-1601e38e6ab7` (runtime de novas instalações recompilado). `verdefy-auth` não mudou.
- 31 testes do portal (incluindo Resumo com 14 contas → uma leitura de Insights e uma de campanhas), 4 de integração e os quatro dry-runs passaram. Sem sessão: login 200, /conta 303, API 401.
- Não verificado com sessão real de cliente no portal (sem login disponível nesta execução). No painel oficial, o funil autenticado mostrou 152/138/19/22/9 em 22/11.

## Harmonia visual e tabela de Campanhas compacta — 22/11/2026
- Painel oficial: camada `dist/harmony.css` + `dist/harmony.js` (commits `7fa78e6` e `4fc8244`). Um verde de destaque, contraste mais confortável no tema escuro, só linhas horizontais suaves, zeros e traços apagados, botões em lote neutros sem seleção. Sem seta após o nome da campanha, orçamento em uma linha com o lápis à esquerda (coluna padrão de 175px) e sem a frase de consulta/câmbio acima da tabela (mensagens de erro continuam aparecendo). Somente aparência.
- Prévias B (cinza com degradê) e C (preto com degradê verde) foram recusadas pelo proprietário; a versão A foi a escolhida.
- 127 testes + 1 skip e check passaram. Produção autenticada conferida em Campanhas (Conta Escova 1): linha de ~69px, orçamento cabe na célula. O portal de clientes ainda usa o visual anterior.

## Harmonia visual no portal de clientes — 22/11/2026
- Mesma camada do painel oficial levada ao portal (`analuiza214/verdefy-customer`, commit `3b74c28`); `verdefy-auth` `a946e3f3-fc1b-4d29-92fd-812d16ffbd84` a 100%.
- 31 testes e quatro dry-runs passaram. Documento do portal confirmado localmente com `harmony.css`, `harmony.js` e `app.js?v=harmony2` sob CSP `script-src self`. Sem sessão: login 200, assets 303, API 401. Não conferido com sessão real de cliente.

## Cores originais restauradas — 22/11/2026
- A pedido do proprietário, a paleta e as linhas da tabela voltaram ao tema anterior (canvas `#080a09`, verde `#087f53`, bordas verticais `#383d3b`). `harmony.js` (zeros apagados) removido. Mantidos só os ajustes de layout: linhas compactas, orçamento em uma linha com lápis à esquerda, sem seta no nome e sem a frase de consulta/câmbio.
- Oficial commit `a5e28f5` (conferido autenticado em Campanhas). Portal commit `af7403b`, `verdefy-auth` `f8d4bc05-cc79-48e0-aebe-929b37a0ad94`. 127+1 skip / 31 testes e checks passaram.

## ROI no padrão Utmify e ajustes de leitura — 22/11/2026
- ROI = faturamento líquido (após taxas, imposto Meta e custos) ÷ gasto com anúncios = 1 + lucro/gasto, como na Utmify (acima de 1 = lucro). Antes: lucro ÷ (gasto + imposto). Verde a partir de 1, vermelho abaixo. ROAS/ROI sem "×". Testes de ROI atualizados.
- Resumo sem os horários "Vendas/Meta"; o texto só aparece para "Atualizando…", "Meta indisponível" ou "Atualização pendente".
- Campanhas: linhas sem gasto no período esmaecidas (opacidade 0,6; nome 0,8); com gasto, cores normais. Nome da campanha em verde de destaque.
- Oficial commit `c73099a`, conferido autenticado: ROI de hoje 1,98 (lucro R$ 156,10 / gasto R$ 159,00), 2 de 129 campanhas com gasto destacadas. Portal commit `61978cc`: instalação `d3822fa7`, compartilhado `c74a99b7`, provisionador `48fd7944`, auth `7281f1fd`, todos a 100%. 127+1 skip / 31 testes e checks passaram.
- 22/11/2026: destaque movido para o selo da campanha no Funil do Resumo (`#funnel-scope`, pílula verde); nomes na tabela de Campanhas voltaram à cor original. Oficial `44e51e8` conferido; portal `ae68bc2`, auth `2b776949`.
- 22/11/2026: em Campanhas, o contador "N selecionadas" virou botão: mostra só as campanhas/conjuntos marcados ("Mostrando N selecionadas · ver todas") e volta à lista completa no segundo clique; desliga sozinho quando nada está marcado. Oficial `af66d71` testado autenticado (129 → 4 → 3 linhas, sem alterar anúncios); portal `7dbd19f`, auth `4e4cd55f`.
- 22/11/2026: selo do Funil (Resumo) virou botão quando há 2+ campanhas no filtro ("N campanhas selecionadas ▾"); abre a lista delas para desmarcar, "Mostrar todas" ou "Editar seleção". O filtro "N selecionadas" de Campanhas foi mantido. Oficial `eb9640d` testado autenticado com 2 campanhas e restaurado para todas; portal `be811e5`, auth `8ea531fc`.
- 22/11/2026: nova abertura 3D (`dist/boot.css`/`boot.js` v=warp1): canvas com túnel de estrelas em vórtice, aurora, logo flutuando em perspectiva com reflexo holográfico, três anéis orbitais e nome com brilho; saída em zoom. Para o canvas ao terminar, respeita reduzir movimento e mantém a saída de 15 s do theme-init. Oficial `f7ebce2` (arquivos novos carregados, sem erros no console, abertura removida após os dados); portal `a651f55`, auth `0fee8c15`.
- 22/11/2026: a pedido do proprietário, a abertura anima também com "reduzir movimento" (antes ficava parada nesse caso); o túnel e os anéis só ficam mais lentos. Oficial `56e418f` (versão warp2 no ar), portal `842125b`, auth `add2bd7e`.
- 22/11/2026: telas de login (oficial `/login` e portal) com o túnel de estrelas em vórtice e aurora ao fundo (`dist/login-fx.js`, público, CSP `script-src self`) e cartão de vidro. Login bem-sucedido grava `verdefy_welcome=1` (uso único, 120 s, sem HttpOnly); o `boot.js` segura a abertura por pelo menos 3 s e apaga o cookie. Medido no oficial: com o cookie, abertura removida aos ~3,8 s; recarga sem cookie ~1,3 s. Oficial `37d09c3`; portal `8b308b8` + `ef6387c`, auth `81b9a4a3`. A versão de portal `4c7ef7a9` ficou ~3 min no ar com 3 testes falhando por ordem de cookies (sem efeito no navegador); corrigida em `ef6387c`. Observação: em aba em segundo plano o navegador pausa a saída da abertura até a aba ficar visível (comportamento anterior).
- 22/11/2026: (1) após o login, a abertura espera o painel completo por trás (novo evento `verdefy:data-complete` quando o Resumo termina com vendas+Meta, em erro definitivo ou ao fim da área de Campanhas): sai com ≥3 s e painel completo, limite 8 s; medido no oficial: saída aos 3,3 s já com gasto, ROI e funil preenchidos. Oficial `e7fcd84`, portal `9a7aa1d`. (2) "Atualizar dados" abre popup no estilo da abertura (`dist/refresh-fx.js`, CSS em `boot.css`) com barra e tempo, fecha com "Dados atualizados ✓" ao completar (mínimo 1,4 s) e tem limite de 25 s; Esc fecha. Medido no oficial: concluído aos 1,4 s, fechado aos 2,5 s com gasto atualizado. Oficial `4912553`, portal `93fa2a3`, auth `91c9ad58`.
- 22/11/2026: toda abertura (não só pós-login) agora sai apenas com o Resumo completo (vendas + Meta), sem "—" pendentes; pós-login mantém mínimo de 3 s; limite 10 s (theme-init libera aos 15 s). Diagnóstico em `window.__verdefyBoot` (completeAt/exitAt). Medido no oficial: vendas 1,06 s, Meta 2,25 s, saída 2,25 s com gasto/ROI preenchidos. Oficial `6d610c9`/`c170f04`.

## Acentos, avisos e cotação — 23/11/2026
- 35 mensagens do `_worker.js` oficial e 14 do `panel.js` do portal estavam com UTF-8 duplicado ("CotaÃ§Ã£o"); corrigidas por conversão automática (restou só "GESTÃO", correto).
- A faixa `#warnings` (cotação, fuso, pedidos sem atribuição) não aparece mais na tela, a pedido do proprietário; o texto segue no tooltip de "Atualizar dados".
- Causa do aviso: falha momentânea do BCB PTAX (API respondeu normal em 23/11, US$1 = R$ 5,9708). `exchangeQuote` agora tenta duas vezes (6 s cada) e, se falhar, usa a última cotação válida de até 4 dias marcada `stale`; sem cotação anterior continua sem inventar câmbio. Teste `tests/exchange-fallback.test.js`.
- Oficial `5d4948c`, versão ativa `84f98c39` (criada 46 s após o commit); 129 testes + 1 skip e check passaram. Portal `5f60716`: instalação `848a42c5`, compartilhado `5cf9ed34`, provisionador `bf578a9c`, auth `fb7ec5cf`. Sem sessão: login 200, API 401. Não conferido autenticado (sessão do navegador interno expirada).
- 23/11/2026: tabelas com linhas alternadas também no tema escuro (`#ffffff08`, hover verde suave); oficial `5042697`, portal `95cd327`. ROI volta à regra do proprietário: positivo verde, negativo vermelho com sinal de menos (como o lucro), nos cartões e na coluna; ROAS mantém verde a partir de 1. Oficial `44aabae`. Não conferido autenticado (sessão do navegador interno expirada).
- 23/11/2026: ROI volta a vermelho abaixo de 1 e verde a partir de 1 (padrão Utmify, escolha do proprietário após ver ROI 0,53 verde com lucro negativo). Oficial `5e1bda7`.

## Menu lateral duplicado e app.js em dobro no portal — 23/11/2026
- Causa (introduzida nas trocas de versão desta sessão): `themes.js` ainda importava `dashboard-layout.js?v=stable-boot1` enquanto `index.html`/`app.js` usavam outra versão, então o layout rodava duas vezes e duplicava os textos do menu ("Resumo Resumo", "Meta Ads" partido). No portal, além disso, `customer-auth/panel.js` trocava a tag do `app.js` procurando o texto exato `app.js?v=dashboard-refresh1`; após as trocas de versão a troca falhou e o `app.js` passou a rodar duas vezes (desde `3b74c28`).
- Correção: versões alinhadas; `dashboard-layout.js` não reprocessa botões já montados; no portal a tag do `app.js` é removida por regex e o `customer-panel.js` o importa. Teste `tests/asset-versions.test.js` nos dois repositórios falha se um arquivo tiver duas versões; no portal também verifica o carregamento único do `app.js`.
- Campanhas marcadas com o mesmo tom do hover. Oficial `208c5ef` (+ teste `a69bfe3`), versão ativa `55ca1934`; portal `d5f592c` + `7d6f6ce`, auth `0bb2bcc1`. 130 + 1 skip / 33 testes e checks passaram. Não conferido autenticado (sessão do navegador interno expirada).

- 2026-11-23: tabelas de campanhas com negrito aprovado, seleção verde viva com faixa lateral, setas de ordenação só na coluna ativa/hover, linhas mais baixas, algarismos tabulares, data curta (dd/mm hh:mm, completa no tooltip), cabeçalho e linha de totais fixos (modules/column-totals.js: somas e taxas recalculadas das somas, sem inventar zero). Admin fc0bb97 (versão e195eb71), portal 25966f8 (verdefy-auth afb6caa0). Prévia local do explorer Meta Ads não carrega contas (404 da prévia, preexistente).

- 2026-11-24: Despesas (tela + /api/expenses, tabela operation_expenses; mensal rateada por dia, avulsa no dia; cartões Despesas e Lucro real, este só sem filtros), Relatórios por dia/hora (phase=hourly agora traz days[] e paid por hora; tela com gráfico, melhores horários e CSV ; separado), IC/Vis. Página reais do rastreador no funil (siteFunnel em data.site, "Real: N"), coluna Veiculação (Ativo verde/Desativado vermelho) como 2ª coluna, inserida uma vez nas preferências salvas. Admin 7b76449 (versão 89161166). Portal f424c1f: customer-shared 98f732d4, installation b282bbb8, auth a6faa7ba, provisioner 2f38276e. Não verificado logado; prévia local ok. tests/panel.test.js do portal tem reformatação local não commitada que não é deste trabalho.

- 2026-11-24: ROI passou a lucro ÷ gasto (gastei 100, prejuízo 50 → −0,50), cor pelo sinal em cartões, tabelas, totais e relatórios (pedido do proprietário, substitui o padrão Utmify). Conjuntos: links usam utm_term=posicionamento, então vendas por conjunto agora vêm do ID exato do anúncio (utm_content) via adIds no explorer Meta. Admin 882dd44, verdefy-meta 74216990; portal df18ffe (shared c6baf5cc, installation b651279a, auth 70f5dbee, provisioner 05b49160). Não verificado logado.

- 2026-11-24: rastreamento profissional (lado Verdefy). Relatórios por criativo (nome do anúncio, vendas pelo ID exato) e por posicionamento (utm_term={{placement}} x breakdown publisher_platform/platform_position), endpoint verdefy-meta breakdown. CAPI: hashes SHA-256 do comprador (em,ph,fn,ln,ct,st,zp,country,external_id) aceitos só em hex e não armazenados; consentimento denied bloqueia envio (no_consent); AddPaymentInfo no Pix gerado (CAPI_PIX_EVENTS=true, keep_vars). Rastreador: Verdefy.setConsent/getConsent, track retorna eventId; banner LGPD /consent.js (opt-out padrão, opt-in opcional). Conjuntos também por utm_medium (nome|id). Gerador de UTMs no padrão FB/name|id/{{placement}}. Guia docs/27-LGPD-E-RASTREAMENTO.md. Admin 1d95e32 (verdefy-meta 0994ea39, verdefy-sales b96e8d12); portal 317b05f (shared 4397abe9, installation b60666ba, auth c6e9288d, provisioner 2073f10b). Loja: alterações locais não commitadas (Taxa Alfandegária enviada ao Verdefy) não foram tocadas; 1 venda taxa_alfandegaria já existe no D1; produtos chegam sem productId. Integração da loja (banner, hashes, consentimento no pedido, productId) pendente.

- 2026-11-25: loja integrada sem a taxa (commit loja 31b3c99, versão gokoco-tiktok fc7ede61, a partir do origin/main em worktree limpo; alterações locais de outra sessão na loja, incluindo envio da Taxa Alfandegária, NÃO foram incluídas nem tocadas). Banner LGPD carregado por purchase-attribution.js em todas as páginas (exceto whitepage), /privacidade em todos os domínios, consentimento no pedido, fbp/fbc/click IDs omitidos se recusado, comprador em SHA-256 (em,ph,fn,ln,ct,st,zp,country) no envio ao Verdefy, itens com ID (gokoco_escova, bump_<id>, frete). Painel: /consent.js roteado no worker verdefy (rastreador real roda nele, não no verdefy-sales), CAPI_PIX_EVENTS=true, shim __name no banner (0706975, versão 0ef354b9). Verificado no site: banner aparece, Recusar grava denied e zera fbp/fbc. /privacidade não verificável pelo navegador interno porque o cloaker da loja serve outra página a visitantes automatizados. PageView/IC no servidor seguem desligados (exigiria eventID compartilhado em cada página).

- 2026-11-25: kit de loja nova publicado (a41d27a, versão 62311f8c): /verdefy.js?pixel=ID (banner + rastreador, shim __name), Verdefy.checkoutData(), conector dist/kit/verdefy-connector.js (hash SHA-256, consentimento, productId, retry só em rede/5xx/429; validado contra validateSale), aba Integrações → Loja nova com verificação (rastreador, visitas, token, recebimentos) e gerador de política. Guia docs/28-KIT-LOJA-NOVA.md. Portal de clientes não recebeu o kit (receptor por instalação; pendente).

- 2026-11-25: Loja nova virou assistente passo a passo (kit-ui.js v2): pergunta do checkout, criação de rastreador, destino Meta salvo e ativado com confirmação de envio único, script, UTMs, token gerado ali (fica visível até sair do passo), conector, privacidade opcional e checklist. Plataformas: webhook ainda sem adaptador (informado na tela).

## 2026-11-25 — Loja nova: modo simples/avançado e status ao recarregar
- Assistente com escolha simples × avançado; explicações do conector, das chamadas, pedido para IA e LGPD em linguagem simples.
- Corrigido: ao recarregar já na aba Loja nova o status não era buscado (passos voltavam a pendente).
- Passo Script: botões "Abrir minha página" e "Testar agora"; pode ficar pendente e ser testado depois.
- `action-fx.js`: botões copiar/baixar/exportar verdes com animação. Assets: kit-ui v3, operations.css v6, action-fx v1.

## 2026-11-25 — Tokens: revogar com desfazer e excluir da lista; cartões laranja
- Webhooks / API: Revogar vermelho com confirmação na própria linha; Desfazer por 15 s (`restore-credential`, servidor recusa depois do prazo); × exclui da lista somente tokens revogados (`delete-credential`).
- Revogado continua definitivo depois do prazo: gerar token novo e atualizar `VERDEFY_TOKEN`.
- Loja nova: cartões simples/avançado com gradiente laranja. Assets: operations.css v7, integration-ui central5.
- Cartões simples/avançado trocados para laranja #FF991C (gradiente laranja → escuro, títulos #FF991C). operations.css v8.
- Build automático do commit 9ea2aad falhou na Cloudflare (Workers Builds); clone limpo compila e o dry-run passa. Publicado manualmente como 28047f0c e novo push para religar o build pelo GitHub.
- Cartões do assistente em cor sólida: simples laranja #FF991C, avançado azul #2563EB (sem gradiente). operations.css v9, kit-ui v4.
- Cartão simples igualado ao avançado: texto branco, etiqueta branca e borda clara nos dois. operations.css v10.
- Bordas brancas iguais nos dois cartões; escolhido marcado com ✓ no canto. Laranja ajustado para #EC870C. operations.css v11.

## 2026-11-26 — Editor do dashboard: buraco, soltar no lugar e seleção de texto
- Encaixe (free-layout): cards com até 40px de diferença de altura contam como mesma linha e se alinham; acabou o buraco fixo sob um card um pouco mais alto.
- Arrastar: o card entra na posição de leitura sob o ponteiro, inclusive em espaço vazio (dropIndex/placeAt), em vez de só trocar ao passar sobre outro card.
- Editando, texto do dashboard não é selecionável. Mesmo ajuste no portal de clientes.
- Editar o dashboard não muda mais a largura: métricas disponíveis num painel acima dos cards (antes, coluna de 262px empurrava o conteúdo e cards caíam de linha) e espaço da barra de rolagem reservado (scrollbar-gutter). Também no portal.
- Corrigido: lista de métricas voltou para a lateral esquerda; ao editar, o dashboard mantém o layout da visualização (mesmos cards por linha), apenas reduzido em escala para caber (arrastar/redimensionar convertem a escala).
- Layout livre no editor do dashboard: cada card guarda x/y; mover não faz os outros subirem (espaço vazio fica vazio); só o card coberto desce; ímã de 24px alinha às bordas dos vizinhos e, se cair um pouco por cima de um vizinho, o próprio card desliza para a vaga livre. Alt+setas movem 10px (Shift 1px). Também no portal.
- Editor livre: ao soltar num espaço menor o card diminui sozinho até caber (mínimo legível) e volta ao tamanho original se for para espaço maior; ímã de 30px com linhas-guia rosa de alinhamento ao arrastar e ao redimensionar (bordas dos vizinhos). Também no portal.
- Editor: soltar um card sobre outro troca os dois de lugar (cada um com seu tamanho); espaço vazio continua livre com ímã. Linhas-guia rosa removidas (o ímã de alinhamento continua).
- Corrigido: Redefinir + Salvar deixava um card na linha de baixo (posições arredondadas criavam sobreposição de <1px). Posições/tamanhos agora salvos sem arredondar, tolerância de 1px na sobreposição e largura final mantida enquanto a lateral fecha ao salvar. Também no portal.

## Pixel Verdefy e UTMs simplificados — 27/11/2026
- Aba "Pixel" renomeada para "Pixel Verdefy". Cada Pixel vira um cartão: (1) script do site para o `<head>`, (2) Pixel da Meta com "Trocar" e chave "Enviar eventos à Meta" (liga = `activate-destination`, desliga = `deactivate-destination`), detalhes da fila recolhidos e "Excluir Pixel". O formulário "Criar Pixel Verdefy" já escolhe conta de anúncio + Pixel da Meta (opcional) e pode ligar o envio. Código em `dist/pixel-ui.js`; estrutura do servidor mantida.
- Nova ação `delete-pixel`: desliga o envio, apaga destino, origens extras, vínculo com loja e o Pixel; mantém visitas e vendas. Pixel com visita nos últimos 3 dias ou ligado a loja devolve 409 e só sai com segunda confirmação (`force`).
- Aba UTMs: um código para "Parâmetros de URL" do anúncio, gerador de link completo recolhido como alternativa, e cartão explicando UTM → Pixel → venda. O seletor de script duplicado saiu (o script fica no cartão do Pixel).
- Pixels no D1 em 27/11: "Rastreador principal" (GOKOCO, 2.947 eventos, envio desligado), "Moldes de Natal" (0 eventos, desligado) e "Moldes de Natal 2.0" (0 eventos, envio ligado). Nenhum excluído por esta tarefa.
- Oficial commit `13607be`, versão ativa `e9b4848a` a 100%. Portal commit `44be000`: instalação `a27c8108`, compartilhado `7e0c458c`, provisionador `4c678554`, auth `5288309e`. 155 + 1 skip / 45 + 4 testes, checks e dry-runs passaram. Prévia local: criar com Pixel da Meta, ligar envio, excluir (inclusive com segunda confirmação), gerador de UTMs, 375 px sem rolagem lateral. Sem sessão: login 200, API 401. Não conferido autenticado em produção (sessão do navegador interno expirada).

## Auditoria da integração e Pixel GOKOCO recriado — 27/11/2026
- Auditoria (somente leitura) encontrou o Pixel "Rastreador principal" `98988e4c-9c44-4d29-afea-9759b20d8604` excluído pelo botão novo em produção (junto com origens extras, vínculo `gokoco` e destino Meta). O site da GOKOCO recebia 404 em `tracker.js`. "Moldes de Natal" também foi excluído (sem uso).
- Com autorização do proprietário, recriado no D1 com o mesmo ID, nome, origem e data; origens `bellamix-oficial.shop`, `gokoco-tiktok.online`, `gokoco-tiktok.pages.dev` (lidas de `js/purchase-attribution.js` da loja); vínculo `gokoco`; destino conta `1966409300708807` / Pixel `1542362403143695` **desligado**, como estava antes da exclusão. Conferido: `tracker.js` e `consent.js` 200, CORS 204 nas 4 origens e 403 em origem estranha. Eventos entre a exclusão e a recriação não foram registrados.
- Pendências da auditoria: `capi_health` = `connected:false` (token geral existe e vale até 18/01/2027; causa não diagnosticada; último Purchase aceito 25/11 20:38); site Moldes de Natal 2.0 sem script Verdefy apesar de envio ligado; nenhum site com Pixel Meta de navegador (`_fbp` inexistente); PageView/InitiateCheckout não vão à Meta pelo servidor (`CAPI_BROWSER_EVENTS` ausente); 79 de 533 vendas com `confirmationSource=admin`; token "Loja Gokoco src_8934…" aparentemente sem uso.

## Causa do "Facebook desconectado" no envio à Meta — 27/11/2026
- A conexão central está ok (token geral até 18/01/2027). Amostragem por minuto mostrou `capi_health` alternando: `connected:true` gravado aos ~43 s pelo Worker unificado `verdefy` e `connected:false` aos ~01 s pelo Worker **antigo `verdefy-sales`**, que ainda tem cron `* * * * *`, o mesmo D1 `verdefy-central` e consulta o conector antigo `verdefy-meta` (responde desconectado). Lojas (`gokoco-tiktok`, `projeto-backend`) apontam `VERDEFY_SALES` para `verdefy`; ~5.006 execuções do antigo desde 24/11 = só o cron. O aviso era falso, mas confunde o painel e mantém um segundo drenador da fila.
- Com autorização do proprietário, cron de `verdefy-sales` removido via API (schedules vazio) às ~12:17 UTC; rotas e código intactos. Última execução do antigo às 12:26 UTC (propagação); desde então `capi_health` permanece `connected:true` nas leituras de 12:28–12:30 UTC. Para reverter: recriar o cron `* * * * *` no Worker.
- Corrigido `services/meta/capi-entry.js`: o envio rejeitava `AddPaymentInfo` (Pix gerado) com INVALID_EVENT apesar de enfileirado. Commit `aef371f`, versão ativa `df9087bc`. 156 testes + 1 skip, integrações e check passaram.

## Rastreamento avançado completo para lojas novas — 27/11/2026
- `tracker.js` marca `browserPixel` quando a página tem `fbq` (sem `eventId` compartilhado). O receptor agora envia PageView/InitiateCheckout à Meta pelo servidor por padrão, **só** quando a página não tem o Pixel da Meta (`CAPI_BROWSER_EVENTS='false'` desliga). Envio continua condicionado a destino ligado e consentimento não recusado.
- Cookies primários `_fbp`/`_fbc` (formato Meta, 90 dias) criados pelo script quando ausentes e sem recusa de cookies; o Pixel da Meta reaproveita se for instalado depois.
- Assistente "Loja nova" (modo avançado) orienta tirar o `Purchase` do navegador; a compra vai pelo servidor.
- Commit `db67257`, versão ativa `0c234e76`; `tracker.js` em produção conferido com `browserPixel` e criação de `_fbp`. 158 testes + 1 skip, integrações e check passaram.
- Limites: fila envia até 10 eventos/minuto (~14 mil/dia). GOKOCO não tem Pixel da Meta no navegador; com o destino ligado passará a ter PageView/InitiateCheckout pelo servidor. Portal de clientes (`customer-source`) tem rastreamento próprio (`services/sales/public-tracking.js`) e ainda não recebeu essas melhorias.

## 2026-11-27 — Celular
- Menu vira botão ☰ no cabeçalho: abre gaveta lateral sobre a página (fundo escurecido, × e Esc fecham); escolher uma tela fecha a gaveta (mobile-nav.js, mobile.css).
- Filtros recolhidos em "Filtros · período" no celular; fecham ao aplicar.
- Cards de número no celular com 92px de altura padrão (antes 130, com espaço vazio). Desktop inalterado. Também no portal.
- Celular estilo app: barra de cima com logo, nome do painel no meio (sem "Dashboard -"), editar e botão de tema com contraste (preto no claro, branco no escuro); só a barra de faturamento abaixo. Barra de abas fixa embaixo (Resumo, Campanhas, Pedidos, Relatórios, Meta Ads) e "Mais" abre a coluna lateral com as demais telas e o perfil (Meu painel/Sair). Também no portal.

## 2026-11-27 — Loja nova: cartões de verificação
- Passo "Conferir tudo": cartões redesenhados com gradiente suave, faixa lateral colorida, ícone em círculo com gradiente (✓ verde / ! âmbar) e rótulo Concluído/Pendente; versões para tema escuro e claro (kit-ui.js v7, operations.css v12). Só visual; regras de status inalteradas.
- Ajuste a pedido: cartões com fundo claro (branco → cinza claro) em ambos os temas, texto escuro e bolinha verde (✓) para concluído / âmbar (!) para pendente (operations.css v13).
- Estilo final escolhido pelo proprietário: pílula compacta — cápsula cinza-clara, bolinha verde (✓) ou âmbar (!) e só o título (operations.css v14).
- Pílula com gradiente (branco → cinza → verde-claro no OK, âmbar-claro no pendente), bolinha com gradiente, ícone e título centralizados (operations.css v15).

## 2026-11-27 — Integrações: "Comece aqui" e Integrar com IA
- Aba "Loja nova" renomeada para "▶ Comece aqui", agora a primeira e a aba padrão de Integrações para quem ainda não escolheu outra (navigation-state default kit).
- Botão "✨ Integrar com IA" (copia um pedido pronto, sem token) nos passos Script na página (simples/avançado), Vendas pelo servidor (substitui o pedido antigo; inclui o script e a regra de remover Purchase do navegador) e Privacidade (publicar /privacidade com o HTML gerado). Se o navegador bloquear a cópia, o pedido fica selecionado para Ctrl+C.
- Passo "Salvar e ligar o envio" mostra "Salvando…" e "Salvo e ligado!" (antes não havia retorno visível). kit-ui.js v8, operations.css v13.

## Repositório único — 27/11/2026
- `analuiza214/verdefy-customer` incorporado com histórico em `customer-source/` deste repositório (commits `95ab64c` e `1dba85e`). Esse repositório antigo não recebe mais alterações; a pasta local `Downloads\Verdefy-Painel` é cópia antiga e vai para `Downloads\verdefy-backups\unificacao-2026-11-27`.
- Scripts na raiz: `npm run test:portal`, `test:portal:integrations`, `check:portal`. CI único em `.github/workflows/validate.yml`. Workers Builds continua publicando só o Worker `verdefy`; Workers do portal seguem com Wrangler a partir de `customer-source/` (nenhum Worker do portal foi republicado nesta mudança).
- Testes: 158 + 1 skip (painel), 45 + 4 integração (portal), checks e dry-runs passaram. Versão ativa após o push: `2db2735c` (02:22 UTC). Sem sessão: `/login` 200, `/api/session` 401, `/` 303.
- Backups `git bundle` dos dois repositórios e a alteração local não commitada de `customer-source/tests/panel.test.js` estão em `Downloads\verdefy-backups\unificacao-2026-11-27`.
- Pasta local oficial: `Downloads\Verdefy-Painel` (clone de `analuiza214/verdefy-painel`). O conteúdo antigo dela foi para `Downloads\verdefy-backups\unificacao-2026-11-27\pasta-antiga-Verdefy-Painel`. `Downloads\verdefy-painel-admin` é cópia obsoleta: não usar; apagar quando nenhuma sessão estiver aberta nela.

## 2026-11-28 — Funil sem cliques
- Cliques, vis. de página e ICs vêm da Meta e não dependem do câmbio: summarize(…, funnelAvailable) mostra o funil mesmo quando a cotação falha (gasto/lucro continuam indisponíveis, sem inventar câmbio). Painel e portal.
- Tokens Meta válidos (geral até 2027-01-02, unificado até 2027-01-18). Causa exata do "—" de 28/11 ainda a confirmar com log de uma carga real do Resumo.

## 2026-12-03 — Conferência da conta Cloudflare nova (62c74bf6…)
- Subdomínio loja-oficial.workers.dev agora na conta nova; workers Verdefy (verdefy, -meta, -sales, -auth, -customer-*, -provisioner, -meta-app) publicados em 29/11 e loja gokoco-tiktok em 01/12. Ativo: verdefy eb93a0b5.
- Dados copiados: verdefy-central com 536 vendas (última paga 01/12, recebida já na conta nova), 23 tabelas, 2 rastreadores, 3.071 eventos (último 03/12), 3 tokens ativos; fila CAPI 58 accepted / 1 uncertain. verdefy-meta com conexão geral e unificada (expira 2027-01-02).
- Login 200 e API sem sessão 401. Pendentes: confirmar Workers Builds (GitHub) na conta nova e desativar crons/workers da conta antiga depois de validar.

## 2026-12-04 — Repositório oficial no GitHub
- Repositório oficial agora é `joseanesantos245/verdefy-painel` (`origin` da pasta `Downloads\Verdefy-Painel`; `main` conferida igual à local no commit `b919550`). AGENTS.md, README.md, `customer-source/README.md` e `customer-source/docs/28-PLATAFORMA-INDEPENDENTE.md` atualizados. Menções a `analuiza214/verdefy-painel` em registros históricos foram mantidas como estavam. Workers Builds ligado ao novo repositório ainda não conferido.

## 2026-12-04 — Comece aqui: status por loja
- Auditoria: "Vendas chegando ao Verdefy" contava todas as vendas do D1 (536, quase todas da GOKOCO) e "Token de vendas ativo" qualquer token do painel; uma loja nova ficava verde sem enviar nada. Não tinha relação com a conexão do Facebook.
- Corrigido: status por rastreador (vendas, Pix gerados, tokens ativos e origem vinculada em `/api/integrations`); token do assistente nasce ligado ao rastreador; início de checkout também por `/finalizar` e por `Verdefy.checkoutData()` (um por página). kit-ui v9.
- Testes: 161 + 1 skip, integrações 9, check ok; prévia local conferida (token de outra loja não marca, token da loja marca). Não publicado nesta etapa. Rastreador Moldes de Natal 2.0 não tem origem vinculada: fica pendente até gerar o token pelo assistente.
- Revisão: acrescentados "Vendas com dados do anúncio" e "Meta recebendo os eventos deste Pixel" no Conferir tudo, com avisos quando falta o rastreio do checkout ou a Meta recusa. Produção (código anterior): verdefy.js 200 para rastreador existente e 404 para inexistente, CORS 204 em origem cadastrada e 403 em estranha, /v1/sales sem token 401, conector exige sessão.
- Publicado: push de 069888b e 8b57f0e; Workers Builds publicou automaticamente o Worker `verdefy` na conta nova (versão 3d2e5b9d, 100%, ~21:01 UTC) — publicação pelo GitHub confirmada na conta nova. verdefy.js em produção já traz o novo início de checkout. Sem sessão: /login 200, /api/session 401, / 303, conector 303; CORS 204/403; /v1/sales sem token 401; gokoco-tiktok.loja-oficial.workers.dev e bellamix-oficial.shop 200. Painel logado não conferido nesta etapa.
- ATENÇÃO: `gokoco-tiktok.online` não resolve no DNS público ("No Reachable Authority at delegation"): os servidores de nomes do domínio não respondem; provável zona ainda na conta Cloudflare antiga ou removida. Não relacionado a esta publicação; nada alterado.

## 2026-12-04 — Gasto com anúncios em "—" (contas em dólar)
- Causa confirmada com sessão do proprietário: a Meta responde (BM Edna, Máximo: US$ 2.663,93), mas a cotação falhava em todos os períodos. Teste no edge da Cloudflare (`wrangler dev --remote`, sem publicar): `olinda.bcb.gov.br` e `api.bcb.gov.br` devolvem 403 para a Cloudflare; do computador local funcionam. Resolve o "—" de 28/11.
- Corrigido `dist/modules/exchange.js`: BCB primeiro; se recusar, PTAX "FECHAMENTO PTAX" pela BrasilAPI (republica os boletins do BCB). A BrasilAPI não serve o dia de hoje: usa o fechamento do dia útil anterior (`previousDay:true`, fonte "BCB PTAX venda (via BrasilAPI)"). Conferido no edge: 5,6065 (03/12). Sem cotação válida continua indisponível (nada inventado).
- Portal de clientes tem cópia própria (`customer-source/dist/modules/exchange.js`) com o mesmo problema; não alterado.
- Publicado ff73214 pelo GitHub (Workers Builds, versão ba2a37af, ~23:30 UTC). Conferido com sessão do proprietário em /api/dashboard (BM Edna): conversão disponível, PTAX 5,6065 de 03/12 via BrasilAPI; Máximo US$ 2.663,93 → R$ 14.935,34 de gasto, lucro R$ 309,11; 7 dias sem gasto (R$ 0). Tela do Resumo não fotografada nesta etapa.

## 2026-12-05 — Chave de status instantânea e mensagens de lucro/prejuízo
- Chave de ativar/pausar (Meta Ads e Campanhas) agora muda na hora; a Meta é atualizada em segundo plano e só erro gera aviso (volta ao estado real). Detalhes em docs/24.
- Novas "Mensagens personalizadas" no app: push com "Prejuízo/Lucro de R$ X" e recado conforme o horário (9h, 12h, 15h, 18h, 21h, 23h30), opt-in por aparelho. Detalhes em docs/17.
- Testes: 168 + 1 skip, integrações e check ok. Prévia local no celular (375x812) conferida com respostas Meta simuladas no navegador: chave instantânea, cliques repetidos = 1 envio, erro reverte; opção visível no diálogo. Portal de clientes não alterado.
- Publicado: commit 64f5a16 pelo GitHub (Workers Builds verdefy/painel/portal com sucesso; versão ativa d978b271, 100%, 23:08 UTC). Sem sessão: /login 200, /api/session 401, /api/push 401, / 303. Segredos WEB_PUSH_VAPID, VAPID_PUBLIC_KEY e SESSION_SIGNING_KEY presentes (só nomes conferidos). Chave e alertas não conferidos com sessão do proprietário; push real depende de ligar a opção no aparelho e de um horário de envio.
- Ajuste pedido pelo proprietário (conferido por ele na Meta: o status muda de fato): coluna "Veiculação" agora acompanha a chave na hora (Meta Ads). Prévia conferida com Meta simulada; 168 testes + check ok.

## 2026-12-05 — Aviso de cookies opcional
- Pedido do proprietário: poder integrar sem mostrar o banner de cookies (visitantes desconfiam). Novo atributo `data-banner="off"` no `verdefy.js`/`consent.js` (services/sales/consent.js) e chave "Mostrar aviso de cookies" no passo Scripts do assistente (dist/kit-ui.js, v=10): muda a linha do script, o pedido para a IA e a página de privacidade gerada. Padrão continua ligado. Detalhes em docs/27 e docs/28.
- Desligado: sem escolha registrada a medição e o envio à Meta seguem como no opt-out; `Verdefy.openConsent()` continua disponível e recusa feita vale.
- Testes: 170 + 1 skip (novo tests/consent-banner.test.js), integrações e check ok. Prévia local conferida (script com `data-banner="off"`, aviso e lista atualizados). Publicado: commit 5de9234 pelo GitHub (Workers Builds). Conferido em 06/12: verdefy.js de um rastreador ativo já traz a leitura de data-banner; sem sessão /login 200, /api/session 401, / 303, kit-ui.js 303. A tela do assistente em produção (atrás do login) não foi aberta.

## 2026-12-06 — Atualização da Meta em segundo plano (tela Meta Ads)
- Pedido do proprietário: a cada atualização automática (5 min) a tabela de campanhas sumia com "Consultando a Meta...". Agora a atualização automática usa o modo silencioso já existente: a tabela fica na tela e é trocada só quando os dados novos chegam; se a Meta falhar, as linhas atuais continuam e aparece só a mensagem de erro. Troca de conta, nível, período ou o botão Atualizar continuam mostrando "Consultando a Meta...".
- Arquivos: dist/app.js e dist/explorer-ui.js (v=harmony10). Teste novo tests/explorer-background-refresh.test.js; 170 testes + 1 skip e check ok.
- Prévia local: a prévia não simula /api/meta/accounts nem /api/meta/explorer (limitação antiga); conferido com respostas da Meta simuladas no navegador e atraso de 2 s: automática manteve 2 linhas o tempo todo; manual esvaziou e mostrou a mensagem, como antes.
- Publicado: push de 7ac1c81 em 06/12 (Workers Builds publica pelo GitHub). Sem sessão: /login 200; /app.js, /explorer-ui.js e / 303. A versão nova atrás do login (app.js/explorer-ui.js v=harmony10) não foi aberta: sem sessão no navegador do agente e sem `gh` para ver o status do build. Falta o proprietário conferir na tela Meta Ads.

## 2026-12-07 — Modo de teste de notificação no portal (temporário)
- Pedido do proprietário: conferir a entrega real do push no próprio aparelho. Implementado apenas como teste marcado, sem simular venda confirmada.
- Portal (`customer-source/`): bloco "Teste de notificação" na aba Notificações. Só envia para aparelhos marcados (`push_devices.test_device`), título `[TESTE] ...` aplicado pelo servidor, corpo `R$ 0,00 · simulação, sem venda real`, fila com chave `test:<uuid>`, limite de 5 envios por minuto e valores entre R$ 0,01 e R$ 100.000,00.
- Não grava venda: `verdefy_sales`, `verdefy_pix_orders`, CAPI, webhook e totais do painel ficam intactos. O aviso real de pedido não é substituído nem deduplicado.
- Arquivos: `customer-source/services/customer-auth/notifications.js`, `services/customer-installation/push.js`, `services/sales/push.js`, `services/sales/push-storage.js`, `tests/push-test-mode.test.js` e `docs/28-PLATAFORMA-INDEPENDENTE.md`.
- Testes: 50 no portal (5 novos) e 171 na raiz (170 + 1 skip); `npm run check` do portal ok. Nada publicado: `runtime.generated.js` é ignorado pelo Git e o deploy depende de autorização. Para valer em produção é preciso publicar o Worker do portal e reenviar o runtime ao Worker da instalação existente, porque o provisionador só envia esse código na criação (`stage='worker'`).
- Remoção combinada para depois: reverter os cinco pontos listados em `docs/28`. O rótulo `[TESTE]` não pode ser retirado mantendo o envio.
- Publicado em seguida, com autorização do proprietário: portal `verdefy-auth` versão `0d8fee07-0469-4d8a-bc4d-3e1a966699eaa` e Worker individual `verdefy-customer-5ed9b15944c04e3084d573b6d7226751` versão `a6f631d9-823e-446f-a151-0464d11c89c27`, com o cron `* * * * *` reaplicado. O código também está no GitHub (`f048235` e `9ad2692`).
- O arquivo local `services/customer-installation/wrangler.5ed9b15944c04e3084d573b6d7226751.local.json` apontava para um D1 que não existe mais (`15d8f62a...`); corrigido para o banco real `caed97bd-fafd-4fa8-8f9b-18870f950733` (`verdefy-customer-163366f731e248df9501c358c8a6f8be`). Sem isso o Wrangler recusa o deploy com `10181`.
- A sessão do Wrangler desta máquina é da conta `62c74bf64b910b45ce905546caf44a8a`, a única acessível; a conta `bcd17c28...` responde 403 e é a que o Wrangler tentou em cache. Publicar exige `CLOUDFLARE_ACCOUNT_ID` explícito nessa conta.
- Conferência após publicar: `/` 200, `/conta` 303 para `/login`, `/api/notifications` 401 sem sessão, `customer-notifications.js` e o `sw.js` com `[TESTE]`, segredos `WEB_PUSH_VAPID`, `VAPID_PUBLIC_KEY` e `META_TOKEN_ENCRYPTION_KEY` preservados e bindings do portal idênticos aos anteriores. O esquema do D1 (`test_device` e `push_test_log`) migra no primeiro POST de notificação.

## Cadastro e login indisponíveis - 07/12/2026

- Sintoma do proprietário: "Criar sua conta" devolve "Não foi possível concluir o cadastro. Confira os dados e tente novamente." e o login devolve "Confira o e-mail, a senha e a confirmação da conta."
- Causa: o projeto Supabase do portal está fora do ar. `pxtpudjyuctbdhhnftku.supabase.co` (organização Verdefy Free, criado em 19/11/2026) responde nome inexistente nos resolvedores públicos, conferido por DNS sobre HTTPS em `cloudflare-dns.com` e `dns.google` (`Status: 3`), enquanto `supabase.co` resolve normalmente. O plano Free da Supabase pausa projetos com baixa atividade por sete dias; o último uso registrado do projeto foi em 29/11/2026.
- Não é regressão do deploy de 08/12/2026. A versão ativa `0d8fe07e-0469-4d8a-bc4d-3e1a96699eaa` (deployment `606ecf9f-31fe-4d34-8dee-df8596c7e7ec`, 100%) mantém `AUTH_URL=https://pxtpudjyuctbdhhnftku.supabase.co`, `CUSTOMER_ORIGIN=https://verdefy-auth.loja-oficial.workers.dev`, `AUTH_EMAIL_DELIVERY=false`, `ASSETS`, `CUSTOMER_INSTALLATIONS`, `SHARED_CUSTOMERS` e os dois service bindings, com `compatibility_date` 2026-11-19. Nenhuma versão foi publicada depois dela.
- Prova de que o Worker está no ar: `GET /login` responde 200 com o formulário, e `POST /login` com credencial inexistente responde 401 com a página do próprio portal. O que falha é a chamada ao provedor de autenticação.
- Correção pendente do proprietário, na conta Supabase: organização Verdefy Free, projeto pausado, **Resume project**. O projeto volta com os mesmos dados, o mesmo `ref` e a mesma URL, sem deploy nem troca de variável. A janela de restauração é de um ano. Se o projeto tiver sido excluído, é preciso criar outro e publicar `AUTH_URL` e `AUTH_PUBLISHABLE_KEY` no Worker `verdefy-auth`.
- Prevenção: plano pago não pausa; no Free, atividade diária no projeto evita a pausa. Procedimento de diagnóstico e correção em `customer-source/docs/28-PLATAFORMA-INDEPENDENTE.md`, seção "Autenticação fora do ar".
- Enquanto não houver restauração, a área autenticada e o push ficam parados; `/r/<slug>` continua servindo a página pública da instalação. Nenhum segredo, binding, banco ou código foi alterado nesta verificação.

## 2026-12-07 — Entrada de Notificações no menu do portal
- Sintoma relatado pelo proprietário ("não está aparecendo nada", print de `/conta`): o menu do painel mostra Resumo, Campanhas, Pedidos, Relatórios, Despesas, Meta Ads, Integrações, UTMs e Taxas, sem nenhum item de notificações.
- Causa: `/conta` é servida por `panelDocument` (`services/customer-auth/panel.js`), que devolve a SPA de `customer-source/dist/index.html`. O menu dessa SPA é estático e não tem Notificações; a página existe em `/conta/notificacoes`, servida por `customerDashboard`/`notificationsPage`, alcançável só por URL direta. O array `navigation` de `dashboard.js` com o item era código morto.
- Correção no portal: `dist/customer-panel.js` (carregado só no portal por `panelDocument`) cria o botão "Notificações" no `aside nav`, com as classes `nav-icon`/`nav-text` usadas por `dashboard-layout.js`, e navega para `/conta/notificacoes` (`location.assign`, listener em fase de captura para o `app.js` não tratar como view). `panel.js` subiu `customer-panel.js?v=4` para `v=5`. O menu das páginas servidas pelo Worker também ganhou o link real em `dashboard.js` (`originalNavigation` navega com `?view=`, então o link entrou como âncora separada).
- Testes: `npm test` do portal 51/51 e `npm run check` ok. Novas asserções em `tests/panel.test.js` e `tests/customer-auth.test.js` conferem o link no HTML renderizado e no asset.
- Publicado: `verdefy-auth` versão `3f729c33-d8f9-4884-b732-32af7aa18b9a` (1 asset novo: `/customer-panel.js`; 84 já existentes). Conferência sem sessão: `/login` 200, `/conta` e `/conta/notificacoes` 303 para `/login`, como antes.
- Continua valendo o bloqueio de cadastro/login do Supabase pausado: o link novo só aparece depois do login.

## 2026-12-07 — Notificações não chegam: permissão bloqueada no navegador

- Sintoma do proprietário: o item do menu apareceu, mas a notificação de teste nunca chega; print de `/conta/notificacoes` com o bloco de teste e o checkbox renderizado como caixa larga.
- Diagnóstico sem sessão: D1 real da instalação `verdefy-customer-163366f731e248df9501c358c8a6f8be` (`caed97bd-fafd-4fa8-8f9b-18870f950733`) com `push_devices`, `push_outbox` e `push_test_log` vazios; `/assets/customer-notifications.js` publicado idêntico ao repositório (6554 bytes); Worker individual na versão ativa `a6f631d9-823e-446f-a151-00464d1c89c27` com as ações `test` e `test-device`; `wrangler tail` dos dois Workers sem nenhum `POST /push` durante a reprodução. O clique parava antes do `subscribe`.
- Causa: permissão de notificações bloqueada no navegador. Com a permissão já negada, `Notification.requestPermission()` responde `denied` sem abrir a janela, o `subscribe` não acontece, nada é gravado e o aviso nunca é enviado. A página só mostrava "Permissão de notificações não concedida." e não dizia onde liberar.
- Correção no portal (`customer-source/services/customer-auth/notifications.js`): mensagem fixa `blocked` com o caminho de correção (cadeado no endereço, permitir, recarregar); checagem de `Notification.permission === 'denied'` antes do pedido; `syncStatus()` na abertura consulta a ação `test-device` do aparelho salvo e só escreve "Notificações ativas neste dispositivo." quando o servidor confirma o registro.
- Correção visual: a página herdava `app.css`/`modern.css` (`input` com `padding:10px 12px`), então o `input[type=checkbox]` virava caixa larga. O CSS agora é o asset `/assets/customer-notifications.css` (`notificationAsset`), com escopo `vf-push`, servido com `text/css`. Estilo inline não serve: o CSP do painel é `style-src 'self'`. `render` em `worker.js` ganhou o parâmetro opcional `styles` e `page` em `dashboard.js` aceita `stylesheet` validado por `/^\/[\w./-]+\.css$/`.
- Testes: portal 52/52 (`npm run test:portal`), integrações 4/4 (`npm run test:portal:integrations`) e `npm run check:portal` ok. Novas asserções em `tests/push-test-mode.test.js` (CSS com `width:18px`, ausência de estilo inline, `Notification.permission === 'denied'`, `syncStatus`) e em `tests/customer-auth.test.js` (stylesheet no `<head>` de `/conta/notificacoes` e ausência dele nas outras páginas).
- Pendente do proprietário: liberar notificações para `https://verdefy-auth.loja-oficial.workers.dev` no cadeado do endereço, recarregar, clicar **Ativar neste dispositivo**, marcar **Este aparelho é de teste** e enviar o teste. Sem isso, nenhum aparelho entra em `push_devices` e nenhuma notificação real ou de teste é entregue.
- Observação: o `<script>` do WhatsApp e a confirmação manual de pagamento não foram tocados; nada de venda, CAPI ou cobrança foi criado neste diagnóstico.




## 2026-12-08 — Teste de notificação recusava o valor ("Informe um valor de teste")
- Sintoma do proprietário: ao clicar em enviar o teste, aparecia "Informe um valor de teste." mesmo com o campo já preenchido (0,01).
- Causa: o script do cliente é um template literal em `customer-source/services/customer-auth/notifications.js`. O regex `/[^\d.,]/g` chegava ao navegador como `/[^d.,]/g`, porque `\d` perde a barra dentro de template literal; a classe passava a apagar os dígitos, o valor virava `","`/`"."`, `Number` dava `NaN` e a conversão para centavos devolvia 0. Reproduzido localmente com o asset gerado pela própria função antes da correção.
- Correção no portal: `parseReais()` no cliente, sem nenhum escape em regex (usa `[0-9]` e `[.]`), lê o campo como real pt-BR (`0,01`, `50`, `50,00`, `1.000`, `1.234,56`, `R$ 25,50`, `0.01`) e envia centavos inteiros; valida a faixa de 1 a 10000000 com a mensagem "Informe um valor em reais entre R$ 0,01 e R$ 100.000,00."; o campo aceita só dígitos, vírgula e ponto enquanto digita e mostra o valor no formato do real ao sair e ao enviar. O `<script>` da página subiu para `/assets/customer-notifications.js?v=2` para o navegador não reaproveitar o asset em cache.
- Servidor (`customer-source/services/customer-installation/push.js`): a mensagem do 400 passou a "Informe o valor do teste em reais, entre R$ 0,01 e R$ 100.000,00."; a validação continua exigindo inteiro entre 1 e 10000000 centavos.
- Testes: portal 54/54 (`npm run test:portal`), integrações 4/4 (`npm run test:portal:integrations`) e `npm run check:portal` ok. `tests/push-test-mode.test.js` ganhou um teste que executa o script publicado em um DOM falso e confere 0,01→1, 50→5000, 1.000→100000, 1.234,56, `R$ 25,50`, a recusa de vazio/0/`100.000,01`, a volta da classe mutilada `[^d.,]` e o `?v=` no `<script>`.
- Publicado: `verdefy-auth` versão `033c09e5-6c9d-4c91-9c3a-1a8d1d4cf646` e `verdefy-customer-shared` versão `ed6f3200-7ba5-4bcf-997c-e33e4cc915a36` em 100%. Conferência do asset em produção: `parseReais` presente, `?v=2`, nenhuma ocorrência da classe antiga.
- Lembrete: em instalação compartilhada o `/push` roda em `verdefy-customer-shared`; alteração em `services/customer-installation`/`services/sales` só vale depois de republicar esse Worker (ver `customer-source/docs/28-PLATAFORMA-INDEPENDENTE.md`).


## 2026-12-08 — Valor do teste com máscara de moeda
- Pedido do proprietário: o campo aceitava `111,1111111`; agora o valor é sempre válido, com os dígitos entrando pela direita como em bancos.
- Portal (`customer-source/services/customer-auth/notifications.js`): `maskReais()` lê o que foi digitado/colado e devolve o valor em reais — `1` vira `0,01`, `11` vira `0,11`, `111` vira `1,11`, e acima do teto para em `100.000,00` —, aplicada nos eventos `input` e `change`; `formatReais()` passou a usar ponto de milhar e dois centavos (`1.234,56`); o campo (`inputmode="numeric"`, `placeholder="0,00"`, `required`) seleciona o conteúdo ao receber foco; `parseReais()` continua convertendo em centavos inteiros no envio.
- Página: `<script>` subiu para `/assets/customer-notifications.js?v=3` para o navegador descartar o asset em cache.
- Testes: `tests/push-test-mode.test.js` simula a digitação (o DOM falso dispara `input`) e confere `1`→`0,01`, `111`→`1,11`, `123456`→`1.234,56`, teto `100.000,00`, `0` limpando o campo, `111,1111111` normalizado e `1234` enviando 1234 centavos; portal 54/54, integrações 4/4 e `check:portal` ok.
- Publicado: `verdefy-auth` versão `74395051-b5a5-4589-a371-b73ba118aebd2`; o asset em produção responde 200 com `maskReais`/`applyMask` e sem a classe mutilada.


## 2026-12-08 — Aviso de cookies removido do verdefy.js
- Pedido do proprietário: a caixa de cookies nunca mais aparece. `services/sales/consent.js` (`installConsent`) não cria banner; só mantém `fbq('consent','revoke')` para quem já tem `denied` gravado e `Verdefy.openConsent()` como função vazia (devolve a escolha gravada). Tag com `data-banner`/`data-policy`/`data-mode` funciona sem erro (atributos ignorados; `opt-in` deixou de bloquear o Pixel). Rastreador (`tracker.js`) e /v1/events, /v1/sales sem alteração.
- Assistente de integração (`dist/kit-ui.js` v=11): sem a caixa "Mostrar aviso de cookies"; script gerado só com `src`; página /privacidade gerada troca "Preferências de cookies" por "Recusar cookies de marketing" (`Verdefy.setConsent('denied')`), para o visitante ainda poder recusar. Lojas com página antiga: o botão antigo passa a não fazer nada.
- Testes: `tests/consent-banner.test.js` reescrito carregando o `/verdefy.js` servido pelo worker (sem "Aceitar"/"Recusar"/"Preferências de cookies"/"verdefy-consent", nenhum elemento criado, `_fbp`/`_fbc` gravados, `consent:"unset"`, PageView com keepalive, `denied` respeitado); `tests/capi.test.js` ajustado (aviso não abre). `tests/tracker.test.js` sem alteração. 172 + 1 skip, integrações 9/9, check ok. Prévia do assistente conferida.

## 2026-12-08 — Celular: totais fixos, seletor em pop-up e campanhas gastando primeiro
- Totais (`dist/mobile-nav.js` v=3, `dist/mobile.css` v=4): no celular a linha "Total · N campanhas" das tabelas Campanhas (`#explorer-table`) e Meta Ads (`#campaign-list .table-wrap`) fica fixa logo acima da barra de abas já ao abrir a tela. É cópia da linha da tabela (mesmas larguras; rolagem lateral sincronizada nos dois sentidos); some quando a linha original está inteira à vista. Computador sem mudança.
- Seletores com pesquisa (`dist/multiselect.js` v=sheet-1): no celular Campanhas e Produtos abrem como pop-up centralizado com fundo escuro, título, pesquisa e "Pronto" (fecha também no fundo e no Esc; a pesquisa é limpa ao fechar). Com a lista aberta a ordem não muda; a nova ordem entra ao fechar.
- Ordem das campanhas (`dist/modules/campaign-order.js`, `dist/app.js` v=harmony11): gastando no período (maior gasto em cima, selo "Gastando") → ativas sem gasto (selo "Ativa") → demais na ordem original. Gasto vem de `campaignReports` do dashboard, casado por conta + ID exatos; gasto de campanhas fora da seleção atual é lembrado enquanto o período não muda.
- Testes: `tests/campaign-order.test.js` novo. 173 + 1 skip, integrações 9/9, check ok. Prévia local conferida em 375x812 (claro/escuro) e desktop; a tela Campanhas da prévia não serve as rotas Meta, então o explorador foi testado com respostas simuladas só no navegador. Sem deploy.
- Publicado: push de `cb2b596` em 08/12 16:48 UTC; Workers Builds publicou o Worker `verdefy` versão `808df034-4ea7-4ff4-acc0-0f16d09a02f2` (100%). Sem sessão: /login 200, /api/session 401, / e /modules/campaign-order.js 303. A tela atrás do login não foi aberta pelo agente (sem sessão); conferir no celular do proprietário.
- Ajuste (08/12): barra de totais alinhada às colunas desde o início (mesma faixa horizontal da caixa da tabela, que tem margem lateral; refeita quando a tabela muda de tamanho). Selo "Gastando" em laranja. `mobile-nav.js` v=4, `mobile.css` v=5.
- Publicado: push de `2e7f70c` em 08/12; Workers Builds publicou `verdefy` versão `d97d83cc-d26a-4a76-a993-e863c474b619` (100%, 17:00 UTC). Sem sessão: /login 200, /api/session 401, / e /mobile-nav.js 303.

## 2026-12-08 — Filtro de produtos a partir dos pedidos
- Antes: "Produtos das lojas" lia só lojas cadastradas (`projects` vazio) e mostrava "Nenhum resultado". Pedidos reais (consulta só leitura no D1): a maioria dos itens chega sem `productId`, só com o nome com variação (ex.: "Escova Modeladora GOKOCO - Preta x1 · Bivolt"); itens de frete (SEDEX 12, JADLOG) e "Taxa Alfandegária" também chegam como itens.
- Agora (`dist/modules/product-links.js`, `/api/catalog`, `/api/products`, `/api/dashboard`): sem lojas cadastradas, produtos = itens dos pedidos (Pix gerado + vendas, histórico todo, um por loja+pedido), identidade por ID ou nome exato, chave curta `p`+16 hex no filtro. Cada produto lista as campanhas dos pedidos (vínculo exato de `campaignFor`). Escolher produto restringe pedidos, campanhas (lista do filtro também), gasto, lucro e funil do site às campanhas ligadas. Aviso explica: campanha com vários produtos entra inteira; campanha sem Pix do produto não entra. Lista ordenada pelo pedido mais recente, com nº de pedidos e "sem campanha" quando nenhum pedido trouxe campanha.
- `app.js` v=harmony12 (produtos vendidos usam `project=all`), `multiselect.js` v=sheet-2 (nota à direita), `mobile.css` v=6. Prévia (`preview.js`) monta os produtos dos pedidos fictícios.
- Testes: `tests/product-links.test.js` (2 novos). Prévia: produto "Loja A" → só a campanha ligada, faturamento R$ 47 e gasto R$ 20 (total R$ 50).
- Publicado: push de `06515cc`; Workers Builds publicou `verdefy` versão `6cb7e136-5532-4245-839e-8940f7c19e0c` (100%, 17:21 UTC). Sem sessão: /login 200; /api/session, /api/products e /api/catalog 401; / e /modules/product-links.js 303. Tela autenticada não aberta pelo agente.

## 2026-12-08 — Produtos agrupados por projeto
- Pedido do proprietário: a lista com todas as variações ficou grande. Agora "Produtos das lojas" mostra só os projetos; marcar o projeto marca todos os produtos dele (todos os Pix do projeto) e o botão de filtro ao lado abre um pop-up com os produtos daquele projeto, com pesquisa e "Todos de …". Rótulo: nome do projeto, "Gokoco · 4 de 5" quando parcial.
- Os pedidos não trazem o nome do site. Regra exata do projeto (`productGroup`): prefixo do `productId` antes de `:`; sem prefixo, a integração (source) do pedido, com o nome da credencial para `src_…`. Nos pedidos reais: Gokoco (escovas, frete, taxa, itens sem ID da integração `gokoco` + IDs `gokoco:`) e Moldes Natal (IDs `moldes-natal:`). Pesquisa na lista principal acha o projeto pelo nome de qualquer produto dele.
- `multiselect.js` v=sheet-3, `app.js` v=harmony13, `mobile.css` v=7. Testes: 176 + 1 skip (novo teste de projeto), integrações 9/9, check ok. Prévia: desktop e 375x812; projeto "Loja A (exemplo)" → só a campanha ligada, R$ 47 / R$ 20.
- Publicado: push de `28970fe`; Workers Builds publicou `verdefy` versão `457859e2-23e4-4511-93c5-8336841b2359` (100%, 17:41 UTC). Sem sessão: /login 200; /api/session e /api/products 401; / e /multiselect.js 303. Tela autenticada não aberta pelo agente.
## 2026-12-08 — Produto ligado às campanhas pelo pixel do site (verdefy 7e6d0e0e)

- Problema: filtrar só Gokoco ou só Moldes Natal mostrava gasto vazio; os Pix recentes chegam sem `utm_id`, então nenhuma campanha atual ficava ligada.
- Correção (commit d6c571d): além do `utm_id` do Pix, o pixel do site registrado no pedido liga o projeto às campanhas cujos IDs aparecem nas visitas desse pixel (ID exato, existente no catálogo Meta). Funil do produto conta as visitas dos pixels do projeto. IDs antigos `moldes-natal-combo`/`moldes-natal-bump-led` passaram para Moldes Natal. Produto sem campanha ligada: gasto sem valor e aviso.
- Conferido com sessão do usuário (hoje): Moldes Natal 6 campanhas ligadas, gasto R$ 25,57, site 72 visitas/18 checkouts; Gokoco 31 ligadas, gasto R$ 0 hoje.
- Limitação: a campanha "08/12 CBO escova v a 1 v a 2" (120250553739270694) não aparece em Pix nem em visitas; só entra no Gokoco quando os anúncios enviarem `utm_id={{campaign.id}}`. Os pedidos Gokoco recentes também chegam sem pixel.
- Sem sessão: /login 200, /api/session e /api/products 401, / 303.


## 2026-12-09 — Ações em massa em ícones (verdefy f9b242c4)

- Meta Ads › Campanhas: barra de ações em uma linha — contador só com o número e ícones ativar/pausar/orçamento CBO (nome no title/aria-label). Nota de rodapé de letras pequenas removida. Commit 1815064.
- Sem sessão: /login 200, /api/session 401, / 303. Tela autenticada não conferida pelo agente.


## 2026-12-09 — Notificações de Pix com urgência alta (verdefy 9f2095b3)

- Diagnóstico: avisos de Pix Gerado eram aceitos pelo FCM ~4 s após o Pix; o atraso vinha do Android (Doze) por falta do cabeçalho Urgency. Agora `urgency: high` em `services/sales/push.js` (commit 91d3b22). Portal `customer-source/services/sales/push.js` ainda sem a mudança.
- Sem sessão: /login 200, /api/session 401, / 303. Entrega no aparelho não conferida pelo agente.


## 2026-12-09 — Um só total na tabela e cabeçalho alinhado (verdefy 53bd21fd)

- Removida a barra flutuante de total do celular (duplicava a linha Total da tabela). Caixa da tabela no celular cabe entre topo e abas. Cabeçalho das tabelas redimensionáveis usa a borda das células (divisórias alinhadas). Commit 71d115c.
- Sem sessão: /login 200, /api/session 401, / 303.


## 2026-12-09 — Tabela termina no pé da tela no computador (verdefy 5b4f365b)

- `dist/table-fit.js`: a caixa da tabela de campanhas ganha a altura até o pé da tela; linha Total e rolagem lateral visíveis ao abrir. No celular (filtros ocupam a tela) mantém a altura do CSS. Commit 85b47a8.
- Sem sessão: /login 200, /api/session 401, / e /table-fit.js 303.


## 2026-12-09 — Todas as lojas do backend-universal enviam ao Verdefy; aviso em qualquer moeda (verdefy 31dd1077)

- Verdefy (commit 234629d): `/v1/sales` aceita venda em outra moeda (ISO, ≠ BRL) só para notificação: `paid` confirmado pelo gateway gera "Venda Aprovada" com valor na moeda original; não grava em verdefy_sales/pix, não soma aos totais em BRL nem vai à Meta. Pix gerado continua só em BRL.
- Ecossistema/backend-universal (commit 3275aec, versão 4b0b1b04): Verdefy ligado em Loja MA, Lojão do Barateiro, Oferta Espanha e nos modelos; conector envia a moeda real (antes BRL fixo). Token geral `VERDEFY_SALES_TOKEN` já existente.
- Fora: Lojão do Barateiro principal (outra conta, sem backend-universal). Primeiro aviso real dessas lojas ainda não observado.


## 2026-12-09 — Dashboards separadas e vendas em outra moeda convertidas (verdefy 8240eba5, commit b61c898)

- Nova dashboard (seletor ao lado de "Dashboard - Principal"; no celular, tocar no nome): reúne lojas (vendas), contas de anúncio (gasto) e pixels (funil). Principal = tudo fora das outras; cada item numa só dashboard. API `/api/boards`, tabela `verdefy_boards` (criada na primeira abertura). Detalhes em docs/33-DASHBOARDS.md.
- `/v1/sales` grava vendas em USD/EUR/etc. com a moeda original (antes só notificava); leitura converte para reais pela PTAX do BCB (por moeda); sem cotação a venda fica fora (`salesConversion.unconverted`). CAPI recebe a moeda original. Gasto de conta em outra moeda também convertido.
- Conferido: 181 testes + 9 integração + check; prévia local (desktop e celular); sem sessão `/api/boards`, `/api/dashboard` e POST respondem 401. Na publicação: 537 vendas, todas BRL. Tela autenticada em produção não conferida pelo agente (login exige a senha do usuário).


## 2026-12-10 — Pixel Verdefy simples: ID do Pixel do Facebook + token da API de Conversões (verdefy 558c7ef4, commit 280defd)

- Integrações → Pixel Verdefy e "Comece aqui": o cadastro pede só o ID do Pixel do Facebook e o token da API de Conversões (nome opcional). O painel confere na Meta (GET /{pixel}?fields=id,name, só leitura), guarda o token cifrado em `capi_tokens` (AES-GCM, segredo `CAPI_TOKEN_KEY` criado na Cloudflare em 10/12, valor nunca exibido), cria o destino `account_id=direct` já ligado e devolve um script único. `drainCapi` envia direto com esse token; os Pixels ligados pelo login continuam pela conexão geral.
- Domínio: registrado sozinho, até 3 por Pixel (`tracking_pixel_auto`), com o botão "+ Adicionar domínio" (até 20 extras) e ✕ para remover. Todas as rotas do domínio valem. Os Pixels antigos com domínio digitado (Gokoco, Moldes) seguem travados: no ar, a origem estranha recebeu 403 no preflight e no evento.
- Conferido: 183 testes + 9 de integração + check; prévia (formulário, cartão, domínios, assistente); sem sessão, `/api/integrations` responde 401 (GET e POST); tracker.js novo no ar sem token. Docs em docs/34-PIXEL-SIMPLES.md.
- Pendente do usuário: Bellamix (`bellamix-oficial.shop/oferta`) ainda usa o script do Pixel "Loja Gokoco" (recusado por domínio); criar o Pixel dela e trocar o script. A tela logada em produção não foi conferida pelo agente (login exige senha).


## 2026-12-12 — Correção do botão "Gerar Pixel Verdefy" (verdefy 70b2c381, commit 1ba8001)

- Sintoma: o clique não criava Pixel (tabelas novas existiam; nenhum `tracking_pixels` novo) e o erro aparecia só no topo de Integrações.
- Correção: mensagem ao lado do botão; ID e token colados são limpos (espaços, texto e quebras de linha); sem validação do navegador travando o envio. Na conferência na Meta, se o token da API de Conversões não puder ler o Pixel, o token é validado com GET /me e aceito sem o nome (`verified:false`); token inválido (código 190) segue recusado. Nenhum evento é enviado na conferência. Assistente "Comece aqui" com a mesma limpeza.
- Conferido: 184 testes + 9 de integração + check; prévia; sem sessão, as rotas respondem 401 e o arquivo da tela redireciona para o login; tracker no ar; origem estranha recebe 403. O erro exato do usuário não foi visto (a tela logada exige a senha); se repetir, a mensagem agora aparece ao lado do botão.


## 2026-12-12 — Comece aqui com card laranja de explicação (verdefy 30a216ca, commit 23da9f3)

- Cada passo do assistente (início, checkout, rastreador, Meta, script, UTMs, vendas, privacidade, conferir) e a aba Pixel Verdefy têm um card laranja clicável (`details.kit-guide`) com: para que serve, onde colocar, onde NÃO colocar, quando pular e como conferir. O passo do script traz um desenho do HTML (no `<head>` sim, no `<body>` não) e abre sozinho até chegar a primeira visita.
- Nova opção em "Onde fica o checkout": **Backend já integrado** (ex.: lojas do painel-mestre/backend-universal). Ela pula token e conector, mostra só o código do checkout (`rastreamento.rastreio` = `Verdefy.checkoutData()`), tem pedido pronto para IA, e o passo fica concluído quando chegam vendas com os dados do anúncio. Em "Conferir tudo" o item de token não aparece nesse caso.
- Corrigido: em Pixel novo sem domínio, "Abrir minha página" abria o próprio painel; agora pede o endereço (https). Os cards aparecem mesmo antes de escolher o rastreador.
- Conferido: 184 testes + 9 de integração + check; prévia nos temas claro e escuro e no celular (375 px), sem estouro de largura nem erro no console; no ar, sem sessão, as rotas respondem 401 e as páginas redirecionam para o login (303); tracker 200. A tela logada não foi vista no ar (exige a senha).
- Também em 12/12 (Ecossistema): Loja MA passou a levar UTMs e rastreio Verdefy no pedido (loja-ma db8df08a, commit f67e1cf). Revogadas 3 credenciais de vendas sem uso (Moldes de Natal, Loja Gokoco 2ª, Loja do Barateiro); a central do painel-mestre e a da GOKOCO continuam ativas.

## 2026-12-16 — Meta Ads compacto (verdefy 3dde718c, commit 2a7c112)
- Linhas de 43 px (caixinha de seleção herdava 40 px), ~10 campanhas visíveis em 1800x900; abas, barra, filtros e ações em lote mais baixos. "Editar colunas" virou lápis ao lado da setinha do dashboard (só Meta Ads; no celular na barra de cima). "Limpar seleção" removido; "Atualizar" menor.
- 184 testes + check; prévia desktop e celular com campanhas simuladas. Push não disparou mais o build do Worker `verdefy` no GitHub (só portal/painel); publicado com `npx wrangler deploy` a partir de HEAD = origin/main limpo. Sem sessão: /login 200, /api/session e /api/dashboard 401, / 303. Tela logada não aberta pelo agente.


## 2026-12-16 — Imposto Meta por conta de anúncio (verdefy 3a9bd861, commit 18382a3)

- Pedido do usuário: escolher em quais contas de anúncio entra o imposto Meta (para bater com a Utmify, que aplica 8,99% em uma conta; o Verdefy aplicava 12% em todas).
- % Taxas → Imposto Meta: a janela pergunta "Todas as contas" (inclui contas conectadas depois) ou "Só nas contas que eu marcar" (caixinhas, marcar/desmarcar todas; conta já usada em outra regra fica travada). Quadro "Como fica em cada conta de anúncio" mostra a alíquota efetiva e o motivo.
- Regra (`metaRate`): conta marcada > regra "todas as contas" > **sem imposto**. Sem nenhuma regra cadastrada continua 12% em todas. Em produção ainda não há tabela `finance_rules` (nenhuma regra), então os números não mudaram com a publicação; mudam quando o usuário salvar a primeira regra.
- docs/03 corrigido: imposto por conta, lucro com custos, ROI = lucro ÷ gasto (como o código calcula).
- Conferido: 185 testes (novo teste da regra) + 9 de integração + check; prévia com 3 contas fictícias; no ar, sem sessão, /api/fees (GET e POST) e demais rotas respondem 401. Observação: uma rodada de `npm test` logo antes do envio mostrou 15 falhas transitórias enquanto outra sessão editava a mesma pasta; a rodada seguinte passou (185/0).

## 2026-12-16 — Limite diário de leituras D1 (verdefy 2d5b4d2b, commit aecf04e)
- Painel exibiu `D1_ERROR: ... free tier daily row read limit` (5 milhões de linhas/dia na conta). `wrangler d1 insights` (24h): ~3,8 mi lidas pela rotina de cada minuto da fila CAPI (5 consultas varrendo `capi_outbox`/`capi_attempts`, sem índice), ~860 mil pela lista de Pixels (contagem/última visita varrendo `tracking_events`), ~310 mil por resumo de vendas e `DISTINCT pixel_id`.
- Correção aditiva: índices `capi_outbox_state_next(state,next_at)`, `capi_attempts_at(at)` (criados em `initCapi`, segundo batch) e `tracking_events_pixel_at(pixel_id,at)` (criado na ingestão de eventos). Limpeza de corpo/expiração/tentativas antigas da fila agora roda uma vez por hora; recuperação de envio travado (`sending`) segue a cada minuto. EXPLAIN QUERY PLAN confirma uso dos índices.
- 185 testes centrais, 9 de integração e check passaram. Publicado com `npx wrangler deploy` de HEAD = origin/main limpo. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401.
- No momento da publicação o D1 seguia bloqueado até 00:00 UTC: `/verdefy.js` respondia 500 (1101) com D1_ERROR confirmado por `wrangler tail`, não pela mudança. Os índices são criados pelo próprio código após a liberação; backup prévio do D1 não foi possível durante o bloqueio (mudança só acrescenta índices). Pendente: conferir leituras no dia seguinte; contagem de visitas por Pixel continua proporcional ao total de visitas.

## 2026-12-16 — Resumo com buracos com menu fixado (verdefy e0672cb5, commit 4dae42e)
- Causa: layout livre salvo em pixels (localStorage) numa área mais larga; com menu lateral fixado/janela menor, `arrangeFree` limitava o x dos cards da direita e o empurrão por sobreposição os descia uma linha, deixando buracos. Não relacionado à publicação do D1.
- Correção: `fitWidth` em `dashboard-editor.js` encolhe x e largura na mesma proporção mantendo o gap quando a borda direita do layout passa da área; layout salvo não é alterado. Versão do editor `harmony21`.
- Simulação 4 colunas salva em 1769 px exibida em 1611 px: 6 linhas com buracos → 3 linhas. Prévia 1890 px com menu fixado: 4 cards por linha. 185 testes e check passaram. Publicado de HEAD = origin/main; sem sessão: / 303, /login 200, APIs 401, assets 303 (conteúdo logado não conferido pelo agente).

## 2026-12-17 — Ativar/pausar selecionadas sem janela (verdefy b027fc8c, commit ff2a096)
- Pedido do proprietário: na tela Campanhas, "Pausar selecionadas" e "Ativar selecionadas" agem como a chave individual: as chaves de todas as campanhas marcadas mudam no clique, sem a janela "Alteração em lote".
- `setEntitiesStatus` (`dist/entity-status-ui.js`) + `backgroundBulkStatus`/`limitConcurrency` (`dist/modules/ad-action.js`): cada campanha usa a fila de `backgroundStatus` e `directStatus` (consulta, permissão, `expected`, `operationId`), no máximo 3 envios à Meta por vez. Sucesso não mostra mensagem; falha mostra um aviso único com as campanhas afetadas e confere a tabela de novo em silêncio. Limite de 50 por operação mantido. "Alterar orçamento CBO" continua com a janela (precisa do valor).
- 189 testes centrais (2 novos em `tests/bulk.test.js`), 9 de integração e check passaram. Prévia local com Meta simulada na página: 5 marcadas → chaves desligadas no clique, sem janela, 5 consultas + 5 gravações com pico de 3 simultâneas; ativar com 1 sem permissão → 4 gravadas, aviso único e chave da falha de volta ao estado real. Nenhuma campanha real alterada.
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo (ff2a096). Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401, assets 303. Tela logada não aberta pelo agente.

## 2026-12-18 — ROI = faturamento líquido ÷ gastos totais (verdefy 1bad1f56, commit a43a328)
- Pedido do proprietário: Conta Escova 2 com gasto R$ 55 e líquido R$ 89 mostrava ROI 0,50 (fórmula antiga lucro ÷ gasto). Agora ROI = líquido ÷ (gasto Meta + imposto Meta + custos), convenção da Utmify: 1 = empate, acima de 1 = lucro, sem venda = 0. No caso relatado (imposto padrão 12%): 89 ÷ 61,60 = 1,44. ROAS (bruto ÷ gasto) não mudou.
- Alterado em `model.js` (summarize: Resumo, Campanhas, quebras), `column-totals.js`, `reports-ui.js` (linhas e total), cores (verde acima de 1, vermelho abaixo) em `column-editor.js`, `dashboard-editor.js`, `campaign-ui.js` e reports; textos de ajuda em `column-metrics.js`/`dashboard-metrics.js`; docs 03 e 20.
- Portal de clientes (`customer-source`) não alterado: continua com lucro ÷ gasto.
- 188 testes centrais (novo caso 89/55 → 1,44), 9 de integração e check passaram. Prévia: líquido R$ 110,75, gasto R$ 50 + imposto R$ 6 → ROI 1,98.
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo (a43a328). Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401. Tela logada não aberta pelo agente.

## 2026-12-18 — ROI espelhado em todo o painel (verdefy ab296fad, commit 1b61504)
- Pedido do proprietário depois de ver 0,31 numa tela com prejuízo: "1 é o empate, tudo que for prejuízo é −1 em diante", aplicado ao painel inteiro.
- Regra única `roiFrom(net, profit)` em `dist/modules/model.js` (e cópia em `customer-source/dist/modules/model.js`): x = lucro ÷ gastos totais (anúncios + imposto Meta + custos = líquido − lucro); ROI = 1 + x com lucro, x − 1 com prejuízo; sem gasto/líquido = —. Exemplos: líquido 89 e gastos 61,60 → 1,44; líquido 89,90 e gastos 288,19 → −1,69; sem venda → −2,00. Usada em summarize (Resumo, Campanhas, quebras, UTMs), totais das tabelas e Relatórios. Verde acima de 1, vermelho abaixo.
- Portal de clientes: mesma regra nos mesmos arquivos (model, column-totals, reports-ui, cores, textos de ajuda); `runtime.generated.js` recompilado (ignorado pelo Git).
- Raiz: 188 testes, 9 de integração e check. Portal: 54 testes, 4 de integração e check. Prévia admin: Resumo 1,98 em verde, Relatórios 4,85; `roiFrom` do caso de prejuízo = −1,69.
- Admin publicado com `npx wrangler deploy` de HEAD = origin/main limpo (1b61504). Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401. Tela logada não aberta pelo agente.
- Portal publicado com autorização do proprietário (commit 1b61504, `CLOUDFLARE_ACCOUNT_ID=62c74bf6…` explícito, pois o Wrangler tentou primeiro a conta em cache `bcd17c28…` e recebeu erro 10000): `verdefy-auth` `1b714c43-6df2-4f2f-aba1-7b9f19aed027`, `verdefy-customer-shared` `01589249-26a5-4c4b-85ee-ad1ee3490fdd`, `verdefy-customer-5ed9b15944c04e3084d573b6d7226751` `1d5784fa-419b-4498-9197-a00e8daaff6a` (cron `* * * * *` mantido) e `verdefy-provisioner` `7a968ccd-8264-480f-bbcb-b08e6252b501` (runtime de novas instalações), todos a 100%. Sem sessão no portal: / 303, /login 200, /conta 303, /api/dashboard 401. Tela logada de cliente não aberta pelo agente.

## 2026-12-18 — Todos os eventos padrão do site para a Meta (Ver conteúdo, carrinho, contato, lead, busca)
- Pedido do proprietário: o Gerenciador de Eventos mostrava PageView, InitiateCheckout, AddPaymentInfo e Purchase, mas não ViewContent nem AddToCart. Não era erro: o rastreador só conhecia PageView/InitiateCheckout.
- `services/sales/tracker.js`: ViewContent automático em página de produto (JSON-LD/metatags/endereço, com nome, SKU, preço), AddToCart em clique de botão de carrinho/comprar (fora do checkout), Search por `?q=`/`?s=`/`?busca=`, Contact em link de WhatsApp/tel/mailto, Lead em formulário com e-mail/telefone fora do checkout, `Verdefy.track` aceita também CompleteRegistration e AddToWishlist. Com `fbq` na página dispara o mesmo evento com o mesmo `eventID` (deduplicação). ID anônimo do navegador (`verdefy:visitor`) vai como `external_id` SHA-256 em todos os eventos e no pedido (`tracking.visitor_id`), ligando visita, carrinho, Pix e compra. Detalhes e tabela em docs/27.
- `capi.js`: lista de eventos ampliada, `custom_data` validado (valor, moeda, content_ids/name/type/category, num_items, search_string), `external_id` do visitante somado ao da loja, fila envia até 50 por minuto (antes 10).
- Defeito antigo corrigido: no `/tracker.js` servido (sem o helper `__name`), a criação do `_fbp`/`_fbc` falhava em silêncio; o `/verdefy.js` não tinha o problema.
- Testes: 194 + 1 skip (novo `tests/site-events.test.js`), 9 de integração e check. Navegador real (Chromium do app, página isolada, fetch/fbq simulados): PageView, ViewContent (R$ 1.299,90, SKU), AddToCart com o mesmo `eventID` do fbq, Contact, Lead e `_fbp` criado. Nenhum evento enviado à Meta durante os testes.
- Portal de clientes (`customer-source`) não alterado: o rastreador dele é outra cópia, mais antiga.

## 2026-12-18 — ROI e ROAS espelhados: prejuízo = quantas vezes o gasto passou do que entrou
- Pedido do proprietário: com gasto R$ 276 e bruto R$ 89,90 o ROI mostrava −1,71; o esperado era cerca de −3. A regra anterior somava a fração do prejuízo ao −1.
- ROI (`roiFrom`): gastos totais = anúncios + imposto Meta + custos. Com lucro: líquido ÷ gastos totais (Escova 2 continua 1,44). Com prejuízo: −(gastos totais ÷ líquido). Ex.: gastos R$ 288,19 e líquido R$ 89,90 → −3,21. Sem venda (líquido 0) → — em vez de −2.
- ROAS (`roasFrom`, novo): 1 = empate. Com retorno: bruto ÷ gasto. Abaixo do empate: −(gasto ÷ bruto). Ex.: gasto R$ 276 e bruto R$ 89,90 → −3,07. Sem venda → —. Aplicado em Resumo, colunas, totais, Relatórios e painéis personalizados, admin e portal. ROAS Meta continua o número da Meta (o total reconstrói o valor de compra a partir dele).
- Testes: raiz 195 + 1 skip, 9 de integração e check; portal 55, 4 de integração e check. Prévia admin: módulos carregam sem erro, `roasFrom` −3,07 / 1,63, `roiFrom` −3,44 para o caso do proprietário.
- Admin: o primeiro `wrangler deploy` (3e0777ae) foi feito da pasta com mudanças não commitadas de outra tarefa (rastreador ViewContent/AddToCart em `services/sales`), que entraram no ar por cerca de 1 minuto. Republicado de cópia limpa do commit 6488adb: `verdefy` `f8766f6a-213c-49d1-bcfa-a5223840e311` a 100%. Lição: publicar o admin só de worktree limpa quando houver mudanças locais.
- Portal (sem mudanças locais, `CLOUDFLARE_ACCOUNT_ID` explícito): `verdefy-auth` `096aaf33-076d-45e6-9650-be3493561211`, `verdefy-customer-shared` `5c756a62-7ac1-4ae6-a915-3576f2d59b3b`, `verdefy-customer-5ed9b15944c04e3084d573b6d7226751` `c0c34089-2bc1-43c8-8359-e190d2585ead` (cron mantido), `verdefy-provisioner` `652d7b2b-1c7b-4f3c-a686-07d3143ced24`.
- Sem sessão: admin / 303, /login 200, /api/session e /api/dashboard 401; portal / 303, /login 200, /conta 303, /api/dashboard 401. Telas logadas não abertas pelo agente.
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo (600ec68): `verdefy` `e7247f81-c950-4ca6-9953-b1de9ff4e1c4` a 100%. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401. `/tracker.js` e `/verdefy.js` de um pixel real: 200, `no-store`, com AddToCart e `verdefy:visitor`; os scripts já instalados nas lojas pegam a versão nova sem reinstalar. Passo Privacidade do Comece aqui ganhou aviso: não gera script nem pega cookies (quem pega é a linha do passo Script). Eventos reais na Meta ainda não conferidos.

## 2026-12-18 — Atribuição pelo comprador (venda sem UTM herda a campanha)

- Caso real: Lojão do Barateiro, venda R$ 97,90 paga às 15:44 chegou sem UTM (cliente voltou pelo link do WhatsApp, entrou em / às 15:40). A Meta atribuiu ao anúncio; o painel não.
- `services/sales/attribution.js`: Pix/venda sem UTM herda as UTMs e o fbc do último pedido com UTM do mesmo comprador (mesmo e-mail/telefone/ID em SHA-256, ID anônimo ou _fbp), da mesma loja, em até 30 dias. Tabela `customer_attribution` guarda só SHA-256(loja+identificador); limpeza de hora em hora no cron. Consentimento recusado não entra.
- Limitação: a loja precisa mandar `cliente` (e-mail/telefone) no Pix gerado; não dá para conferir isso nos pedidos antigos (o servidor não guarda identificadores, e a fila CAPI apaga o corpo depois de aceito). A venda de 15:44 e as anteriores não foram corrigidas.
- Testes: `tests/attribution.test.js` (4 casos); `npm test` 199 pass/0 fail/1 skipped, integrações 9, check ok.
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo (981fa6d): `verdefy` `d96ffa30-42e3-4de7-979b-68d0a4a89467` a 100%. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401, POST /v1/sales sem token 401. A tabela é criada no primeiro Pix recebido; a herança real ainda não foi observada.

## 2026-12-18 — Tarja "venda não trackeada" na aba Campanhas

- Tarja laranja ao lado do contador (nível Campanhas) com as vendas pagas do período sem ID de campanha; clique abre a lista e "Informar campanha" (campanha → conjunto → anúncio carregados da Meta). Servidor confere IDs na Meta, conta autorizada e loja da conta; grava UTMs com IDs na venda e no Pix (`manualAttribution` guarda as originais). Venda com campanha própria não é alterada.
- Arquivos: `dist/modules/manual-attribution.js`, `dist/untracked-ui.js`, rota em `dist/_worker.js`, CSS em `harmony.css` (v=24), `app.js?v=untracked1`. Prévia com rota simulada em `preview.js`.
- Testes: `tests/manual-attribution.test.js` (5); `npm test` 204 pass/0 fail/1 skipped; integrações 9; check ok. Prévia: tarja ao lado do 0, seleção campanha/conjunto/anúncio e salvar conferidos; sem erros no console.
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo (4afe93c): `verdefy` `f3403627-4776-4b35-a066-7991bf14e30a` a 100%. Sem sessão: / 303, /login 200, APIs 401 (inclusive POST /api/manual-attribution), assets 303. Tela logada não aberta pelo agente; a venda real de R$ 97,90 (18/12 15:44, Lojão) deve aparecer na tarja do dia.
- 18/12: janela ganhou "Prefiro digitar os códigos" (IDs de campanha/conjunto/anúncio; basta o do anúncio, o resto vem da Meta e precisa bater). `tests/manual-attribution.test.js` 6 casos; `npm test` 205 pass/0 fail; prévia conferida (código inválido recusado, só anúncio salva).
- Publicado (8c54999): `verdefy` `fd5ba19f-2655-4baf-832d-656d20cf3c65` a 100%. Sem sessão: / 303, /login 200, /api/session e POST /api/manual-attribution 401.

## 2026-12-18 — Sem venda mostra o prejuízo (ROAS, ROI e margem)

- Pedido do proprietário: campanha/conjunto/anúncio com gasto e sem venda mostrava — em ROAS, margem e ROI; quer o número negativo como no Resumo.
- Regra (`dist/modules/model.js`: `roasFrom`, `roiFrom`, `marginFrom`, parâmetro `unit` = R$ 1 na unidade usada): sem venda conta como se tivesse entrado R$ 1,00. Ex.: gasto R$ 223,42 → ROAS −223,42; ROI −(gastos totais); margem = lucro ÷ R$ 1. Com venda, nada mudou (276 / 89,90 → −3,07). Vale para Resumo, tabelas (linhas e total) e Relatórios. Sem gasto continua —.
- Portal de clientes (`customer-source`) não alterado: tem cópia própria de model/column-totals.
- Testes: `central.test.js` e `column-totals.test.js` atualizados para a regra nova; `npm test` 205 pass/0 fail; integrações 9; check ok. Prévia: Resumo e total da tabela dão −223,42 nos três; com venda −3,07.
- Publicado (52e51a5): `verdefy` `7813c17d-bb07-464d-85dd-bf301448bc2c` a 100%. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401. Tela logada não aberta pelo agente.

## 2026-12-18 — ROAS igual ao Gerenciador de Anúncios da Meta

- Pedido do proprietário ("pesquisa como o gerenciador mostra e insere do mesmo jeito"): ROAS = faturamento bruto ÷ gasto, sem sinal negativo (276 / 89,90 → 0,33 em vermelho; 55 / 89,90 → 1,63). Sem venda → — (a Meta mostra traço sem compra). Substitui o ROAS espelhado e a regra "como se entrasse R$ 1" publicada antes no mesmo dia.
- ROI e margem não existem no Gerenciador: ROI continua espelhado (1 = empate) e margem = lucro ÷ líquido; sem venda os dois voltam a —. Lucro sem mudança.
- Portal de clientes não alterado (cópia própria, ainda com ROAS espelhado).
- Testes: `npm test` 205 pass/0 fail; integrações 9; check ok.
- Publicado (d0c94d9): `verdefy` `abab670f-7132-4c8e-82b6-8377b640a9b8` a 100%. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401. Tela logada não aberta pelo agente.

## 2026-12-19 — Domínio do site no "Integrar com IA"

- Campo "🌐 Domínio do seu site" acima de "Copiar pedido para a IA" (script, privacidade, vendas e checkout conectado). O domínio digitado (aceita www, caminho, sem https) vira https://host e entra no pedido; fica salvo por rastreador no localStorage do assistente. Vazio ou inválido não copia e avisa. `kit-ui.js?v=15`, `harmony.css?v=26`.
- Testes 205/0, integrações 9, check ok. Prévia: "www.Minhaloja.com.br/produto/x" → "https://www.minhaloja.com.br" no pedido; vazio e "minha loja" recusados.
- Publicado (a89cb4f): `verdefy` `6ad8f0e9-4e1d-4f4d-94e5-8f4d68ac3e38` a 100%. Sem sessão: / 303, /login 200, /api/session 401.

## 2026-12-19 — Orçamento editado direto na tabela (sem janela)

- Lápis de orçamento (aba Campanhas e Meta Ads) abre um campo na própria célula: valor na moeda da conta (R$ ou US$), conversão "≈ R$ …" ao lado quando a conta não é em real, Enter/✓ salva, Esc/✕ cancela. Orçamento nos conjuntos (ABO): seletor do conjunto na própria célula.
- Salva pela mesma rota `/campaign-update` (valor esperado, operationId, withAdAction); depois recarrega a tabela. Cotação: `data-budget-rate` (explorer: linha já convertida ou `report.exchange.rate`; Meta Ads: `budgetRate`). Sem cotação mostra "Cotação indisponível" e salva mesmo assim na moeda da conta.
- Prévia: R$ 12,63 abre na célula; conta USD simulada com cotação 5,5 → 20 US$ mostra ≈ R$ 110,00 e salva; Esc cancela; janela não abre; console sem erros. Testes 205/0, integrações 9, check ok.
- Publicado (bef5da2): `verdefy` `ab33bbfa-87be-4552-8583-a435acdf162d` a 100%. Sem sessão: / 303, /login 200, APIs 401. Edição real de orçamento não feita pelo agente.
- 19/12: visual do campo refeito (uma linha: caixa única R$/US$ + valor, ✓ e ✕ quadrados de 28 px, texto pequeno embaixo; sem borda dupla do tema). `harmony.css?v=28`; prévia clara e escura conferida.
- Publicado (58b6c4d): `verdefy` `0a328c5e-d576-4d2c-801a-6dee620746c1` a 100%. Sem sessão: / 303, /login 200, /api/session 401.

## 2026-12-19 — Colunas fixas à esquerda nas tabelas (como o Gerenciador)

- `stickLeft` em `dist/column-editor.js`: o bloco inicial de colunas entre caixinha, Status, Veiculação e Campanha/Nome fica fixo (position: sticky com left calculado pela largura real, recalculado em redimensionamento e na linha de totais). Aba Campanhas (campanhas/conjuntos/anúncios) e Meta Ads. Fundo opaco com a zebra/hover/selecionada nos temas claro e escuro; sombra na última coluna fixa.
- Se o usuário mover outra coluna para antes delas, só as que continuarem no começo ficam fixas.
- Prévia: rolando 600 px, Campanha continua no mesmo lugar; claro e escuro conferidos; Meta Ads com Nome e Status fixos. Testes 205/0, integrações 9, check ok.
- Publicado (e7dd30b): `verdefy` `69374e5d-8743-4a73-8e1c-f3535b921316` a 100%. Sem sessão: / 303, /login 200, /api/session 401.
- 19/12: correção das colunas fixas: em linhas sem gasto (row-idle) a célula Veiculação tinha opacity .6 inteira e o conteúdo rolado aparecia por trás. Agora a célula fixa fica opaca e só o conteúdo esmaece. Conferido no painel real (Chrome do proprietário) e na prévia. `harmony.css?v=30`.
- Colunas da Utmify (63 na tela Campanhas, lidas em 19/12) já existem todas no editor de colunas do Verdefy. Ciclo do cartão, Cartão de crédito e ARPU continuam '—' por decisão registrada (sem dados de cartão; ARPU exige identidade estável de cliente).
- Publicado (bc2a882): `verdefy` `246b68f4-4a78-4b22-96ae-32131708b403`. Conferido no painel real com rolagem lateral: as 4 colunas fixas ficam opacas, inclusive nas campanhas desativadas.

## 2026-12-19 — Colunas fixas sem fresta, nomes da Utmify e duplo clique ajusta ao texto

- Rastro nas colunas fixas: com `border-collapse: collapse` as divisórias são da tabela e não andam com a célula sticky, deixando 1px por onde o texto rolado aparecia. Tabelas da aba Campanhas/Meta Ads agora usam `separate` + `border-spacing:0` (mesmo visual: só borda direita e inferior). Diagnóstico feito no painel real (CSP bloqueia estilo injetado; teste via CSSOM).
- Editor de colunas: cada coluna mostra também o nome por extenso usado na Utmify (`fullNames` em column-metrics.js) e a busca procura por ele (ex.: 'custo por visualização' → CPV). As 63 colunas da Utmify (Campanhas → Personalizar colunas, lidas em 19/12) têm equivalente; Ciclo, Cartão e ARPU seguem '—' por decisão registrada.
- Duplo clique na divisória do cabeçalho agora ajusta a largura ao maior texto da coluna (`fitWidth` em table-resize.js), em vez de voltar ao padrão; Home restaura o padrão. Prévia: Faturamento Bruto 48 px (cortado) → 151 px sem corte.
- Testes 205/0, integrações 9, check ok.
- Publicado (dd9535c): `verdefy` `ca33cea2-862f-4d5b-a398-021ef1de5185`. Painel real: tabela em `separate`, colunas fixas sem rastro ao rolar. Sem sessão: / 303, /login 200, /api/session 401.

## 2026-12-19 — Botão "Melhor funil" no Resumo

- Ao lado do seletor de campanhas do Funil de conversão: `🏆 Melhor funil` escolhe a campanha com maior lucro no período (desempate: vendas aprovadas, depois líquido), entre as do filtro atual de conta/produto, e aplica o filtro só nela. A linha abaixo do título mostra nome, vendas aprovadas, lucro e ROI. `✕ Ver todas` volta para todas. Só entram campanhas com venda atribuída por ID exato; sem venda no período mostra aviso e não muda nada.
- Regra em `dist/modules/best-funnel.js` (teste `tests/best-funnel.test.js`); interface em `dist/app.js` (usa `campaignReports` já carregados, sem consulta nova).
- Prévia: escolheu loja-b_cbo_02nov_pr2_img03 (1 venda, lucro R$ 35,90, ROI 2,07), funil filtrado e volta para todas; console sem erros.
- Publicado (d7c1365): `verdefy` `c8859b8e-e3ac-4126-878b-ecffa01520d0`. Painel real: escolheu 18/12 Volume Esc (3 vendas, lucro R$ 10,27, ROI 1,10); filtro devolvido para todas as campanhas. Sem sessão: / 303, /login 200, /api/session 401.
- 19/12: a pedido do proprietário, a linha do Melhor funil mostra só o nome da campanha (sem vendas, lucro e ROI). `app.js?v=best2`.
- Publicado (e2b36a7): `verdefy` `b67a5e20-27af-4adf-b70c-5f4dc60862de`. Sem sessão: / 303, /login 200, /api/session 401.

## 2026-12-20 — Ajustes do celular: métricas em pop-up, mover card ao segurar, Melhor funil, Campanhas (verdefy 83776fb5, commit 594add8)
- Resumo → lápis (celular): a lista de métricas não fica mais aberta na tela; botão "＋ Adicionar métricas" abre pop-up (× fecha). No desktop a lista lateral continua igual.
- Mover card no celular: tocar seleciona (borda verde), tocar e segurar 0,32 s libera o arraste (vibra); arrastar sem segurar cancela; card não selecionado deixa a tela rolar (`touch-action: pan-x pan-y`). Mouse continua arrastando direto.
- Funil: "🏆 Melhor funil do período" desceu (margem 12px) e não sobrepõe o "✕ Ver todas".
- Campanhas (≤760px): colunas `col-sticky` ficam estáticas (a tabela rola inteira); filtros (nome, status, período, datas, conta) recolhidos atrás de "Ver filtros"/"Ocultar filtros". Desktop sem mudança.
- Arquivos: `dashboard-editor.js/.css`, `explorer-ui.js`, `harmony.css` (v=33), `mobile.css` (v=10), `index.html`, versões de import `touch1`.
- Testes: 207 pass/1 skip, integrações 9, check ok. Prévia 375×812 com toques simulados (rolagem não move, toque rápido no selecionado não move, segurar move, toque fora desseleciona) e desktop (arraste com mouse, filtros visíveis, colunas fixas).
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo: `verdefy` `83776fb5-0115-4501-a59c-5c799a592351`. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401, assets 303. Tela logada não aberta pelo agente.
- Portal de clientes (`customer-source`) não recebeu esses ajustes (tem cópia própria das telas).

## 2026-12-20 — Celular: nome primeiro com ponto de veiculação, só ativas por padrão, puxar para atualizar (verdefy dbf6f1ef, commit c5934f7)
- Tabelas de campanhas/conjuntos/anúncios (Campanhas e Meta Ads, ≤760px): ordem caixinha → nome → status/métricas; a coluna Veiculação sai e vira ponto colorido antes do nome (verde ativo, vermelho desativado, âmbar outros; atualiza junto com a chave). Só exibição: a ordem salva das colunas continua a do desktop e o arraste de colunas fica desligado no celular.
- Campanhas no celular começa com Status = Ativos (também ao trocar de nível) até a pessoa escolher outro status no filtro; a escolha fica em `localStorage` (`verdefy.explorer.mobileStatusChosen`).
- Puxar para baixo no topo da tela aciona "Atualizar dados" (ou "Atualizar" em Campanhas), com aviso "Puxe/Solte para atualizar" e "Atualizando…". Desligado na edição de cards, com menu aberto e sobre tabelas/campos; `overscroll-behavior-y: contain` evita o recarregar do navegador.
- Testadas e descartadas a pedido do proprietário (não publicadas): topo que encolhe ao rolar e funil em lista no celular.
- Testes: 207 pass/1 skip, integrações 9, check ok. Prévia 375×812 (tema escuro) e desktop sem mudança. Publicado com `npx wrangler deploy` de HEAD = origin/main limpo: `verdefy` `dbf6f1ef-3cb5-4550-87d1-991a966ae80a`. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401, assets 303. Tela logada não aberta pelo agente; portal de clientes não alterado.

## 2026-12-20 — Veiculação como ponto também no computador; chave de status com folga (verdefy ec611476, commit 60940a0)
- Pedido do proprietário: no computador a coluna Veiculação também vira o ponto colorido antes do nome (mesma regra do celular). A ordem das demais colunas e as colunas fixas do desktop continuam; ao arrastar colunas, "delivery" segue salvo logo antes do nome para não sumir da preferência.
- Celular: a chave de Status ficava colada no Orçamento. Coluna Status tem largura mínima de 92px (também quando a largura salva é menor; `STATUS_MIN` em `modules/table-resize.js`), chave centralizada com 18px de folga e o Orçamento com 16px à esquerda.
- Testes: 207 pass/1 skip (uma rodada teve falha passageira em "lista só vendas pagas do período sem ID de campanha"; as duas rodadas seguintes passaram), integrações 9, check ok. Prévia celular (largura salva 50px → 92px) e desktop (sem coluna Veiculação, ponto antes do nome, colunas fixas mantidas).
- Publicado com `npx wrangler deploy` de HEAD = origin/main limpo: `verdefy` `ec611476-c9d9-4031-ab42-d92321aa70da`. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401. Tela logada não aberta pelo agente; portal de clientes não alterado.

## 2026-12-20 — Celular: Melhor funil não encolhe o funil (verdefy e4993a31, commit 333baa1)
- Sintoma: no celular, ao tocar em "🏆 Melhor funil" o desenho do funil ficava menor (o card tem altura fixa e a linha "Melhor funil do período: …" tomava o espaço do `#funnel`, que é `flex:1`).
- Correção (`dashboard-editor.js`, `keepFunnelSize`): no celular, fora da edição, o card do funil cresce exatamente o tanto que o topo do card cresceu (linha do nome e seletor em duas linhas) em relação ao estado normal; os cards abaixo descem. Recalcula quando a linha aparece/some (MutationObserver no topo do funil e na linha). Tamanho salvo do layout não muda; desktop sem alteração.
- Prévia 375×812: funil 163px antes, 164px com Melhor funil, 163px ao voltar; card 300→356→300px, sem sobreposição.
- Testes: 210 pass na pasta (inclui testes não commitados de outra tarefa), 207 pass na cópia limpa do commit, integrações 9, check ok. Publicado com `npx wrangler deploy` de worktree limpa no commit 333baa1 (a pasta tinha mudanças não commitadas de outra tarefa em `index.html`, `kit-ui.js`, `services/sales/tracker.js` e `tests/site-events.test.js`, que não foram publicadas nem alteradas): `verdefy` `e4993a31-4ec2-4f38-b09f-e8445851ebaa`. Sem sessão: / 303, /login 200, /api/session e /api/dashboard 401.

## 2026-12-20 — Início de checkout também no Pixel da Meta; guia pede Pixel junto (verdefy 44de2dc8, commit 2958833)
- Sintoma: com o Pixel da Meta (`fbq`) na página, o `InitiateCheckout` sumia — o rastreador deixava para o navegador (`browserPixel=true`) e não disparava no `fbq`, e a página em geral não disparava. As lojas tinham remendos por página.
- Correção (`services/sales/tracker.js`): com `fbq`, o início de checkout segue a regra dos demais eventos — `fbq('track','InitiateCheckout',data,{eventID})` e o servidor envia junto com o mesmo ID (a Meta deduplica). PageView continua só pelo navegador. Página que já dispara o seu `fbq` InitiateCheckout marca `data-initiate-checkout="page"` na linha do script (comportamento antigo). `Verdefy.track('InitiateCheckout')` passa a contar como o início da página (`checkoutData()` não repete).
- Guia (`dist/kit-ui.js`, `?v=16`): Comece aqui e "Integrar com IA" pedem o Pixel da Meta em todos os modos, com `fbq('set','autoConfig',false,ID)` antes do `init`, e proíbem disparar no `fbq` ViewContent/AddToCart/InitiateCheckout/Lead/Contact/Search; explicam `data-initiate-checkout="page"`. Docs 27 e 28 atualizadas.
- Testes: 210 pass/1 skip (3 novos em `site-events.test.js`), integrações 9, check ok. Prévia local do guia conferida.
- Publicado pelo Workers Builds no push: `verdefy` `44de2dc8-d9d7-423c-b946-e0ab8b4250ba`. Sem sessão: `/kit-ui.js` 303 → /login, `/api/dashboard` 401. `/verdefy.js` servido já com `data-initiate-checkout`.
- Lojas (Ecossistema `0f44984`): remendos removidos; GOKOCO marca `page` nas páginas com InitiateCheckout próprio (pagamento*, forja, /tl, /video). Ao vivo: GOKOCO `/escova/checkout`, Bella Mix (navegação normal até /checkout), Lojão C (`#/checkout`), AnatoVet e Moldes `/checkout` mandam InitiateCheckout ao Pixel com eventID; GOKOCO confirmou o mesmo ID no `/v1/events`. `/pagamento-oferta2` (marcada): Verdefy sem fbq e `browserPixel=true`. O disparo próprio da página na etapa de entrega não foi exercitado (exige preencher formulário real).
- Limitação: o portal de clientes (`customer-source/`) não foi alterado.

## 2026-12-21 — Sinal para a Meta: eventos completos e identificação hasheada (pacote, aguardando extração/teste/push)
- Pedido do proprietário: melhorar o painel para a Meta aprender e entregar para as pessoas certas, todas as fases.
- Servidor: Purchase/AddPaymentInfo com `contents/content_ids/num_items/content_name/order_id` dos itens do pedido; conector central (`services/meta/capi-entry.js`) aceita o funil inteiro (antes ViewContent/AddToCart/Lead/etc. sem token próprio morriam na fila como incerto); `partner_agent: verdefy` nos dois caminhos de envio; identidade hasheada do navegador entra no `user_data`; horário do clique (`at`) respeitado com limites.
- Rastreador: `Verdefy.identify()` + identificação automática por campo de e-mail/telefone (só hash SHA-256 guardado/enviado, `data-identify="off"` desliga, recusa apaga); correspondência avançada com `data-meta-pixel`; botões `data-verdefy-event`/`data-verdefy-content-*` e vitrine `data-verdefy-view`; `_fbc` atualizado a cada clique novo; checkout em `/cep` e segmentos com `checkout`; loja `#/produto`/`#/checkout` com `data-hash-routes="on"`; `checkoutData()` com `hashed/landing_page/referrer/session_id` e dados opcionais do checkout; `data-pageview="verdefy"` (visita navegador+servidor deduplicada) e `data-receiver="same-origin"` (first-party via proxy da loja).
- Guia do kit atualizado (atributos novos, `kit-ui.js?v=17`); snippet da aba Pixel passa a usar `verdefy.js` (antes `tracker.js`). Docs: novo `docs/35-SINAL-META.md`, nota no doc 28.
- Testes novos em `tests/signal-quality.test.js` (6). Estado: pacote entregue para extração; ainda não extraído, testado na pasta oficial, commitado, publicado nem conferido ao vivo. Lojas não foram alteradas; scripts novos entram quando o proprietário recolocar/atualizar nas lojas.
