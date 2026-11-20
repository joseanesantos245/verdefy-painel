# Configuração única do app Meta

## Caminho ativo

O app Verdefy existente, sua configuração de login e seu secret continuam na Cloudflare do Worker `verdefy`. O serviço privado `verdefy-meta-app` usa o binding PLATFORM_META_APP para solicitar apenas configuração técnica e troca OAuth. Não lê o token Facebook do administrador nem seus bancos. O secret não é copiado para o portal, para os Workers de clientes ou para arquivos.

Cada Worker individual usa o service binding META_APP, gera e consome o próprio estado OAuth vinculado à sessão e grava o token criptografado somente em seu D1. O provisionador inclui esse binding automaticamente nas novas instalações.

O OAuth de clientes utiliza o callback já registrado do app: `https://verdefy.loja-oficial.workers.dev/api/meta/callback`. Um estado com prefixo reservado `vfy_customer_` e nonce hexadecimal de 64 caracteres encaminha a resposta somente para `https://verdefy-auth.loja-oficial.workers.dev/conta/meta/callback`. O portal mantém a validação do usuário, sessão, prazo e consumo único. O callback administrativo segue seu caminho anterior.

O botão Adicionar / substituir perfil inicia o OAuth diretamente. O cliente não cria app Meta, cadastra secret ou recebe papel administrativo no app da plataforma. Cada cliente decide a autorização dos próprios ativos na tela oficial do Facebook.

## Versões verificadas em 20/11/2026

- Fonte do painel oficial: commit `265bb2c` em `analuiza214/verdefy-painel`. A publicação manual foi `bcf16d6f-22ab-45f6-a6ab-c2944c38df6d`; a publicação posterior pelo GitHub ficou ativa em `91b30a35-e749-4bbc-8c80-689d4b29ac19`, 100%.
- Fonte de clientes: commit `04675b4` em `analuiza214/verdefy-customer`.
- Portal: `d8040a0f-f561-45c6-ac9b-4d42aed3e29d`, 100%.
- Serviço de app: `d5074a2b-58cd-49c0-86e6-6eb3fb402299`, 100%, sem targets públicos.
- Instalação existente: `fafe39c9-2f5e-4bdc-8326-98ce259ebbc0`, 100%, com D1 e secrets individuais preservados e cron por minuto.
- Provisionador: `ec23cb76-9dd3-4314-b6c4-f0c91f386442`, 100%. Seu CF_API_TOKEN ainda precisa ser armazenado para criar novas instalações automaticamente.

## Evidências

21 testes de clientes passaram, incluindo serviço privado, isolamento entre duas contas, callback fixo, consumo único, erro sem secret e início direto do OAuth. O Workerd testou service bindings entre três Workers e dois D1 locais. No painel oficial passaram 119 testes; um teste já marcado como skip permaneceu assim, sem falhas. Testes de integração, checks e dry-runs passaram nos dois repositórios. O Chrome validou a prévia desktop/mobile.

Em produção, a sessão real de Joseane Santos passou a mostrar Autorizar com a Meta. O clique abriu o login oficial do Facebook com o app existente e o callback registrado. O perfil Wyara foi selecionado, e o Facebook solicitou a senha. A etapa ficou aberta para entrada pelo proprietário. Ainda não houve confirmação de consentimento, retorno OAuth ou leitura das BMs dessa conta.

## Publicação e limites

Publicar primeiro a atualização privada no Worker oficial, depois o serviço de app, as instalações e o portal. O provisionador é publicado por `npm run deploy:provisioner`, que preserva bindings e secrets. O código está nos repositórios correspondentes antes do deploy. Não publicar a matriz da pasta principal como distribuição ativa.

A configuração técnica não equivale à aprovação da Meta para contas externas. Ainda é necessário observar a autorização real do cliente e a resposta do provedor. Não adicionar clientes como testadores para simular liberação pública. Não declarar revisão, verificação empresarial ou acesso avançado sem evidência.


## Teste com Wyara e comparação com a UTMify

Com a sessão de Wyara autenticada, o diálogo oficial do app Verdefy mostrou “Aplicativo inativo” antes da tela de permissões. Na UTMify, Integrações → Anúncios → Adicionar perfil → Continuar neste navegador abriu o consentimento para a mesma pessoa. O teste da UTMify terminou antes de conceder acesso ou remover qualquer perfil.

O portal passou a oferecer **Adicionar perfil** diretamente em Integrações e, após autorização bem-sucedida, volta à aba Integrações do dashboard. Commit `30bbefb`, versão `1171250f-29a3-4019-80b9-ebfdf519373f` ativa a 100%. Testes, verificações de compilação, prévia e bloqueio sem sessão conferidos. O teste real de conexão continua bloqueado pela Meta. A causa administrativa exata depende de inspeção da tela do app Verdefy com um administrador.
