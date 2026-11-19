> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Diagnóstico por sintoma

| Sintoma | Conferir em ordem | Não fazer |
| --- | --- | --- |
| Login em loop | Domínio Access, AUD/team/admin, cookie/cabeçalho, asset raiz | Desativar autenticação para “resolver” |
| 401 mesmo logado | Assinatura/issuer/aud/exp/e-mail, relógio, JWKS e aplicação correta | Aceitar e-mail informado pelo browser |
| Tela abre mas API falha | Bindings CENTRAL_DB/META_CONNECTOR, domínio canônico, resposta real | Dizer que não há vendas sem ler erro |
| Nenhuma BM/conta | Sessão OAuth, expiração, permissões e ativos do perfil/app | Criar BM ou ampliar acesso por hipótese |
| BM aparece, gasto falha | ads_read, acesso à conta, moeda/fuso, período e Graph | Substituir falha por gasto zero |
| Não edita campanha | ads_management real, tarefa de gestão na conta, status atual, nível/modalidade | Trocar para orçamento de campanha à força |
| Timeout na edição | Consultar objeto atual e central_campaign_audit | Repetir POST automaticamente |
| Produto sem vendas | Catálogo versus loja conectada, IDs, banco, período e status | Supor que catálogo importou histórico |
| Venda some com filtro de campanha | utm_id/utm_campaign exatos, first/last, ID da conta | Atribuir por nome semelhante |
| Venda existe na Umbrella mas não na loja | Webhook, produto da transação, exclusões e limites históricos | Importar todas as contas/lojas sem isolamento |
| Total duplicado | Mesmo pedido com vários itens, adicionais já no bruto, reentrega separada | Somar valor dos bumps sobre bruto de novo |
| Lucro estranho | netAmount real versus estimativa, taxa Meta12,5%, filtros e período | Descontar Umbrella novamente do líquido |
| Taxa de reentrega ausente | paid_at da taxa, estado paid/paid_review, productId/parentProductIds | Forçar pagamento da taxa no banco |
| E-mail ausente | PAID, outbox, tentativas, segredo remetente, Resend Delivered/Spam | Enviar repetidamente para cliente real |
| Purchase ausente | PAID, consentimento, Meta enabled, Pixel/versão, event_id, fila, expiração | Disparar evento falso ou histórico indiscriminado |
| Tabela vazia | Seleção nenhuma versus all, produto, conta/BM, data, busca/status | Limpar filtros silenciosamente para mostrar dados |
| Olho não persiste em reload | Estado visual é de sessão por projeto atual | Prometer segurança por blur |

## Evidência útil para pedir ajuda

Informar URL sem código OAuth/token, horário Brasília, commit/deploy, etapa, status HTTP, mensagem sanitizada e filtros não sensíveis. Se necessário, ID do pedido no canal autorizado, evitando nome/CPF/endereço. Nunca anexar segredos, cookies, JWT, payload criptografado ou chave de API.

## Recebimento e eventos

“PAID na loja”, “e-mail aceito”, “Delivered no Resend” e “evento recebido na Meta” são fatos diferentes. Registrar cada um separadamente. Teste simulado não comprova liquidação financeira real. Não usar mudança visual no painel como prova de pagamento.

## Continuar com outra IA

Entregar: este repositório privado, domínio e ambiente, tarefa exata, arquivos alterados, testes executados, deploy atual e pendências. A nova IA deve ler o roteiro 00 e verificar a situação atual antes de continuar. Não passar senha/token no texto de transferência.
