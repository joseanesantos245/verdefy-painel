# Painel de clientes com a interface oficial

A interface passou a usar os arquivos do repositório `analuiza214/verdefy-painel`, commit `55787c2482d86821fcfe4c444907d01ee02a3e15`, correspondente ao Worker oficial ativo `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a` na conferência.

## Componentes

Os CSS, a fonte Manrope, os ícones, os filtros e multisseletores, o editor do dashboard, as tabelas e o editor de colunas, o menu recolhível, os temas, o perfil, os geradores de UTM e a tela de Taxas vêm da interface oficial em `dist/`. O documento recebe o nome obtido da sessão. O perfil salva alterações no Supabase pelo servidor. A identidade administrativa foi retirada da página de clientes.

O portal valida o usuário no Supabase em cada operação e encaminha as APIs exclusivamente ao service binding da instalação associada ao UUID autenticado. O Worker individual verifica o titular antes de chamar a implementação do painel. Consultas e regras financeiras usam o D1 individual.

As lojas e os dispositivos têm páginas adicionais com os estilos e a estrutura do painel oficial. Conectar Meta usa OAuth com estado vinculado à sessão, tokens criptografados e consulta dos ativos autorizados. A aprovação para usuários externos continua dependente da Meta.

## Validação

Os testes cobrem o contrato original das APIs, período e filtros, ausência de dados Meta sem gasto inventado, separação de taxas entre bancos e identidade do perfil. Chrome validou os controles originais, a edição persistida do nome, Taxas, UTMs e os temas em 1440 e 390 pixels. Workerd validou a entrada do portal, dois Workers privados, dois D1, Pix, pagamento, duplicidade, credencial revogada e isolamento financeiro. Os provedores foram simulados.

## Publicação

Publicar o Worker individual com seu arquivo local de configuração antes do portal. A configuração do portal deve preservar todas as associações existentes e todos os service bindings. O modo `keep_vars` mantém as variáveis já cadastradas na Cloudflare. Segredos permanecem na Cloudflare.

O recebimento da GOKOCO continua pelo Worker oficial. Uma instalação de cliente recém-provisionada começa com banco próprio vazio. O snapshot preparado para migração da GOKOCO permanece separado até a migração coordenada.

Rollback do portal anterior a esta integração usa a versão `5ef97be6-2fd6-47ae-ad36-2a78b2b74289`. O rollback preserva os recursos individuais e os dados. A configuração de bindings deve acompanhar a versão escolhida.

## Versões conferidas em 20/11/2026

- Fonte publicada: `85d2051`, repositório privado `analuiza214/verdefy-customer`. CI [44750219825](https://github.com/analuiza214/verdefy-customer/actions/runs/44750219825) concluído com sucesso.
- Portal `verdefy-auth`: `9b0ed338-64c6-442a-94f2-d09d5411daf0`, 100%. Assets e autenticação preservados. A rota original `/api/push` usa o serviço individual de notificações. Navegação direta aguarda a inicialização do aplicativo original.
- Worker privado da conta autenticada: `3795c734-fb3a-4d39-9dc0-2a43283b4071`, 100%, sem hostname público; D1 individual vazio e cron por minuto conferidos. A publicação do código funcionou; o Wrangler falhou apenas ao aplicar triggers de Worker privado. O cron foi aplicado e relido pela API Cloudflare.
- Chrome autenticado confirmou nome do cadastro no cabeçalho, Resumo, filtros, Taxas e formulário de lojas. Aparência escura conferida. Resumo e catálogo responderam 200. Sem sessão: login 200, painel 303 para login e APIs 401.
- O Worker oficial continua na versão `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`.

### Limitações externas e provisionamento

O layout é compartilhado; as conexões e os dados são individuais. A conta recém-provisionada ainda não tem loja ou conexão Meta. As credenciais OAuth e VAPID próprias precisam ser configuradas nessa instalação; não foram copiadas da operação oficial. Meta para clientes externos depende da aprovação do app. Nenhum anúncio, pagamento, envio ou assinatura de notificações foi criado para teste em produção.

O provisionamento de recursos continua explícito pelo script de instalação. Novos cadastros recebem a interface oficial e sua identidade; gravar integrações depende de associar Worker e D1 próprios ao UUID autenticado. A criação automática de infraestrutura no cadastro ainda não foi implementada.
