# Editor do resumo e valores em reais

Publicado em 06/11/2026 no Pages verdefy-painel, deployment 3e3101cc. Nenhuma alteracao de loja, segredo, token, destino CAPI ou anuncio.

## Cambio

USD convertido para BRL no servidor, antes de somar gastos/calcular imposto Meta (12%), lucro, ROI, ROAS, margem e CPA. BRL nao sofre conversao. Valores nativos e moeda da conta permanecem identificados; IDs e orcamentos salvos na Meta nao sao alterados. Tabela de campanhas, conjuntos e anuncios mostra gastos/CPA/orcamentos convertidos. O editor de escrita mantem a moeda original e revisao explicita para evitar mudancas de gasto por engano.

Fonte publica: [Banco Central, PTAX dolar](https://dadosabertos.bcb.gov.br/dataset/dolar-americano-usd-todos-os-boletins-diarios). Consulta CotacaoDolarPeriodo, venda, ultimo boletim disponivel ate hoje no fuso Fortaleza; janela10dias, timeout10s, cache30min por instancia. URL OData usa espacos percent-encoded, nao sinal de mais. Antes da publicacao diaria/fins de semana, mostra a data da ultima cotacao disponivel. Cotacao atual aplicada a todo o periodo selecionado; nao representa cambio historico diario, spread do cartao ou valor liquidado da fatura. Falha de cotacao/moeda nao suportada deixa valores financeiros indisponiveis, sem inventar cambio.

Cotacao real consultada: 5,4621, boletim de 05/11/2026 13:06. A mesma cotacao foi confirmada em producao pelo Worker.

## Pix/pendentes

Removido guard legado baseado em projects.length que anulava pending/pix no resumo, embora storedSales ja consultasse o recebedor D1. Fontes e datas preservadas: geracao para Pix; pagamento para vendas aprovadas. Nenhuma atribuicao por semelhanca ou reconstrucao historica. Reentregas removidas dos cards e do catalogo do editor; nenhum pedido apagado.

## Editor

Lapis ao lado de Dashboard - Principal. Catalogo consultado na interface real da Utmify: Geral, Graficos Avancados, Impostos, WhatsApp, Recorrencia. Nao muda a referencia nem insere todos os indicadores por padrao. Selecionar inclui card; arraste ou setas reordenam; ↔ alterna largura 1/2/3/4; alca no canto inferior direito redimensiona largura e altura por arraste ou setas do teclado; x remove; Salvar persiste; Cancelar descarta; Redefinir restaura composicao inicial.

Preferencia em localStorage verdefy.dashboard.v1.desktop/mobile, separada por largura e navegador, sem sincronizacao entre aparelhos. IDs/tamanhos validados e deduplicados. Grafico de unidades por produto, vendas por fonte, hora e dia da semana usam pedidos pagos do mesmo recorte; nao rateiam faturamento entre itens. Leads/conversas usam aliases exclusivos de actions Meta, sem somar aliases sobrepostos. ARPU nao e substituido por ticket medio.

Catalogo inclui opcoes que ainda dependem de dados adicionais, explicitamente sinalizadas e com travessao: chargebacks, devolucoes, src, posicionamento, pais, meio de pagamento, valores por item, identidade para ARPU, custos/despesas, imposto de faturamento e contratos/ciclos de recorrencia. Nao ha integracao dessas fontes so por exibir o card. Funil Meta nao deve ser confundido com uma coorte unica do checkout.

## Verificacao

55 testes centrais,9 integracao,check; testes novos incluem rota autenticada dashboard/explorer com D1 SQLite e Meta/BCB simulados, mistura USD/BRL, moeda sem cotacao, cache/datas, pendentes, esquema do layout e graficos. Previa desktop/390x844: inclusao, persistencia apos reload, cancelar ordem/largura e arraste real. Publicacao compilou Worker com sucesso. Comando pages functions build dist nao se aplica ao modo advanced _worker.js; nenhum deploy foi feito por esse comando.

Producao sem sessao: login200, dashboard401, explorer401. Sessao existente confirmou cotacao, catalogo, gasto BRL e orcamento convertido de conta USD. Em Ontem(05/11):4 Pix iniciados,3pendentes somando R$214,00 e1aprovado; D1 agregado confirma3pendentes/21400centavos. Lucro e ROI calculados/disponiveis com gasto real convertido. Estes totais sao verificacao pontual, nao comparacao homologada com todos os pedidos da Utmify. CAPI continua pausado(enabled0). Nenhum pagamento ou campanha alterado.

## Redimensionamento e lucro horario — 06/11/2026

Versoes publicadas: Pages f25a7e95 (https://f25a7e95.verdefy-painel.pages.dev), conector Meta 4a0f14f7-fd7c-4b33-8d77-464fad4e1d4f. Primeira publicacao desta rodada 090491f4 foi substituida pela correcao CSP. Recebedor, loja, segredos, permissoes e anuncios nao foram alterados. Pasta matriz continua sem .git; site-source permaneceu limpo, branch main, remoto existente.

Alca diagonal aparece somente durante a edicao, inclusive no funil. Arraste ajusta 1–4 colunas (ate 2 em telas menores) e 1–8 linhas; graficos/funil exigem pelo menos 2 linhas. Teclado: esquerda/direita ajustam largura; cima/baixo, altura. Escape durante arraste descarta aquele gesto; Cancelar descarta a edicao; Salvar persiste. Armazenamento v1 desktop/mobile preservado: campo rows e opcional, configurações antigas continuam validas. Grid com linhas de 130px e gap do tema, sem sobreposicao. Ordem/largura/altura aplicadas com propriedades CSSOM, pois a CSP style-src self bloqueia atributos style gerados por innerHTML. Nenhuma permissao unsafe-inline foi adicionada. A previa agora reproduz a mesma CSP da producao.

Lucro / Horario passou de fonte indisponivel para grafico real, opcional. Dashboard consulta o conector apenas quando esse card esta selecionado (hourly=true). O conector valida a sessao antes de acessar a credencial e usa GET Insights, nivel campaign, time_increment=1, breakdown hourly_stats_aggregated_by_advertiser_time_zone; pagina por cursor, sem token na URL. [Campo documentado no SDK oficial Meta](https://github.com/facebook/facebook-python-business-sdk/blob/main/facebook_business/adobjects/adsinsights.py).

Periodos de ate 31 dias. A consulta amplia as datas locais de cada conta conforme as bordas UTC do periodo Fortaleza; os buckets sao convertidos para America/Fortaleza e filtrados por essas bordas. Se houver horario ambiguo na mudanca de horario de verao ou fuso ausente, mostra indisponibilidade em vez de adivinhar. Varios dias agregam o mesmo horario do dia em 24 barras; nao representa uma coorte. Diferencas para totais diarios Meta podem ocorrer em contas com fuso diferente, pois o resumo Meta preserva o dia local de cada conta. Nenhum gasto diario e distribuido por estimativa entre horas.

Gasto USD usa a mesma PTAX atual do painel; BRL nao converte. Arredondamento cumulativo em centavos conserva o total horario convertido e o imposto Meta 12%. Liquido: liquido real ou estimado do gateway menos gasto e imposto Meta; Bruto: receita bruta menos gasto e imposto Meta (antes da taxa do gateway). Pagamentos pela data paid_at, apenas PAID no periodo, sem transformar Pix pendente em receita. Taxa ausente deixa o lucro liquido indisponivel, com bruto consultavel. Falha da consulta horaria nao apaga os demais indicadores e nunca produz zeros de fallback. Meta pode apresentar atraso no detalhamento do dia.

Verificacao: 62 testes centrais + 9 integracao + check. Cobertura nova: conversao/fusos, exclusao de horas fora do periodo, data de pagamento, taxa desconhecida, conservacao de centavos, paginação, falha Meta, sessao, limites e migracao do layout. Previa isolada com dados simulados: arraste real, teclado, salvar/recarregar, cancelar, desktop e 390x844. Producao: arraste do grafico mudou 4 colunas/3 linhas para 3/2; Cancelar restaurou 4/3. O card que o usuario ja havia incluido foi ampliado e salvo em 4 colunas para leitura dos 24 horarios; demais cards preservados.

Dados reais pontuais: Hoje, gasto R$27,89, imposto R$3,35 e lucro -R$31,24, sem aprovado; 24 barras com gastos reais ate 12h. Ontem, 1 aprovado e barra positiva as 07h (lucro dessa hora R$18,23); soma das barras de gasto R$93,47 e lucro -R$71,29, exatamente os cards do resumo. Esses valores sao evidencias pontuais, nao totais fixos. Login sem sessao 200; dashboard com hourly=true e explorer sem sessao 401. Destino CAPI confirmado por SELECT agregado: enabled=0, um destino. Nenhuma cobranca, venda, notificacao ou evento Meta criado nesta tarefa.

Evidencias fora do repositorio, em .codex/visualizations/2026/11/03/01a19f06-e54b-7e80-aa04-bfcea4e8ecf9: verdefy-editor-alca-publicado.png e verdefy-lucro-horario-real.png.


## Editor livre — substitui o encaixe por colunas (06/11/2026)

Pedido do proprietario: somente X nos controles superiores, card opaco acompanhando o ponteiro, vizinhos abrindo espaco e largura/altura continuas, independentes de quatro colunas. Publicacao final abcba212 (https://abcba212.verdefy-painel.pages.dev). Versoes intermediarias desta rodada:9b4573a9 e9a605800, substituidas.

Novo modules/free-layout.js empacota retangulos sem sobreposicao, com largura/altura em pixels e espaco entre cards. Medidas nao sao alteradas por troca de ordem. Colunas/rows anteriores sao lidas apenas na migracao; tamanho novo nao e arredondado para colunas ou linhas. Precisao de quatro casas decimais evita erro acumulado nas larguras fracionarias do layout antigo. Largura limitada ao container; minimo de leitura por tipo e altura maxima1600px. Container estreito adapta visualmente a largura sem sobrescrever a preferencia maior salva. Configuracao continua localStorage v1 por navegador, com modos desktop/mobile separados, incluindo width e height opcionais; nenhuma composicao do usuario foi redefinida.

Editor por Pointer Events: arraste do proprio card (sem ghost nativo semitransparente), destaque/sombra e espaco de encaixe. Cards ao redor mudam de posicao por transform; animacao respeita prefers-reduced-motion. Rolagem automatica nas bordas durante gesto. Alca diagonal ajusta dimensoes continuamente a cada deslocamento; Shift+setas ajusta1px, setas10px. Alt+setas no card move a ordem pelo teclado. Escape/perda de captura/pointercancel cancelam gesto; Salvar persiste; Cancelar descarta tudo da edicao. Mudanca de foco nao cancela automaticamente: esse comportamento interrompia o gesto no navegador e foi removido apos reproducao isolada.

Mantidas CSP e aplicacao por CSSOM. Propriedade transform explicita tem prioridade sobre o reset de transformacao dos temas. Nao foram alterados calculos, API de dados, tracking, login, loja, conectores, permissoes, segredos ou destino Meta. X remove somente o card do dashboard.

Verificacao:66 testes centrais,9 integracao e check(45scripts). Casos novos: ajuste1px, medidas independentes apos reordenacao, colisao/encaixe em diferentes larguras, migracao/validacao de width/height, borda de quarto fracionario. Corrigida data da fixture de cambio do teste dashboard-routes para o dia Fortaleza, evitando falha na virada UTC; regra de producao intacta. Previa com CSP real: mouse, toque via Input.dispatchTouchEvent em390x844, largura da pagina sem overflow, X/Cancelar, Salvar/recarregar.

Producao autenticada: funil796,5x426 ->766,5x406 ->765,5x405 durante dois movimentos consecutivos, comprovando ajuste de mais1px sem soltar. Card de gasto manteve largura389,25 e opacity1 durante arraste, com placeholder visivel e card de receita abrindo espaco. Cancelar restaurou ordem/dimensoes originais, sem salvar as alteracoes de teste. Login200 e API privada401 sem sessao. Site-source manteve Git limpo; matriz sem.git. Previa encerrada.

Evidencias fora do repositorio, na pasta visualizations citada acima: verdefy-editor-livre-funil.png e verdefy-editor-livre-arraste.png.


## Carregamento estavel desde a primeira tela — 07/11/2026

Publicado Pages015d0d40 (https://015d0d40.verdefy-painel.pages.dev). Corrigido flash do template antigo: dashboard-layout montava placeholders comuns enquanto o editor de retangulos so inicializava depois das APIs; o funil ficava absoluto sem medidas/posicao prontas, sobrepondo cards esticados.

HTML inicial agora contem a composicao oficial:8cards principais, funil de5etapas e cards auxiliares, com CSS de fallback em grid antes de layout-ready. Tema claro padrao ja declarado no HTML; theme-init continua aplicando a preferencia local antes dos estilos. Nao ha zeros ficticios: valores desconhecidos usam travessao. O editor prepara as medidas e composicao salva imediatamente apos a estrutura da pagina ser montada, sem aguardar catalogo/Meta/loja. Preferencias e esquema do armazenamento nao foram redefinidos. A inicializacao de app/tema declara dependencia do modulo de estrutura para evitar corrida entre scripts. Lapis fica indisponivel durante carregamento/falha; dados reais liberam o editor normalmente.

Estados de erro reutilizam os mesmos cards dimensionados, em vez de limpar metricas e deixar funil solto. Mensagens transitorias de conexao/atualizacao nao deslocam o dashboard; erros continuam visiveis. Erro/carga nao sao apresentados como venda/gasto zero. aria-busy indica quando os dados estao sendo consultados.

Previa local aceita PREVIEW_API_DELAY (limitado a15000ms por consulta) e PREVIEW_FAIL_DASHBOARD=1 para testes isolados; arquivo nao e publicado. Verificacoes: bloqueio temporario dos JS somente na previa para inspecionar HTML/CSS inicial; catalogo7s+dashboard7s, medidas de todos os cards identicas antes/depois dos dados; layout salvo preservado; padrao oficial conferido apos Redefinir somente na previa. Mobile390x844 com0sobreposicoes e sem overflow da pagina; falha503 simulada preservou14cards, sem dados falsos.66testes centrais,9integracao,check45scripts passaram.

Producao autenticada:17cards personalizados mantidos; carregamento com travessoes e, depois da resposta real, mesmas posicoes/dimensoes exatas, aria-busy false e metricas reais. Login200, dashboard/session401 sem sessao. Loja, recebedor, conector Meta, formulas, segredos, permissoes e CAPI nao alterados. Pasta matriz segue sem.git; site-source limpo na consulta. Previa encerrada. Evidencia: verdefy-carregamento-organizado.png, na mesma pasta visualizations citada acima.
