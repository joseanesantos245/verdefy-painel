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
