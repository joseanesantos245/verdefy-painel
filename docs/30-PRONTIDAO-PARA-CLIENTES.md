# Preparação para clientes — 20/11/2026

## Implementado e testado

O portal usa a interface oficial. O nome e a autorização vêm da sessão validada no Supabase. A sessão ganha renovação com cookies Secure, HttpOnly e SameSite=Lax; o provedor precisa aceitar a renovação e confirmar novamente a identidade. Revogação não reabre o painel.

O serviço privado `verdefy-provisioner` recebe apenas chamadas do portal. O cadastro abre o dashboard e o frontend consulta a ativação autenticada. O provisionador cria um D1 exclusivo, publica o Worker individual com chaves VAPID e AES-GCM próprias, registra o cron e adiciona o service binding privado. O registro de instalações fica no D1 `verdefy-customer-registry`. A autorização nunca usa metadados editáveis, e-mail ou IDs enviados no formulário.

Uma trava global no D1 serializa alterações de infraestrutura e bindings. Os passos são persistidos, e um upload com resposta ambígua é consultado antes de repetir. Um recurso já existente só é aceito quando o UUID titular e o D1 conferem. Não há exclusão automática de recursos ou rotação de chaves numa retentativa.

O encaminhamento público aceita apenas as rotas de rastreamento e recebimento previstas. Operações privadas escolhem a instalação pelo UUID verificado pelo portal. Nenhum cliente recebe o token de administração da Cloudflare ou de outra instalação.

15 testes e três testes de integração passaram, incluindo renovação/revogação de sessão, falha ambígua, concorrência, capacidade, chaves diferentes e isolamento. O teste Workerd usa dois D1 locais e APIs reais da aplicação com o controle Cloudflare simulado. O binário local suporta a data de compatibilidade 2026-11-08; o serviço de produção usa 2026-11-20. Três dry-runs e a prévia Chrome em desktop e celular passaram.

## Configuração da automação

`CF_API_TOKEN` deve existir somente como secret do provisionador. A revisão preparada na Cloudflare limita a credencial à conta desta instalação, com Workers Scripts Write e D1 Write e validade de 90 dias. A conta contém outros serviços; o alcance da credencial inclui Workers e D1 da conta. O código do provisionador limita as operações aos nomes de recursos de clientes. A confirmação do proprietário é necessária para criar essa credencial pela interface do navegador. Nunca copiar seu valor para chat, arquivos ou Git.

O limite inicial é de cinco novas instalações. Existem quatro bancos operacionais e o registro utiliza o quinto banco; não alterar plano nem contratar capacidade sem autorização. Ao atingir o limite, a plataforma informa ativação pendente. Aumentar o limite exige conferir a cota da conta e os custos.

Para publicar o provisionador: `npm run deploy:provisioner`. O script mantém tokens em memória e preserva variáveis, secrets e service bindings de clientes existentes. Não substituir esse deploy por um Wrangler com uma lista vazia de services: isso retiraria o acesso às instalações dinâmicas. Depois publicar o portal com sua configuração atual preservando os bindings existentes. O código deve estar no GitHub e a prévia aprovada antes da publicação.

## Etapas externas que impedem declarar lançamento geral

- Ativar e conferir a credencial de automação na Cloudflare, sem usá-la para criar contas ou pedidos fictícios em produção.
- Configurar o app Meta e o callback exato `/conta/meta/callback`, cadastrar os secrets do app no provisionador e nas instalações existentes e concluir aprovação/publicação para clientes externos. Cada cliente fará seu próprio OAuth; não copiar conexão ou token do administrador.
- Configurar remetente SMTP e recuperação de senha no projeto Supabase correto. O modo atual de cadastro imediato foi solicitado pelo proprietário; a recuperação continua indisponível sem envio configurado.
- Validar uma integração legítima de loja e observar uma venda real autorizada no novo destino. Não escolher a migração da GOKOCO nem gerar cobrança, Purchase ou push de demonstração.
- O navegador ou aparelho do titular precisa permitir notificações; aceitação pelo provedor e exibição no aparelho são evidências diferentes.

As chaves de notificações e de criptografia foram configuradas na instalação já existente, sem assinatura de aparelho ou envio de teste em produção. As aprovações externas e o teste de uma venda legítima não são substituídos pelos testes simulados.


## Teste solicitado com Facebook novo — 20/11/2026

A sessão aberta do portal era Joseane Santos. O clique em Integrações → Adicionar / substituir perfil chegou a `/conta/meta`, mas parou antes de iniciar OAuth: a instalação retornou configuração Meta ausente. A consulta aos nomes dos bindings confirmou ausência de META_APP_ID, META_LOGIN_CONFIG_ID e META_APP_SECRET na instalação e no provisionador. A chave individual de criptografia já existe. O Facebook novo não foi conectado; nenhuma conta de anúncios, BM ou autorização externa foi comprovada.

A página estava sem estilos porque o CSP dos formulários só permitia CSS inline, embora a página usasse folhas CSS locais. O CSP desses documentos foi corrigido para permitir CSS e fontes da própria origem. As páginas usam um inicializador de tema separado, sem a cobertura de carregamento do dashboard. Bandeira e marca têm dimensões explícitas. Login e cadastro mantiveram sua política própria.

Correção no commit `65bf8c2`; CI concluído com sucesso. Versão ativa do portal `f92160df-5084-4331-9c42-618cee34486f`, 100%. Chrome autenticado confirmou o layout corrigido em produção. 16 testes, três de integração, três dry-runs e prévia Chrome das quatro páginas adicionais em desktop/mobile passaram. O Worker principal permanece `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`.

O acesso ao app em Meta for Developers com a sessão atual redirecionou para a página inicial de desenvolvedores. Isso não comprova aprovação ou publicação do app. A configuração do app Verdefy precisa ser concluída pelo seu administrador uma única vez; o Facebook do cliente não precisa administrar o app. O secret CF_API_TOKEN continua ausente no provisionador: a credencial foi criada com autorização, mas não há evidência de seu armazenamento.
