> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Roteiro executável para outra IA

Este roteiro informa o que pedir, fazer e comprovar sem depender do chat original. Exemplos e snapshots não autorizam ações externas.

## 1. Identifique a tarefa

Leia AGENTS, README, ESTADO, package.json e wrangler.jsonc. Execute `git status --short` e `git remote -v`. Diferencie manutenção, cópia independente e conexão de nova loja.

Se faltar, pergunte: “É para atualizar a operação existente ou criar outra instalação? Qual domínio e qual administrador?”. Não recrie recursos para resolver configuração. Não presuma que login do navegador autentica CLI ou vice-versa.

Para instalação nova, peça IDs não secretos da conta/zona Cloudflare, domínio, administrador, Pages/D1, Worker Meta, app Meta e lojas. Peça login nas plataformas quando necessário. Para segredos, solicite cadastro direto na Cloudflare com o nome indicado; não peça valores no chat.

## 2. Matriz por funcionalidade

| Pedido | Ler / conferir | Perguntar se faltar | Fazer | Prova mínima |
| --- | --- | --- | --- | --- |
| Visual/cards | index.html, app.css, app.js | Ordem e comportamento ambíguos | Alterar UI sem fórmulas | Prévia desktop/mobile, alinhamento |
| Datas | period() em model.js | Fuso diferente? | Preservar datas inclusivas e limites | Ontem, virada de mês, intervalo inválido |
| Várias campanhas | multiselect.js, selectData(), dashboard | Conta desejada | IDs exatos, vazio diferente de all | Dois IDs, nenhum, todos, troca de produto |
| Produtos | Catálogo e DTO das lojas | Loja, produto principal/adicional/reentrega | ID real do item, não nome | Pedido com dois itens selecionados não duplica |
| BM/conta Meta | OAuth/permissões | O proprietário tem acesso? Leitura ou gestão? | Autorizar ativos reais e renovar conexão | Lista real e Insights disponíveis |
| Editar campanha | campaign-ui e central-campaigns | Campanha, ação, novo valor e nível se alteração real | Permissão, revisão, valor anterior e auditoria | Mock de gravação; leitura real do editor |
| Nova loja | Guia 07 e ponte | URL, banco, produtos, webhook, administrador | Ponte JWT e registro do projeto | 401 sem sessão, DTO e isolamento |
| Venda ausente | Banco, webhook, exclusões, filtros | Pedido/horário se não puder localizar autorizado | Conferir a fonte antes do gráfico | ID/produto/status/UTM/período coerentes |
| Entrega | showDetail e ponte | Etapa/data/local reais, se for salvar | Movimentação apenas em pago e ciclo ativo | Mock; leitura real sem inventar evento |
| E-mail | Outbox da loja | Destinatário/finalidade se envio real não solicitado | Fila canônica e idempotência | Simulação; distinguir aceito/entregue/spam |
| Purchase Meta | orderMetaEvent da loja | Pixel/privacidade se ausentes | Verificar PAID, consentimento, event_id e fila | Mock de payload, nunca compra fake real |
| Deploy/domínio | Guias 02/06, Access, callbacks | Domínio e manutenção do antigo | DNS/Pages/Access/OAuth/backend | TLS, login, API e callback |

## 3. Ordem de instalação completa

1. **Preparar:** obter código, Node 24 e npm. Rodar instalação, testes e prévia. Resolver falhas antes de serviços externos.
2. **Cloudflare:** pedir acesso à conta correta; criar Pages e D1 exclusivos; configurar bindings; criar Access para domínio/administrador. Copiar AUD da aplicação correta, nunca de uma loja diferente.
3. **Meta:** identificar app e Worker. Confirmar leitura ou gestão. Leitura usa ads_read e business_management; edição requer ads_management. Explicar que business_management tem alcance de gestão mais amplo que listar BMs e depende de decisão do proprietário.
4. **Segredos:** cadastrar em cada integração na hospedagem. Painel central usa conectores e normalmente não precisa de tokens próprios Umbrella/Resend/Meta.
5. **Lojas:** implementar contrato da ponte e JWT. Não expor proxy genérico de cobrança, estorno ou consulta arbitrária.
6. **OAuth:** callback exato no domínio novo e no backend. Autorizar ativos atuais; ativos futuros são outra decisão. Conferir connected/expiração sem imprimir código/token.
7. **Catálogo:** consultar produtos paginados e associar IDs às lojas. Produto listado sem loja conectada não tem integração de vendas automática.
8. **Campanhas:** vincular loja/produto em Configurações e conferir UTMs no checkout. Não inferir por semelhança do nome.
9. **Homologar:** guia 06; não criar cobranças, e-mails ou mutações reais para testes.
10. **Publicar:** prévia, deploy autorizado, validação autenticada/sem sessão, registro de commit/deploy.

## 4. Solicitações humanas concretas

Use mensagens específicas: “Entre na conta Cloudflare nesta aba”; “Conclua a confirmação Meta da solicitação atual”; “Cadastre o segredo X no Worker Y, sem enviar o valor aqui”.

Antes de ampliar acesso, informar app, permissões, ativos e finalidade. Para alteração real de anúncio, identificar campanha e valor/estado atual e proposto. Não usar autorização antiga para escolher gastos novos. MFA/CAPTCHA e regras da plataforma devem ser respeitados; não contornar bloqueios.

Não redefinir chave Umbrella para recuperar acesso: outras lojas e a criptografia podem depender dela. Se a chave antiga não pode ser revelada, solicitar cadastro seguro ou rotação planejada. Listar o nome de um segredo não significa recuperar seu valor.

## 5. Critério de conclusão

Código no repositório correto, docs atualizadas, testes pertinentes passando, deploy confirmado, domínio funcional e APIs privadas bloqueadas sem sessão. Relatar o que foi apenas simulado e o que foi lido em produção.

Se faltar acesso, explicar qual etapa ficou pendente e como retomar. Não substituir erro por zero nem declarar integração de todas as lojas porque o catálogo carregou.

## 6. Perguntas prontas para tarefas frequentes

- **Nova loja:** “Qual URL da loja, qual projeto Cloudflare/D1 e quais IDs Umbrella do produto principal, dois adicionais e reentrega? O webhook e o Pixel já estão configurados?”
- **Nova conta Ads:** “Qual BM e conta devem entrar? O perfil administrador já tem acesso? A integração será somente consulta ou também edição?”
- **Orçamento real:** “Qual campanha/conta, orçamento atual, novo valor e modalidade diária/vitalícia? A mudança é na campanha ou no conjunto?” Não perguntar de novo se esses dados já foram fornecidos.
- **Entrega real:** “Qual pedido pago e qual movimentação foi confirmada, em que data/local?” Não deduzir etapas pela passagem do tempo.
- **E-mail falhou:** “O pedido está pago, qual mensagem e qual status no provedor?” Consultar dados autorizados primeiro; não pedir ao usuário informações que já constam no sistema.
- **Cópia para outra pessoa:** “Qual conta Cloudflare, domínio, administrador e contas Meta/Umbrella próprios serão usados?” Não reutilizar dados pessoais e acessos desta operação por padrão.
