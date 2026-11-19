# Integração direta de gateways — preparação

Solicitação de 2026-11-03: conectar múltiplos gateways por webhook e API e atribuir vendas confirmadas aos gastos Meta.

## Inventário inicial

Navegador contém abas MasterFy, UniPay, InvictusPay, FlevoPag, VenusPay e IronPay. Existência de aba não comprova sessão ativa ou autorização técnica de API. Lista de gateways atuais aguardando confirmação do proprietário.

MasterFy: sessão ativa; Financeiro → Integrações expõe credenciais de pagamentos, documentação em https://app.masterfypagamentos.com/docs e aba Webhooks. Credenciais não reveladas, não redefinidas. Chaves de saque não são necessárias.

## Contrato necessário por gateway

- Documentar API de consulta, autenticação, paginação, limites e semântica exata de pagamento confirmado, reembolso e contestação.
- Webhook validado conforme mecanismo oficial; consulta autenticada da transação no provedor antes de promover a paga. Eventos sem prova suficiente permanecem pendentes de validação.
- Endpoint de webhook separado do login Access do painel; acessível ao provedor, com validação própria. Nunca criar bypass geral do painel.
- Segredos somente em bindings Cloudflare; nenhuma chave de saque ou criação de cobrança necessária para o conector de leitura.
- Idempotência por gateway + conta + ID canônico da transação/evento. Preservar atualizações e impedir duplicata entre fontes; não deduplicar por nome/valor.
- Armazenar moeda, bruto, líquido confirmado ou taxa estimada identificada, datas de criação/pagamento e IDs de itens/pedido. Não somar USD a BRL.
- Atribuição exata por IDs Meta/UTMs; vínculo produto-campanha não prova origem da venda. Sem campanha identificada permanece sem atribuição.
- Importação histórica paginada com cursor, retomada e conciliação; webhook para novas atualizações. Não criar transações fictícias nos provedores.
- Preservar endpoint antigo até migração validada. Não excluir site/banco antigo antes de resolver acesso e histórico.

## Estado

Nenhum gateway conectado nesta etapa. Nenhuma credencial revelada ou alterada, nenhum webhook cadastrado, nenhum pedido criado. Identificar plataformas atuais antes de definir adaptadores e nomes de secrets. O painel de vendas permanece pendente; a conexão Meta está ativa.
