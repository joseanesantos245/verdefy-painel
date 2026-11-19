# Campanhas e hierarquia Meta

Entrega em 2026-11-03.

- Menu Campanhas inserido abaixo de Resumo. Pedidos e áreas anteriores preservados.
- Abas Contas, Campanhas, Conjuntos e Anúncios. Escolher conta abre campanhas; clicar no nome da campanha filtra conjuntos; clicar no conjunto filtra anúncios. Filtros por conta, nome, status e intervalo inclusivo.
- GET /api/meta/accounts lista ativos autorizados e habilitados nas preferências. GET /api/meta/explorer encaminha consulta autenticada ao conector, validando seleção de conta e período.
- Conector usa Marketing API em modo GET, pagina listas e Insights, confere account_id e IDs de pais. Não altera status, orçamento ou criativos.
- Falha de Insights mantém objetos e deixa métricas indisponíveis; não produz gastos fictícios. Objetos sem linha em uma consulta bem-sucedida de Insights têm zero no período, conforme retorno da API.
- Gastos, orçamento e CPA Meta são exibidos na moeda original. Faturamento e lucro de vendas recebidas são BRL. Para USD, lucro/margem BRL permanecem indisponíveis sem conversão cambial. ROAS Meta usa apenas valor de compras informado pela Meta na mesma moeda dos gastos.
- Vendas recebidas usam IDs exatos das UTMs: campanha utm_id (prioritário) ou sufixo legado nome|ID; conjunto utm_term; anúncio utm_content. Ausência de IDs não é compensada por nomes parecidos. Atribuição por conjunto/anúncio requer essas UTMs salvas no pedido. Não significa histórico completo da loja.
- API privada sem sessão retorna401. Sessão própria é validada no painel e no conector.

Verificação: 24 testes centrais,9 de integração e check passaram; prévia isolada navegou pelos níveis. Produção autenticada listou14 contas. Conta Escova1 USD carregou campanhas e gastos reais. Campanha10/10 CBO Bid Cap carregou4 conjuntos; conjunto Aberto03hrs img1 img2 v4 carregou3 anúncios. Anúncio Img1 mostrou1 venda recebida (BRL) atribuída por ID, e gastos nativos USD. Nenhum anúncio, gasto ou evento foi alterado/criado durante verificação.

Conector:9b628aa0-1077-4fce-a86d-2ad79b7ba1d8. Painel:https://41198974.verdefy-painel.pages.dev.

## Atualização em 2026-11-04

- Resumo consulta também contas USD e outros fusos, sem erro de incompatibilidade. Gastos agrupados por moeda original; não soma USD com BRL. Lucro/ROI/margem consolidados ficam indisponíveis se houver moeda estrangeira, até implementar conversão explícita. Cada consulta Meta segue o fuso da conta; vendas seguem o intervalo America/Fortaleza.
- Campanhas tem Hoje, Ontem, últimos sete dias, este mês, mês passado, personalizado e máximo de 36 meses. O limite depende também da retenção e autorização da Meta.
- Colunas distinguem Compras Meta e vendas confirmadas recebidas. Insights usam a configuração de atribuição unificada da conta/conjunto. Não é garantida equivalência de conversões com pedidos recebidos: fontes e critérios de atribuição diferem.
- Lucro e margem positivos em verde, negativos em vermelho; ROAS Meta verde acima de 1, vermelho abaixo de 1, neutro em 1/indisponível.
- Interruptor de campanha e editor de orçamento usam o editor restrito existente. Valores e revisão na moeda da conta. Status só ACTIVE/PAUSED; orçamento preserva modalidade e nível existentes. Servidor valida origem, sessão, permissão real, vínculo entre IDs e valor anterior, registra auditoria e relê a Meta depois da escrita. Timeout não causa repetição automática.
- Entrada do Worker agora aceita somente o POST restrito campaign-update além dos GETs autenticados. Origem corrigida para a instalação independente.
- Verificação real: Conta Escova 1 em 03/11 retornou no Resumo US$10,95 de gastos e uma venda recebida de R$37,93, sem bloqueio de moeda. Editor real informou falta de ads_management. Portanto controles publicados, mas gravação ainda depende de renovar o consentimento Meta com essa permissão. Nenhuma alteração real de status/orçamento foi executada.
- 31 testes centrais, nove de integração e check passaram. Escritas só em provedor simulado; POST anônimo em produção retornou 401.
- Conector desta etapa: 7645b646-6bf7-4e32-a4b7-8ee708fb9529.

Publicação final: https://8efbab66.verdefy-painel.pages.dev.

Permissão renovada em 2026-11-04: ads_management concedida e confirmada no servidor (canManage:true). Editor real USD abriu sem bloqueio de autorização. Escrita continua testada exclusivamente em mocks; nenhuma campanha foi alterada pelo agente.

## Seleção e alterações em lote — 2026-11-04

- Checkboxes por campanha e seleção de todas as linhas visíveis. Busca/status removem da seleção os itens ocultos; recarregar/trocar conta, período ou nível limpa a seleção. Até 50 campanhas por operação, dentro da mesma conta/moeda.
- Ações ativar, pausar e orçamento CBO. O orçamento informado é por campanha, preservando diário/vitalício. ABO, estado não editável, falta de permissão e valores idênticos aparecem como itens sem alteração na revisão.
- Antes de confirmar, relê campanha e permissão real. A revisão lista cada valor anterior/proposto. Execução sequencial usa o endpoint restrito existente, expected e operationId únicos. Não é uma transação atômica: primeira falha interrompe as restantes, informa sucessos confirmados e itens não enviados, sem repetição automática.
- Textos Ativo/Pausado retirados ao lado da chave de campanha; aria-checked e descrição acessível preservados.
- 33 testes centrais, nove de integração e check passaram. Prévia isolada confirmou que CBO entra e ABO fica fora da mudança de orçamento. Escrita exclusivamente simulada.
- Publicação: https://66546a2a.verdefy-painel.pages.dev.

## Conjuntos, anúncios e identidade esmeralda — 2026-11-04

Chaves de status disponíveis em conjuntos e anúncios, usando status configurado para a posição da chave; estado herdado do pai é explicado no editor e no tooltip. Consulta e escrita restritas validam nível, conta, campanha e conjunto pai do anúncio. Apenas ACTIVE/PAUSED, sem alterar pais ou orçamento, com expected/auditoria/confirmação por releitura. Testes de filhos foram simulados; editor real de conjunto conferido sem mutação.

Identidade visual mudou para verde esmeralda, com fundo escuro, logo V, botões, avatar, abas, login e funil coordenados; prejuízo permanece vermelho. 35 testes centrais,9 integração/check passaram. Conector69fe60e1-635c-46ee-82f5-5eeebe61b39c. Publicação final https://02264ed4.verdefy-painel.pages.dev.

Publicação visual final2ecfe2a5, com versão de assets esmeralda para atualização de cache.


## Atualização de 08/11/2026 — ações diretas e seleções preservadas

O comportamento atual substitui a confirmação adicional e a limpeza de seleção descritas nas entregas antigas: status aplica no clique, orçamento aplica em “Salvar orçamento”; checkboxes de campanhas e conjuntos limitam os níveis seguintes e persistem entre abas/busca/período. Troca de conta limpa seleções. Ver [guia 24](24-ACOES-E-SELECAO-META.md) para limites, validações, evidência e rollback.
