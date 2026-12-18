> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Regras dos filtros e indicadores

## Interseção, não soma duplicada

BM restringe contas; conta restringe campanhas. Campanhas/produtos aceitam múltipla seleção. `all` significa todas as opções elegíveis; string vazia significa nenhuma. Nunca converter seleção vazia para todas.

O filtro de produto usa IDs reais. Selecionar dois itens presentes no mesmo pedido mantém um único pedido. O valor mostrado continua sendo o total desse pedido, com todos os itens. Não é relatório de receita exclusiva por SKU.

Um produto conhecido é associado à loja pela configuração da ponte: principal, adicional ou reentrega. Produtos não associados são listados com aviso de loja não conectada; catálogo não implica integração de vendas.

Sem lojas cadastradas na configuração, a lista de produtos vem dos pedidos recebidos (Pix gerado e vendas, todo o histórico; `dist/modules/product-links.js`). Identidade: ID do produto quando a loja envia; sem ID, o nome exato do item (variações com nomes diferentes ficam separadas, nada é agrupado por nome parecido). Cada produto fica ligado às campanhas dos pedidos em que apareceu, pelo mesmo vínculo exato dos pedidos (`utm_id` ou `nome|ID`; nome de campanha só quando único). Escolher produto restringe pedidos, campanhas, gasto e funil a essas campanhas; campanha que ainda não gerou Pix do produto não entra.

Na tela os produtos vendidos aparecem agrupados por projeto: prefixo do ID do produto antes de `:` (ex.: `moldes-natal:combo` → Moldes Natal), definido pela loja; sem prefixo, a integração que enviou o pedido (nome da credencial; `gokoco` → Gokoco). Marcar o projeto marca todos os produtos dele; o botão de filtro ao lado abre os produtos do projeto para marcar um a um.

IDs antigos sem `:` entram no projeto quando começam exatamente por um prefixo já usado pela loja seguido de `-` ou `_` (ex.: `moldes-natal-combo` → Moldes Natal). Nunca pelo título.

Vínculo produto → campanha: (1) `utm_id` (ou `nome|ID`) do próprio Pix; (2) o pixel do site registrado no pedido (`tracking.verdefy_pixel`): as campanhas cujos IDs aparecem nas visitas desse pixel (`tracking_events`) ligam a todos os produtos do mesmo projeto. Só IDs exatos que existem no catálogo da Meta. Com produto escolhido, o funil do site conta as visitas dos pixels do projeto (com ou sem UTM). Produto sem nenhuma campanha ligada mostra gasto sem valor (não zero) e um aviso pedindo `utm_id={{campaign.id}}` nos anúncios.

O vínculo campanha/loja em Configurações define quais campanhas compõem o gasto por produto. Não é uma operação na Meta. Se uma campanha vende múltiplos produtos, o painel não inventa rateio: o gasto da campanha é integral, com aviso no filtro de produto.

Todos os filtros são aplicados no servidor. UI, funil, cards, campanhas, vendas, rastreio e exportação consomem o mesmo recorte. Busca textual/status da tabela restringem as linhas/exportação da tabela, não recalculam todos os cards financeiros globais.

## Atribuição de venda

Prioridade: última campanha salva em attribution.last; usar first somente se last não existir. Se last existir sem identificação, não substituir por first para obter artificialmente uma conversão.

1. utm_id exato corresponde ao ID da campanha.
2. Sem ID, utm_campaign pode corresponder ao nome exato, somente se único.
3. Sem correspondência, Sem atribuição. Não usar substring, nome do produto, horário próximo ou conta do vendedor.

Parâmetros recomendados nos anúncios:

```text
utm_id={{campaign.id}}&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.id}}
```

As lojas preservam atribuição no checkout e banco. Não basta cadastrar webhook ou Pixel para reconstruir UTMs ausentes. Pedidos sem atribuição entram na visão geral sem restrição de conta/BM/campanha; ficam fora desses filtros específicos. Histórico não pode ser completado por suposição.

## Dinheiro em centavos

| Indicador | Regra |
| --- | --- |
| Número de vendas | Quantidade de pedidos PAID |
| Vendas pagas | Líquido recebido; inclui líquido de reentregas no resumo agregado |
| Faturamento total | Bruto dos pedidos principais pagos; adicionais já incluídos |
| Order bumps | Quantidade de unidades adicionais em pedidos pagos |
| Valor de order bumps | Soma desses itens; destaque informativo, não somar outra vez |
| Reentregas pagas | Quantidade/valor separado das taxas pagas; não são novas vendas do produto |
| Taxas Umbrella | Bruto − líquido real; na ausência, estimativa 7,99% + R$1,99 por transação paga |
| Imposto Meta | % do gasto **por conta de anúncio**, configurado em % Taxas (todas as contas ou só as marcadas). Conta não marcada em nenhuma regra: sem imposto. Sem nenhuma regra cadastrada: 12% em todas. Parâmetro comercial do usuário; não é parecer tributário |
| Lucro | Líquido − gasto Meta − imposto Meta − custos/taxas adicionais cadastrados |
| ROI | Regra do painel inteiro (admin e portal), espelhada: 1 = empate. Gastos totais = gasto Meta + imposto Meta + custos = líquido − lucro. Com lucro: líquido ÷ gastos totais. Com prejuízo: −(gastos totais ÷ líquido), quantas vezes o gasto passou do que entrou. Ex.: 1,44; gastos R$ 288,19 e líquido R$ 89,90 → −3,21; sem venda, sem gasto ou sem líquido, — (`roiFrom` em `modules/model.js`) |
| ROAS | Regra do painel inteiro (admin e portal), espelhada como o ROI: 1 = empate. Com retorno: faturamento bruto ÷ gasto em anúncios. Abaixo do empate: −(gasto ÷ faturamento bruto). Ex.: gasto R$ 55 e bruto R$ 89,90 → 1,63; gasto R$ 276 e bruto R$ 89,90 → −3,07; sem venda ou sem gasto, — (`roasFrom` em `modules/model.js`). ROAS Meta continua o número bruto informado pela Meta. |
| Margem | Lucro ÷ líquido; sem líquido, — |
| Taxa de aprovação | Quantidade PAID ÷ total de pedidos do recorte; sem pedidos, — |

Não há custo de produção, frete próprio ou despesas adicionais neste modelo por decisão do usuário. Não subtrair uma nova taxa do líquido real. Valor pendente/recusado/reembolsado não vira receita paga. Status canônico é preservado, inclusive estados não exibidos como aba própria.

Reentrega pode ter data de pagamento diferente da data de criação do pedido original: taxas são consultadas por paid_at, pedidos por created_at. Associar taxa ao produto original pelos parentProductIds e à campanha pela atribuição do pedido. O ID da taxa também é filtrável diretamente.

## Funil e períodos

Cliques/visitas/checkout são agregados Meta; Pix/pagos são registros das lojas. Não são necessariamente uma única coorte de pessoas, e proporções podem superar 100% por diferenças de fontes/atribuição. Não ajustar números para parecerem decrescentes.

Pix gerado segue a regra atual do código (pedidos diferentes de REFUSED), não eventos de clique. Se a definição precisar mudar, alterar regra e testes explicitamente.

Dias em Brasília; até inclui o dia inteiro. Hoje, ontem, ontem e hoje, 7/15 dias, mês, máximo e personalizado. Intervalo personalizado máximo 366 dias e nunca data futura. Presets incluem hoje. Máximo começa no início do histórico disponível.

Falha Meta: gastar/lucro indisponíveis, não zero fictício. Verificar a mensagem de consulta e a origem do número antes de comparar com o Gerenciador.

### Custo por compra na tabela de campanhas

Compra representa pedidos pagos atribuídos à campanha. Custo por compra = gasto Meta no período ÷ quantidade dessas compras. Imposto e taxa continuam no cálculo de lucro, sem serem adicionados ao CPA. Sem compra paga ou gasto disponível, exibir travessão.
