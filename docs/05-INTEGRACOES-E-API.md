> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Integrações e contratos HTTP

Todos os valores monetários do contrato central são centavos inteiros, salvo campos originais dos Insights Meta que chegam como strings em unidades monetárias. Não converter duas vezes.

## Segurança comum

Central valida Access antes de entregar HTML/assets/API. JWT chega no cabeçalho Cf-Access-Jwt-Assertion ou cookie Access assinado; o central normaliza o cabeçalho ao chamar serviços. Lojas e Meta verificam novamente a audiência central e administrador. Acesso ao host alternativo Pages não contorna isso.

POST central exige Origin igual à origem do painel e Content-Type application/json. As rotas são listas restritas, não proxies genéricos. Nunca adicionar parâmetros que deixem o navegador escolher URL externa, nome de tabela, token ou coluna SQL arbitrária.

## API central

| Método/rota | Entrada | Resultado/efeito |
| --- | --- | --- |
| GET /api/session | JWT | Administrador e projetos |
| GET /api/catalog | JWT | Contas, BMs, campanhas, vínculos, produtos, status da conexão/avisos |
| GET /api/products | JWT | Catálogo real Umbrella com kind e projetos conectados |
| GET /api/dashboard | Filtros | stats, orders, campaignReports, avisos, período e catálogo de campanhas |
| POST /api/mapping | accountId, campaignId, projectId | Valida campanha acessível, atualiza vínculo local e auditoria |
| GET /api/store/001 ou 002/orders/ID | JWT | Detalhe canônico da loja |
| POST mesma rota /route | Etapa, data, nota/local e confirmação | Atualiza entrega pelo backend da loja |
| POST mesma rota /attempt | Contrato da tentativa na loja | Registra tentativa, regras canônicas preservadas |
| POST mesma rota /email | JSON | Envio manual idempotente do estado atual, somente pago |
| GET /api/campaign-detail | account, campaign | Status, orçamento, conjuntos e canManage |
| POST /api/campaign-update | Alteração revisada | Gravação restrita Meta e auditoria |
| GET /api/permissions | JWT | canManage |
| GET /api/meta/connect | JWT | Inicia OAuth com state aleatório e cookie seguro |
| GET /api/meta/callback | code/state | Troca no servidor e redireciona sem expor token |

### Filtros dashboard

`preset`: today, yesterday, yesterday_today, last7, last15, month, maximum ou custom. Custom exige since/until YYYY-MM-DD. `business`: all, none ou ID acessível. `account`: all ou ID numérico. `campaign`: all, vazio ou IDs numéricos unidos por vírgula, até 100. `project`: all, vazio ou IDs locais válidos separados por vírgula. `products`: all, vazio ou IDs Umbrella separados por vírgula, até 100.

A UI deriva os projetos a partir dos produtos selecionados. Não confiar exclusivamente nessa derivação no navegador: o servidor também valida e filtra. Todas as seleções são interseções, não alternativas somadas.

### Alteração de campanha

Exemplo fictício, nunca executar contra produção para testar:

```json
{
  "accountId": "900001",
  "campaignId": "100001",
  "targetId": "100001",
  "field": "daily_budget",
  "value": 1500,
  "expected": "1263",
  "confirmed": true,
  "operationId": "UUID-UNICO-DA-OPERACAO"
}
```

Fields permitidos: status, daily_budget e lifetime_budget. Status somente ACTIVE/PAUSED e somente na campanha. Orçamento preserva nível/modalidade existentes; conjunto precisa pertencer à mesma campanha e conta, sem orçamento no nível de campanha. Valor permitido pelo painel: R$1 até R$1.000.000; a Meta ainda aplica seus próprios limites.

Servidor exige ads_management concedida na conexão geral, consulta estado atual, compara expected, cria auditoria e faz POST na Meta. Depois relê o objeto. Operação repetida é rejeitada; falha incerta fica unconfirmed e não é reenviada automaticamente. Campos extras/ações de exclusão não são aceitos.

## Contrato da loja

Prefixo: `/api/internal/central/`, sempre com JWT central. Rotas de leitura:

- `products`: IDs configurados da operação e kind main/bump/redelivery.
- `umbrella-products`: catálogo paginado da conta autenticada; devolve somente id, name, status e unitPrice, sem seller secrets ou credenciais.
- `orders?start=MS&end=MS&offset=N`: intervalo semiaberto, lote de 250, resposta com orders/redeliveries/next. next=null termina.
- `actions/orders/ID`: detalhe original validado pela loja.

Pedidos devolvem id/order_code/tracking_code, amount, payment_status, datas, stage, deliveryStatus, cliente necessário à UI, attribution, items com productId, bumps e netAmount. Não devolver CPF, payload bruto de pagamento ou segredo no DTO de listagem.

Reentregas devolvem transaction ID próprio, orderId original, amount, netAmount, productId da taxa, parentProductIds e attribution. Não juntá-las como novo pedido principal. Valor de R$10 é regra da operação atual, não regra universal para outra loja.

Mutações permitidas: actions/orders/ID/route, /attempt e /email. Encaminham para helpers administrativos canônicos com CENTRAL_VERIFIED criado somente após validar JWT, nunca por parâmetro do cliente. As rotas de gerar Pix, estornar e forçar pagamento não são expostas.

## Credenciais de webhook de vendas

Em **Integrações → Webhooks / API**, informe o nome da credencial e copie o token gerado. A emissão cria a origem da integração automaticamente. O valor do token é mostrado uma única vez.

O backend envia os pedidos por `POST /v1/sales`, com `Authorization: Bearer TOKEN` e corpo JSON conforme o contrato da aba. Com um token criado no painel, o campo `source` pode ser omitido. Se o conector já o envia, o valor deve coincidir com a origem do token. O endpoint `GET /v1/connection` permite verificar a conexão com o mesmo token sem enviar pedidos.

Para emitir outro token para uma integração existente, use a opção avançada e escolha a integração. Isso mantém os pedidos na mesma origem. O token anterior continua válido até ser revogado.

## Conector Meta

Prefixo interno `/api/central-meta/`. accounts, businesses, campaigns, insights, status, permissions, campaign-detail, campaign-update, connect e callback. O painel usa service binding, não credencial no browser.

accounts enumera contas autorizadas; businesses enumera BMs; campaigns lê status/orçamentos; insights usa level=campaign e o período. Paginação não pode seguir URL arbitrária recebida do cliente. Authorization Bearer vai em cabeçalho. Erros públicos são sanitizados.

O conector usa token geral criptografado e preserva o antigo. Snapshots e migrações em integrations/meta-reference. O Worker contém OAuth, criptografia e funcionalidades legadas: não substituir sua configuração ao atualizar somente as rotas centrais.

## Mensagens de erro

401: sessão inválida/ausente. 403: origem, conta/objeto ou permissão não autorizados. 400: filtro/dado inválido. 409: estado mudou, operação repetida ou pedido incompatível. 422: consulta excedeu limite. 502/503: provedor ou integração indisponível. UI deve mostrar indisponibilidade, não inventar sucesso/zero.
