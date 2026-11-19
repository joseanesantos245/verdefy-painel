# Editor de colunas e catálogo Meta

Entrega em 15/11/2026. Pages c5d4abae; Worker Meta b24aa0f2-1683-42d2-8fca-2fb1859a1e73. Somente esses dois serviços foram publicados.

## Referência conferida

Foi aberto o menu de configurações da tabela Meta da Utmify e o diálogo Personalizar colunas. Catálogo conferido por leitura da interface e fechado por Cancelar, sem salvar preferências nem alterar anúncios. A referência oferece busca, checkboxes, lista ordenada, Salvar/Cancelar e métricas de conta, orçamento, vendas, anúncios, conversão e vídeo. Status no filtro de referência: Qualquer/Ativo/Pausado/Com Restrições. O Verdefy preserva esses e inclui estados adicionais retornados pela Meta.

## Entrega

- Botão Editar colunas nas quatro abas Contas/Campanhas/Conjuntos/Anúncios e na tabela Meta Ads. Catálogo de75 opções, busca sem acentos, seleção de todas, obrigatoriedade do nome/status quando aplicável, ordem por arraste ou botões/teclado, Cancelar, Salvar e Restaurar padrão.
- Preferências de seleção/ordem em localStorage: verdefy:table-columns:v1, separadas por tabela. Sem nomes de clientes, métricas, tokens, senha ou valores de orçamento guardados. Não sincroniza entre dispositivos.
- Larguras vinculadas ao ID da coluna, não à posição. A ordenação permanece vinculada ao ID ao reorganizar; coluna removida não passa a ordenar outra. Privacidade na tabela Meta Ads acompanha a coluna de nome, mesmo fora da primeira posição. Botões de status/orçamento, seleção em lote e hierarquia por IDs preservados.
- Temas claro/escuro; editor móvel390x844 com Salvar/Cancelar acessíveis. Campos ausentes usam travessão, nunca zero por falha da fonte. Denominador zero produz indisponível, e alcances de campanhas não são somados como pessoas distintas.

## Fontes e limites

Vendas/CPA/receita/lucro/ROI usam recebimentos confirmados e atribuição por IDs exatos. Compras Meta/CPA Meta/ROAS Meta permanecem opções separadas. ROI financeiro anterior do Verdefy foi preservado: lucro/(anúncios+imposto Meta). Não foi trocado silenciosamente pela fórmula de retorno líquido da referência. Fórmulas/fontes aparecem nos textos do editor e tooltips.

Novas consultas GET Meta: vídeos iniciados, vídeos75%, frequência, criação, amount_spent histórico, bid_amount e limites de gasto do conjunto, inclusive metadados herdados do conjunto no anúncio. A ação video_view fornece o contador3s. Campos opcionais recusados por código100/200 voltam aos campos básicos; falhas de rate-limit/autorização da consulta básica não são escondidas. Não foram ampliados escopos, solicitados dados de cartão nem alterados lances/limites. Graph API da instalação foi preservada.

Contas só consulta desempenho quando uma coluna adicional requer esse dado; concorrência máxima3 e reuso local em memória60s. Insights de conta são consultados no nível account, sem somar alcance de campanhas. Vendas da conta são relacionadas aos IDs de campanhas da conta retornados pela Meta; campanhas históricas não retornadas podem deixar pedidos sem atribuição. Dados desconhecidos não são atribuídos por nomes parecidos.

Custos de Produto são calculados separadamente com as regras kind=cost já existentes; adicionalCosts e lucro não recebem novo desconto. Vendas Individuais é definida no editor como unidades dos itens pagos e fica indisponível se a quantidade não veio no pedido. Vendas Totais usa pedidos visíveis no recorte, incluindo expirados. Vendas Recusadas fica indisponível quando a fonte não forneceu esses eventos. ARPU exige identidade estável de cliente, ausente nos recebimentos atuais. Ciclo e cartão não são disponibilizados pela conexão atual; aparecem como indisponíveis. Taxas, gateways, CAPI, fluxos de pagamento e lógica de envio de notificações foram preservados.

## Verificação

111 testes centrais +9 integração e check58scripts passaram; dry-run do Worker compilou. Novos testes: preferências isoladas/normalizadas, armazenamento bloqueado, fórmulas/câmbio/aliases exatos, zeros/ausências, custos e unidades, estados herdados/restrições, fallback opcional e Insights no nível de conta.

Prévia:75 opções (76 células com seleção), busca Hook, adicionar/ocultar, reorganizar, recarregar e persistir largura135px por ID; restaurar padrão; Cancelar não aplica. Meta Ads manteve o olho na coluna de nome após mover. Seleção em lote2 itens, navegação campanha→conjunto→anúncio e controles dos filhos preservados. Preferência de Contas com Gastos fez consulta sob demanda. Claro/escuro e móvel foram conferidos, com viewport restaurado e prévia encerrada.

Produção autenticada: editor abriu na Conta Escova1, opções de vídeo salvas e restauradas após reload, depois padrão de22 colunas + seleção foi restabelecido. Tabela preservou126 campanhas e252 controles status/orçamento. Consulta privada de conta retornou level=accounts, insightsAvailable=true, salesAvailable=true, displayCurrency=BRL e126 IDs de campanhas. amount_spent e criação vieram da Meta; nenhum Purchase, cobrança, e-mail ou anúncio foi criado/alterado. Evidência fora do repositório: verdefy-editor-colunas-publicado.png.

Raiz sem Git; site-source permaneceu limpo. Não foram publicados snapshots de integrations. Recuperação: Pages anterior c65b892e; não houve migração de banco. Preferências podem ser restauradas pelo próprio editor sem apagar outras configurações do navegador. O Worker anterior continua compatível com a interface antiga; manter APIs antigas ao reverter.


## Ajuste compacto — 15/11/2026

Pages 67b21367 publicado após comparar novamente o diálogo aberto da Utmify. Somente dist/column-editor.js e dist/column-editor.css alterados: lista plana, uma linha de30px por opção, sem subtítulos/grupos/introdução repetidos; explicação preservada no title e na busca. Cabeçalho16px, controles compactos, listas independentes e rodapé acessível no celular. Catálogo75, preferências, fórmulas e ações preservados.

111 testes centrais +9 integração +check58 passaram. Prévia claro/escuro, busca Hook, seleção/salvar/reabrir e móvel390x844 sem overflow (rodapé819<844) conferidos. Produção autenticada confirmou75 opções, linha30px e nenhum subtítulo; APIs privadas401 sem sessão, login200. Evidência verdefy-colunas-compactas.png fora do repositório. Sem escrita em anúncios/pagamentos e sem publicação do Worker Meta/loja. Rollback visual: Pages c5d4abae.
