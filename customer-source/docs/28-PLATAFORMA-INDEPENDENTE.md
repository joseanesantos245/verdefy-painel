# Verdefy para clientes

## Serviços confirmados em 20/11/2026

| Serviço | Responsabilidade | Fonte de publicação |
| --- | --- | --- |
| `verdefy` | Painel administrativo, Meta, recebedor da GOKOCO e filas de CAPI e push. O agendamento roda a cada minuto. | `joseanesantos245/verdefy-painel`, branch `main`, entrada `worker.js`. |
| `verdefy-sales` | Recebedor separado, com o mesmo D1 da operação existente. A GOKOCO usa um binding privado para `verdefy`. | Worker separado. |
| `verdefy-meta` | Conector Meta separado, utilizado pelo recebedor separado. | Worker separado. |
| `gokoco-tiktok` | Loja, confirmação do provedor e envio ao recebedor unificado. O reconciliador tem seu próprio agendamento. | `analuiza214/gokoco-tiktok`, branch `main`. |
| `verdefy-auth` | Cadastro, login e roteamento do portal. Usa Supabase Auth próprio. | `analuiza214/verdefy-customer`, privado. |
| `verdefy-customer-<instalação>` | Runtime privado com D1, vendas, rastreador, credenciais, Meta e filas próprios. | Mesmo repositório privado. |
| `verdefy-customer-shared` | Instalações compartilhadas: o mesmo código da instalação roda em um Durable Object por cliente (`CustomerSpace`), com SQLite própria em vez de D1. | `services/customer-shared/wrangler.jsonc`. |

O painel unificado confirmou `90f21fa0-abd9-4489-8c0e-f186ce564422` para a correção do Resumo, commit `9cc0770`. A versão `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`, commit `55787c2`, acrescentou o disparo de push em segundo plano no recebedor unificado. O cron, os bindings e os segredos foram preservados. Na revisão, a GOKOCO estava na versão `171f581d-6051-452c-a8c1-760da0b248db`, e o GitHub da loja mostrava `7c38edf`. O checkout local da loja já continha alterações e foi preservado.

O portal está ativo a 100% na versão `5ef97be6-2fd6-47ae-ad36-2a78b2b74289`, derivada do commit `c8b8bda` do repositório privado. Upload identificado pelo hash Git e ativação via Wrangler. A correção de login foi publicada primeiro na versão `28b110ac-3f16-4a4b-b114-eea425941efe`, commit `bcbbb24`, disponível para rollback. O Workerd local reproduziu a rejeição do POST e confirmou a correção com autenticação simulada. Login e cadastro renderizam em produção. Sem sessão, o perfil redireciona ao login e a API de notificações retorna 401.

## Instalar um cliente

O portal valida a sessão no Supabase. O roteamento usa o UUID devolvido pelo provedor. O cadastro registra o nome e abre o Resumo assim que a sessão é emitida. O modo sem envio identifica a posse não verificada em Minha conta. Recuperação por e-mail depende de remetente e da verificação do e-mail. A sessão administrativa permanece separada.

1. Abra o portal e conclua o cadastro ou faça login. O UUID mostrado em **Minha conta** vem da sessão autenticada no Supabase. Endereços de e-mail ainda não verificados são insuficientes para vincular recursos existentes.
2. Crie um D1 exclusivo, com nome no formato `verdefy-customer-NOME`. Confirme o ID e a conta Cloudflare. Execute na raiz do repositório privado:

   ```powershell
   node scripts/prepare-customer-installation.mjs --owner UUID_DO_CLIENTE --database UUID_DO_D1 --database-name verdefy-customer-NOME --portal https://DOMINIO_DO_PORTAL
   ```

3. Os arquivos `*.local.json` gerados são ignorados pelo Git. Preserve a configuração atual do portal para manter os vínculos existentes. Em outro checkout, forneça a configuração atual usando `--portal-config`. Compile a instalação com `npm exec -- wrangler deploy --dry-run --config ARQUIVO_DA_INSTALACAO`. Publique primeiro a instalação e depois o portal com o service binding correspondente. Consulte e confirme versão, origem, bindings e cron. O Worker individual tem `workers_dev` e URLs de prévia pública desligados.
4. No painel do cliente, cadastre a loja e instale o script. Confira o último sinal e armazene o token gerado como segredo no backend. Rotacionar substitui a credencial imediatamente. Use o UUID do rastreador no script e o campo `source` indicado no exemplo do webhook.
5. Para pagamentos, confirme a transação no gateway no backend da loja. Envie BRL em centavos, estado, data confirmada e o ID estável do pedido. Use `GET /v1/connection` autenticado para conferir o vínculo sem criar uma venda. As rotas públicas de telemetria aceitam eventos de navegador da origem cadastrada. O webhook exige credencial distinta e vinculada à loja. A causa de falha aparece depois de um pedido autenticado e rejeitado. Erros de credencial retornam HTTP 401 sem alterar o diagnóstico da loja.

O provisionamento é operado pelo Verdefy. Uma conta nova abre o Resumo vazio enquanto aguarda seu Worker e D1. A configuração atual usa um Worker privado por cliente com service binding e autorização pelo UUID. O portal é compartilhado para login e navegação. O webhook recebe eventos autenticados do backend da loja. Para UmbrellaPag, o backend deve reconsultar a transação na API canônica antes de enviar um pagamento ao Verdefy. [Consulta UmbrellaPag por ID](https://docs.umbrellapag.com/find-by-id-20025745e0)

### Pix direto do Asaas

A aba da loja oferece uma URL individual para Asaas. Use uma conta Asaas dedicada à loja e configure no Worker individual `ASAAS_ENV=sandbox` ou `production`. Cadastre os secrets `ASAAS_API_KEY_<ID>` e `ASAAS_WEBHOOK_TOKEN_<ID>`. O sufixo é o UUID do rastreador sem hífens e em maiúsculas. Use um token de webhook diferente da chave da API. No Asaas, selecione `PAYMENT_CREATED`, `PAYMENT_OVERDUE`, `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED` e `PAYMENT_REFUNDED`. O Worker valida o cabeçalho, persiste uma referência do evento e confirma o pagamento pela API. Esse fluxo recebe somente Pix e usa o ID da cobrança Asaas como ID estável do pedido. Use o mesmo ID no backend se ambos enviarem eventos. O webhook direto deixa a origem sem atribuição quando não existe rastreamento salvo para o pedido. Para Purchase com consentimento e `event_id` compartilhado, use o fluxo autenticado do backend da loja. O adaptador direto foi testado somente com o Asaas simulado. [Documentação oficial do webhook](https://docs.asaas.com/docs/receive-asaas-events-at-your-webhook-endpoint) e [consulta de cobrança](https://docs.asaas.com/reference/retrieve-a-single-payment)

Em **Notificações**, o cliente pode ativar ou remover o dispositivo. Configure `VAPID_PUBLIC_KEY` e, como secret do Worker individual, `WEB_PUSH_VAPID` com `subject`, `publicKey` e `privateKey` próprios. O cron recupera itens que ficaram na fila. O push distingue Pix gerado de venda aprovada. A aceitação pelo serviço de push e a exibição no aparelho são sinais distintos.

O item **Notificações** do menu do portal é criado por `dist/customer-panel.js`, porque `/conta` é a SPA do painel e a página de notificações é servida pelo Worker em `/conta/notificacoes`. O botão usa as classes `nav-icon`/`nav-text` (mesmo visual dos itens nativos), navega com `location.assign` e não troca de view do `app.js`. As páginas servidas pelo Worker (`/conta/notificacoes`, `/conta/perfil`, `/conta/lojas`, `/conta/meta`, `/conta/utms`) recebem o mesmo link pelo menu de `services/customer-auth/dashboard.js`. Ao alterar `customer-panel.js`, suba a versão em `services/customer-auth/panel.js` (`customer-panel.js?v=`), porque o asset fica em cache no navegador.

### Instalações compartilhadas

Nem toda conta usa um Worker individual. Quando o cliente é atendido por `verdefy-customer-shared`, o código de `services/customer-installation` roda dentro do Durable Object `CustomerSpace` daquele cliente, com SQLite própria (`ctx.storage.sql`) no lugar do D1. O mesmo Worker atende as rotas `/private/*` e as rotas públicas `/r/<handle>` e encaminha ao espaço do dono. Consequência prática: **alterar `services/customer-installation` ou `services/sales` só chega a essas contas depois de republicar `verdefy-customer-shared`** (`npm exec -- wrangler deploy --config services/customer-shared/wrangler.jsonc`). O secret `WEB_PUSH_VAPID`, a variável `VAPID_PUBLIC_KEY` e `PORTAL_ORIGIN` são preservados na publicação; confira a versão em 100% e as tabelas `push_devices`/`push_outbox`/`push_test_log` criadas por `initPush` na primeira chamada. Em 08/12/2026 essa defasagem apareceu como erro 400 "Assinatura de notificações inválida." ao marcar o aparelho de teste: o portal já enviava `test-device`, mas o bundle compartilhado era anterior a essa ação e caía na validação de `subscribe`. Não diagnostique esse erro pelo D1 do cliente — em espaço compartilhado os aparelhos ficam na SQLite do Durable Object.

### Permissão do navegador e estado real

O navegador só abre o pedido de permissão uma vez por origem. Depois de bloqueado, `Notification.requestPermission()` responde `denied` na hora, sem janela: o `subscribe` nunca acontece, nada entra em `push_devices` e nenhum aviso chega, mesmo a página parecendo pronta. A página mostra o motivo e o caminho de correção (cadeado ao lado do endereço, permitir notificações, recarregar) em vez de dizer que está tudo certo.

Ao abrir a página, o estado vem do servidor: com o id do aparelho guardado em `localStorage` (`verdefy:push:<handle>`), a página consulta a ação `test-device` e só escreve "Notificações ativas neste dispositivo." quando o aparelho existe de fato na instalação. Limpar os dados do site no navegador não apaga o aparelho do banco, então o texto nunca é deduzido do `localStorage`.

O CSS da página é servido em `/assets/customer-notifications.css` e entra pelo `<head>`. O CSP do painel é `style-src 'self'`, então `<style>` e `style="..."` são bloqueados; sem folha própria, o `input[type=checkbox]` herdava o padding do painel e virava uma caixa larga. Para conferir: `GET /assets/customer-notifications.css` responde 200 com `text/css`.

### Valor do teste em reais

O campo `data-test-amount` é dinheiro em reais, e não centavos, e usa **máscara de moeda** (`maskReais` em `services/customer-auth/notifications.js`): só dígitos entram, pela direita, e a vírgula aparece sozinha — `1` vira `0,01`, `11` vira `0,11`, `111` vira `1,11`, e o teto é `100.000,00`. Colar `R$ 25,50`, `1.234,56` ou `50` também é normalizado (o campo mostra `25,50`, `1.234,56`, `50,00`). Como o campo nunca fica com um valor quebrado, o envio sempre leva centavos inteiros (1 a 10000000) e o servidor valida essa faixa. `parseReais` continua lendo texto livre para o envio, caso o valor chegue sem passar pela máscara.

Armadilha que já quebrou o recurso em 08/12/2026: o script do navegador é um template literal dentro do módulo, e **escape de regex se perde ali**. `/[^\d.,]/g` chegava ao navegador como `/[^d.,]/g`, apagava os dígitos, zerava qualquer valor e a página respondia "Informe um valor de teste." com o campo preenchido. Escreva as classes com `[0-9]` e `[.]` (sem barra invertida) e mantenha o teste `tests/push-test-mode.test.js`, que executa o asset publicado em um DOM falso e confere a máscara (`1`→`0,01`, `111`→`1,11`, teto `100.000,00`), o envio em centavos (`1.234,56`→123456) e a recusa de vazio/`0`/`100.000,01`. O `<script>` da página é versionado (`/assets/customer-notifications.js?v=3`) para o navegador não reaproveitar o asset em cache.

### Notificação de teste (temporária)

A mesma aba tem um bloco de teste para conferir a entrega real do push no aparelho. Ele só alcança aparelhos marcados como teste (`push_devices.test_device=1`), envia o título com o prefixo `[TESTE]` aplicado pelo servidor e o corpo `R$ 0,00 · simulação, sem venda real`, e não registra venda: nada entra em `verdefy_sales`, `verdefy_pix_orders` ou no CAPI, e os totais do painel não mudam. Cada envio usa a chave `test:<uuid>` na fila, então não substitui nem deduplica um aviso real de pedido. O servidor limita cinco envios por minuto por instalação, aceita valores inteiros em centavos entre R$ 0,01 e R$ 100.000,00 e ignora qualquer título ou corpo enviado pelo cliente. Remover o modo de teste significa reverter o bloco `data-push-test` e os títulos `[TESTE]` em `services/customer-auth/notifications.js`, as ações `test` e `test-device` em `services/customer-installation/push.js`, `testNotice` e `queueTestPush` em `services/sales/push.js`, a coluna `test_device` e a tabela `push_test_log` em `services/sales/push-storage.js` e o arquivo `tests/push-test-mode.test.js`. O rótulo `[TESTE]` não é opcional enquanto o recurso existir. A folha `/assets/customer-notifications.css` (marcação `vf-push`) e o parâmetro opcional `stylesheet` de `render` em `services/customer-auth/worker.js`/`dashboard.js` também podem ser removidos nessa reversão.

## Autenticação fora do ar

O portal não guarda senhas: cadastro, login e sessão vêm do Supabase Auth configurado em `AUTH_URL` e `AUTH_PUBLISHABLE_KEY` no Worker `verdefy-auth`. Quando esse projeto fica inacessível, o formulário responde mensagens de dado inválido, porque qualquer resposta não bem-sucedida do provedor cai na mesma página de erro.

1. Confirme o `AUTH_URL` vigente com `node node_modules/wrangler/bin/wrangler.js versions view <versão> --name verdefy-auth --json` (bindings `AUTH_URL`, `CUSTOMER_ORIGIN`, `AUTH_EMAIL_DELIVERY`). Não confie no arquivo local: `keep_vars` mantém os valores publicados.
2. Teste o host do projeto fora da máquina local, porque o cache do Windows pode esconder a falha: consulta DNS sobre HTTPS em `https://cloudflare-dns.com/dns-query?name=<ref>.supabase.co&type=A` e `https://dns.google/resolve?name=<ref>.supabase.co&type=A`. `Status: 3` significa nome inexistente.
3. O plano Free da Supabase pausa projetos com baixa atividade por sete dias, e o projeto pausado deixa de responder no endereço original. O sintoma no portal é "Não foi possível concluir o cadastro" no cadastro e "Confira o e-mail, a senha e a confirmação da conta" no login; `GET /login` continua 200 e `POST /login` devolve 401, o que mostra que o Worker está no ar e o provedor é que falha.
4. Correção: Dashboard da Supabase, organização dona do projeto, projeto pausado, **Resume project**. O projeto volta com os mesmos dados e o mesmo `ref`, então nenhum deploy e nenhuma troca de variável são necessários. A janela de restauração é de um ano. Se o projeto tiver sido excluído, crie outro e publique `AUTH_URL` e `AUTH_PUBLISHABLE_KEY` no Worker `verdefy-auth`.
5. Prevenção: projeto em plano pago não pausa. No plano Free, uma visita ao Dashboard ou algumas consultas por dia mantêm a atividade.

Sem sessão, `/r/<slug>` continua servindo a página pública da instalação; o que para é só a área autenticada.

## Meta por instalação

O painel da Meta mostrou o app Verdefy em desenvolvimento, publicação desabilitada, camada Marketing API com acesso limitado e `ads_read`, `ads_management` e `business_management` prontas para teste. Para atender contas externas, o responsável deve completar os requisitos da tela Publicar, cadastrar a URL pública da política de privacidade, concluir o fluxo Provedor de Tecnologia quando exigido no painel da Meta e solicitar em Permissões e recursos o acesso avançado necessário e a camada Full Access. Depois de aprovado, deve publicar o app e conferir a autorização externa. [Documentação oficial da Meta](https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started/authorization)

Configure o callback exato `https://DOMINIO_DO_PORTAL/conta/meta/callback` na configuração de Login do Facebook para Empresas. Configure `META_APP_ID`, `META_LOGIN_CONFIG_ID`, os secrets `META_APP_SECRET` e `META_TOKEN_ENCRYPTION_KEY` no Worker individual. Use chave aleatória de 32 bytes em hex exclusiva para a instalação. Deixe logs de invocação e traces desligados nas rotas OAuth. O fluxo consome o estado uma única vez, vinculado à sessão, e criptografa o token com AES-GCM.

Selecionar conta e pixel exige leitura dos ativos concedidos. Verificar acesso ao Pixel consulta a Meta, sem enviar evento. Ativar o destino exige confirmação no painel e vale a partir do corte. O checkout deve enviar no webhook o mesmo `eventId` usado pelo Pixel do navegador no evento Purchase e informar `tracking.metaConsent: true` quando elegível. O status de entrega da Meta se refere à resposta do provedor. O desligamento no portal remove o token local, pausa destinos e cancela pendências do cliente. O consentimento do app permanece gerenciável no Facebook. [Deduplicação com a Meta](https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events)

Para editar campanhas, configure `META_CAMPAIGN_WRITES=true` somente em instalações aprovadas para edição. O servidor relê `ads_management`, o vínculo da conta e o valor anterior e grava a auditoria com o UUID do cliente. Edição de orçamento preserva a modalidade existente. A UI mostra IDs UTM exatos e sinaliza origem desconhecida quando não há um ID válido. O líquido confirmado nunca sofre novo desconto. Se houver taxa cadastrada para cada pagamento sem líquido real, o total aparece como estimado. Quando falta a taxa, o líquido consolidado aparece indisponível.

## Migração da GOKOCO e rollback

1. Identifique a conta titular real do portal. Provisione seu Worker e D1. Faça backup do D1 de origem fora do Git, mantendo registros por `source` e `order_id`. Prepare a associação em `customer_stores` com `source=gokoco` e o mesmo identificador do rastreador. Cadastre origens exatas já autorizadas.
2. Importe o histórico somente para o D1 individual por snapshot e conciliação de IDs. Não passe o histórico pela fila ativa de push ou CAPI. Compare contagens, valores, estados e UTMs com o D1 de origem. Mantenha original e novo em paralelo para leitura.
3. Prepare o novo destino do backend com credencial individual. Valide o binding e a conexão sem pedido novo. Coordene troca da rota com o operador, usando um corte explícito para push e Meta. Compare a próxima venda legítima, a aceitação do serviço de push e a exibição no aparelho, e o Purchase no Gerenciador de Eventos. A aceitação pelo serviço não garante exibição no aparelho.
4. Em regressão, pause primeiro o destino e o consumo da fila no cliente, e retorne o backend ao binding `verdefy` e à credencial anterior. Mantenha os bancos durante a reconciliação. Para regressão do push da operação, a versão anterior no unificado é `90f21fa0-abd9-4489-8c0e-f186ce564422`. Ela preserva a correção do Resumo e a drenagem por cron. Para regressão do Resumo, a versão anterior à correção é `fd9a4c1c-eb28-4b1d-b353-6e7943941f58`. Um rollback de Worker não reverte dados.

Em 20/11/2026, foi criado o D1 exclusivo `verdefy-customer-gokoco` e cadastrada a loja com a origem e o identificador do rastreador existentes. A cópia de preparação registrou 504 pagamentos e 29 registros Pix. Contagens, valores e UTMs conferiram com o D1 original no recorte. Foram copiadas seis regras de gateway utilizadas pela loja. A cópia contém os campos de venda necessários ao painel e não reemite histórico para CAPI ou push. O fluxo real da GOKOCO continuou pelo Worker unificado. Antes do corte, vincule o D1 ao UUID titular autenticado, concilie os eventos posteriores ao recorte e valide o novo destino.

## Validação

Prévia no Chrome em 390 × 844 e 1280 × 900. Teste no Workerd com dois Workers privados e dois D1 locais confirmou o isolamento, credencial revogada, Pix, pagamento e reenvio. Testes da Meta usaram provedor simulado para OAuth, conta e Pixel, Purchase idempotente, leitura e edição auditada. Testes de push enviaram os dois tipos de aviso ao serviço simulado. Os registros reais do unificado mostraram aceitação de Pix gerado e venda aprovada pelo provedor. A exibição no aparelho do titular permanece pendente de confirmação.
