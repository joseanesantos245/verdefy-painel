> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Manual do operador

## Entrar e selecionar

Abra o domínio do painel e autentique pela Cloudflare com o administrador autorizado. Não há senha de comprador nem sessão pública de administração. “Sair” encerra Access.

1. Escolha BM e conta de anúncios.
2. Abra Campanhas. Todas mantém todas as campanhas elegíveis; desmarque Todas e marque as desejadas. Nenhuma marcada significa nenhum dado selecionado.
3. Produtos funciona da mesma forma; pode ser deixado em Todos. Identifica principais, adicionais e taxas com nomes de loja.
4. Escolha período rápido ou datas De/Até e Aplicar.
5. Aguarde “Dados reais consultados em...”. Não interpretar carregamento/erro como resultado financeiro.

O painel atualiza automaticamente a cada cinco minutos quando visível, sem popup aberto. “Atualizar dados” consulta novamente; novos produtos aparecem após a renovação do catálogo. Recarregar a página reinicia filtros e olhos.

## Ler os cards

Linha superior: anúncios, número de vendas, líquido pago, quantidade/valor de adicionais, bruto e lucro. Linhas inferiores: pedidos/status, aprovação, ROI, margem, imposto, pendentes, taxas, reembolsos e reentregas. Adicionais pagos podem gerar cards próprios. O layout inferior adapta a quantidade de colunas sem alterar a ordem superior.

Verde representa resultado positivo; vermelho, custo/resultado negativo. Leia o título e a observação: verde não transforma um zero em lucro efetivo. Para fórmulas, consulte o guia 03.

## Campanhas

Tabela acima de Vendas, também acessível no menu. Colunas: Campanha, Veiculação, Orçamento, Gasto, Cliques, Visitas, Checkout, Pix gerado, Pix pago, Lucro e ROI. O status da Meta pode estar em inglês. ACTIVE verde e PAUSED vermelho.

Clique no status para abrir revisão de ativar/pausar. Clique Editar no orçamento para consultar a modalidade existente. Se o orçamento é por conjunto, escolha o conjunto; não converter automaticamente para orçamento de campanha.

Informe novo valor, clique Revisar alteração e confira valor anterior/novo. Só “Confirmar e salvar na Meta” grava. Uma ativação pode retomar gastos reais. Se houver erro incerto, reabra e confira o estado na Meta antes de repetir; não há retry automático de mutação incerta.

Falta de ads_management mostra aviso de autorização, não um sucesso simulado. Renovação fica em Configurações. Pode haver restrição de gestão de uma conta mesmo que sua leitura funcione.

## Vendas e entrega

Abas de status e busca filtram linhas. Ver pedido abre dados e histórico. Para PAID, a coluna Entrega oferece Atualizar entrega: popup com progresso, eventos, formulário, e-mails e link para painel individual.

Etapas: confirmado, preparação, coletado, em transporte, entregue. Atualizar somente com fatos confirmados: data, cidade/local, nota, transportadora/código quando disponíveis. Confirmar a movimentação e salvar. Tempo sozinho não muda entrega.

Salvar usa o backend da loja e sua outbox; e-mail manual usa a mesma operação, com chave por estado/revisão para evitar duplicação. “Aceito pelo serviço” não prova caixa de entrada; acompanhar entrega/spam no Resend.

Tentativas e reentregas avançadas continuam no painel individual. Reentrega só é liberada conforme regras da loja (três tentativas reais, motivo elegível, autorização e pagamento canônico). Não criar tentativas falsas para liberar taxa.

Pedidos pendentes não têm Atualizar entrega. Não existe botão de confirmar pagamento manual nem recuperação por WhatsApp na versão atual.

## Privacidade visual e exportação

Olhos separados em BM, conta e resumo; no cabeçalho de cada coluna, o olho afeta todas as linhas. Enquanto embaçado, controles da célula ficam sem interação; revele para operar. Isso não apaga dados, não protege CSV e não substitui Access.

Exportar CSV respeita o recorte e busca/status da tabela de vendas; não exporta automaticamente a tabela de campanhas. O arquivo contém dados de clientes, guarde-o adequadamente. Células com prefixos de fórmula são neutralizadas na geração.

### Tabela compacta de campanhas

Alcance, CTR de cliques no link e CPM aparecem antes de Cliques no link. CTR utiliza cliques no link ÷ impressões; CPM utiliza gasto por mil impressões. Ausência de denominador aparece como travessão. Apenas Campanha possui olho na tabela de campanhas, ocultando nome, ID e conta de todas as linhas. Divisórias delimitam linhas e colunas. No desktop a tabela usa largura disponível; em telas estreitas mantém rolagem para leitura.

### Atualizar visualização e celular

Após selecionar campanhas/produtos, Atualizar visualização fecha as listas e consulta novamente todo o recorte atual. As seleções também continuam atualizando automaticamente. No celular o botão ocupa a largura disponível; os cards ficam em duas colunas, filtros em sequência e tabelas permitem deslizar horizontalmente dentro da própria área. Datas continuam ocultas em Configurações.
