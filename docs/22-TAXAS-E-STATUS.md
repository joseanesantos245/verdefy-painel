# Taxas configuraveis e limpeza de navegacao - 07/11/2026

Publicado Pages e89f8d10 (https://e89f8d10.verdefy-painel.pages.dev). Matriz local sem .git; loja site-source preservada, nenhuma mudanca/deploy nela ou nos Workers Sales/Meta.

Referencia lida autenticada na Utmify: Adicionar Taxa (nome/base faturamento ou comissao/forma pagamento/percentual ou fixo), Adicionar Imposto, imposto Meta por conta e adicionar custo de produto. Formularios fechados e edicao cancelada sem salvar qualquer configuracao na Utmify.

Rastreio removido do menu e da secao do painel; rastreador de marketing/pixel/UTMs e integracao da loja preservados. Tabela Meta Ads mostra Ativo/Pausado em portugues com bolinha verde/vermelha, respeitando effective_status e revisao existente antes de mudar anuncios. Consulta real mostrou116indicadores verdes e95vermelhos; nenhum anuncio alterado.

Tela Taxas dividida em Imposto, Taxas e Custo de Produtos. Modais com Salvar/Cancelar, nome, percentual/fixo, regra de calculo, forma de pagamento e gateway opcional; impostoMeta global ou contas especificas; custo fixo por unidade e IDexato, com data inicial de aplicacao. Produtos sugeridos por IDs recebidos/catalogo, sem inferencia por nome. Editar e remover regras (soft delete); taxasgateway existentes continuam editaveis e preservadas. Nenhuma nova regra financeira criada em producao pelo agente.

Persistencia: tabela nova finance_rules(id,body), criada somente no primeiro salvamento. gateway_fees permanece inalterada e segue como estimativa apenas quando nao existe netAmount canonico. Custos e taxas adicionais sao abatidos do lucro (campo additionalCosts/costs), mantendo faturamento liquido e taxa do gateway separados. Regra sobre liquido exige liquido conhecido ou estimativa disponivel, nunca zero inventado. PercentualMeta especifico substitui global, nao soma; duas regras para a mesma conta/global sao recusadas. Calculo aplicado no resumo, por campanha/explorador e horario. Custos por produto sao unitarios nao recorrentes; fluxo de recorrencia/agrupamentos e versoes historicas de custos da Utmify nao foi replicado. Filtros Meta por moeda podem ser feitos selecionando contas correspondentes; nao ha seletor automatico por moeda. Metodo ausente nos recibos atuais e tratado como Pix, pois o contrato atual importa Pix; nao homologar outros meios sem contrato explicito.

Padroes preservados em producao: imposto12% e7gateways a7,99%+R$1,49. Regras adicionais/custos iniciam vazios. Mudancas nas regras afetam recalculo de periodos, respeitando data inicial do custo; sem reenvio de eventos, sem alterar cobranças ou impostos cobrados do cliente. Campos personalizados sao configuracoes analiticas do painel.

Verificacao:89testes centrais+9integracao+check47scripts. Testes de validacao, regra de conta, imposto personalizado, custos por ID/quantidade/data/gateway/metodo, liquido real sem segundo desconto, persistencia real em SQLite, exclusao logica e igualdade lucro horario/resumo. Previa isolada gravou taxa de exemplo somente em memoria e foi encerrada. Producao autenticada: menu semRastreio, sete taxas preservadas, formulario adicional e cores dos status conferidos; nao salvou dados de teste. APIsfees/dashboard401 sem sessao, login200. Evidencias fora doGit: verdefy-taxas-configuraveis.png e verdefy-status-meta-cores.png.

Rollback visual: deployment anterior1daefbb3, sem apagar tabelas/regras/credenciais. Codigo anterior ignora finance_rules; se usuario ja tiver salvo regras, considerar efeito financeiro ao voltar. Purchase central e validacao da proxima compra legitima permanecem como registrados no guia21.


## Largura ajustavel das colunas - 07/11/2026
- Pages a6a6a04c publicado. Modulo table-resize.js integrado ao table-sort para Contas/Campanhas/Conjuntos/Anuncios e tabelaMetaAds. Divisorias verticais independentes da ordenacao; arraste continuo por PointerEvents, limites48-1200px, duplo clique/Home restaura largura natural, setas10px/Shift1px. Outras colunas mantem largura; tabela ganha rolagem horizontal quando necessario.
- Preferencias locais por tabela em verdefy:table-widths:v1, sem nomes/valores/credenciais. Larguras preservadas em rerender/reload; schemas incompatíveis e dados corrompidos ignorados. CSSOM em folha existente, sem styleinline ou enfraquecerCSP. Nenhuma API de mutacao ou alteracao de anuncio/dados.
-91testescentrais+9integracao+check48scripts passaram. Previa: arrasteConta503,44->583,44 (+80px), demais colunas identicas; reloadpreservou; ordenacao funcionou sem mudar medidas. Producaoautenticada:5divisorias; Shift+direita536,83->537,83 eHome restaurou536,83, demaiscolunas identicas. APIs401/login200; modulo protegido com303 semsessao. Evidencia verdefy-colunas-redimensionaveis.png fora doGit. Previa encerrada.


## Correcao da tabela Meta Ads - 07/11/2026
- Pages f1034716 publicado. Causa: tabela Meta montada ainda oculta recebia medidas zero, normalizadas para48px, e preferencias podiam perpetuar essa composicao comprimida. Meta-report agora usa larguras iniciais legiveis independentes de visibilidade, total1795px, e namespace proprio campaign-report-readable2 para descartar somente a composicao defeituosa dessa tabela. Preferencias das outras tabelas intactas.
- Valores e botoes sem quebra de linha, nomes de campanha continuam podendo quebrar normalmente, olho de privacidade com espaco reservado; tabela rola dentro do container. Arraste e ordenacao preservados.92testescentrais+9integracao+check48scripts passaram. Previa e producao mostraram colunas260/110/125/110/... em vez de48px; produto real container1552/tabela1796 com bordas. Ajuste fino260->261 eHome260 confirmado. Nenhum anuncio, APIfinanceira ou dado alterado. Previa encerrada; evidencia verdefy-meta-colunas-corrigidas.png fora doGit.

## Venda sem taxa conhecida (16/12/2026)
- Pedido do proprietário: quando a venda paga não traz o líquido e o gateway não tem taxa cadastrada, lucro/ROI/margem aparecem, estimados **sem descontar taxa de gateway** (líquido = bruto). O pedido sai com `feeUnknown:true` e o Resumo mostra aviso nomeando o gateway e o botão "Cadastrar taxa". Ao cadastrar a taxa, ela passa a ser descontada.
- Continua indisponível (sem inventar valor) só quando um custo adicional não pode ser calculado (`missingFee`).
