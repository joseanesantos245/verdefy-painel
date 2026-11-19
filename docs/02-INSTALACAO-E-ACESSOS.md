> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Instalação, acessos e configuração

## Operação existente

Não criar outro banco, outro app Meta ou outro Pages para atualizar o painel atual. Faça login na conta Cloudflare autorizada e confira wrangler.jsonc/remoto. Conta, zona, D1, Access AUD e domínio precisam corresponder à mesma operação.

## Cópia independente

1. Criar repositório privado próprio e clonar o código, sem .git histórico caso seja uma cópia de outra pessoa. Não copiar .env, .dev.vars, .wrangler ou sessões.
2. Instalar Node 24 e executar npm ci/testes/prévia.
3. Criar Pages e D1 novos. Adaptar `config/wrangler.example.jsonc` para wrangler.jsonc. A aplicação inicializa as duas tabelas centrais; o operador precisa criar o banco e o binding.
4. Criar aplicação Cloudflare Access para o domínio. Política Allow para o administrador específico; usar o provedor de identidade autorizado. Sessão protegida, HttpOnly e expiração. Configurar ADMIN_EMAIL, CF_ACCESS_TEAM_DOMAIN e CF_ACCESS_AUD.
5. Implantar/conectar o Worker Meta na mesma conta, com service binding. Configurar CENTRAL_ACCESS_AUD, CENTRAL_TEAM_DOMAIN e CENTRAL_ADMIN_EMAIL no conector; não confundir com o Access do painel Meta antigo.
6. Instalar pontes em cada loja e registrar suas URLs no model.js. Domínios próprios das lojas podem manter suas próprias aplicações Access; a ponte valida a audiência central explicitamente.
7. Adicionar domínio customizado ao Pages e CNAME solicitado pela Cloudflare. Aguardar estado ativo/TLS. Não publicar credenciais no DNS.
8. Adaptar domínio canônico em `_worker.js`, callbacks em conectores Meta, links/redirecionamentos e app Meta. Buscar todas as ocorrências do domínio antigo, revisar cada uma, sem substituição cega em snapshots de referência.
9. Validar sem sessão, login administrativo, leitura real e callback. Manter domínio anterior até o novo estar comprovadamente funcional.

## Variáveis e segredos

| Componente | Configuração não secreta | Segredo / armazenamento |
| --- | --- | --- |
| Central Pages | ADMIN_EMAIL, CF_ACCESS_TEAM_DOMAIN, CF_ACCESS_AUD; CENTRAL_DB; META_CONNECTOR | Normalmente não recebe tokens de provedores |
| Conector Meta | META_APP_ID, META_LOGIN_CONFIG_ID, META_GENERAL_LOGIN_CONFIG_ID, META_REDIRECT_URI, META_GRAPH_API_VERSION; CENTRAL_*; DB | META_APP_SECRET e META_TOKEN_ENCRYPTION_KEY na Cloudflare; token OAuth criptografado no D1 |
| Loja | Identidade e IDs de produto, modo live, Pixel/versão Graph, CENTRAL_* | UMBRELLA_API_KEY, RESEND_API_KEY, META_ACCESS_TOKEN, WEBHOOK_SECRET e demais segredos próprios na Cloudflare |

O snapshot Meta também contém funcionalidades antigas e pode referenciar CAKTO_CLIENT_ID/SECRET, SESSION_SECRET, DASHBOARD_PASSWORD e EVENT_SECRET. Elas pertencem ao sistema de origem. Não inventar valores nem tratá-las como dependência nova obrigatória da UI central; decidir se vai manter o Worker legado completo ou adaptar apenas os contratos centrais.

## Meta OAuth e permissões

App existente da operação: Painel de Performance. Login geral usa token de usuário e configuração própria, sem sobrescrever a conexão antiga.

- ads_read: consultas de desempenho.
- business_management: enumeração/acesso a negócios; a permissão também permite gestão de negócios pela API. Não descrevê-la como tecnicamente limitada a leitura.
- ads_management: necessária para editar campanhas/orçamento. A aplicação expõe apenas ações restritas; a permissão no provedor é mais ampla.

Callback atual: `https://gestao.example.com/api/meta/callback`. O callback antigo `https://meta.example.com/api/meta/callback` foi preservado. Nova instalação precisa cadastrar sua URL exata e configurar o backend com a mesma URL.

Use “Conectar / renovar” no painel. Login ocorre na Meta, código é trocado no servidor e token fica criptografado. Não colar token em URL ou frontend. Leia expiração exibida em Configurações; não assumir acesso permanente. Novas BMs/contas precisam estar autorizadas e acessíveis ao perfil.

## Referências oficiais

- [Cloudflare Access: validar JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [Pages e Wrangler](https://developers.cloudflare.com/pages/configuration/wrangler-configuration/)
- [D1](https://developers.cloudflare.com/d1/)
- [Umbrella: catálogo de produtos](https://docs.umbrellapag.com/find-all-20025734e0)
- [SDK oficial Meta: campanhas](https://github.com/facebook/facebook-python-business-sdk/blob/main/facebook_business/adobjects/campaign.py)

Documentação de plataforma muda: consultar fontes oficiais atuais antes de implementar configuração nova.
