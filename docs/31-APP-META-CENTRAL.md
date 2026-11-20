# Configuração única do app Meta

O serviço privado `verdefy-meta-app` concentra META_APP_ID, META_LOGIN_CONFIG_ID e o secret META_APP_SECRET. O callback é fixo: `https://verdefy-auth.loja-oficial.workers.dev/conta/meta/callback`. O secret do app nunca é devolvido ao portal nem copiado para os Workers de clientes.

Cada Worker individual usa o service binding META_APP. Ele gera e consome o próprio estado OAuth, vinculado à sessão do cliente. Somente depois dessa validação solicita ao serviço central a troca do código por token. O token do cliente é criptografado com a chave AES-GCM individual e salvo exclusivamente no D1 da instalação.

O serviço não tem hostname público nem URLs de prévia. Exige origem interna e UUID do cliente nas chamadas privadas, limita a leitura do corpo, fixa domínio Graph e callback e não repassa mensagens de erro do provedor que possam conter segredos. Logs de invocação e traces permanecem desativados. A configuração local antiga continua suportada para instalações independentes anteriores; as novas instalações recebem o binding privado, sem exigir cadastro manual de app por cliente.

## Validação

19 testes, três testes de integração e quatro dry-runs passaram. Os novos testes cobrem duas instalações com uma só configuração de app, isolamento de estados e tokens, rejeição de replay e de estado de outro cliente, callback fixo e ausência do secret nas respostas. O teste Workerd usa service binding real entre três Workers locais e dois D1. A API Meta foi simulada; isso não comprova aprovação externa nem autorização real de cliente.

## Ordem de publicação

Publicar primeiro `services/meta-app/wrangler.jsonc`, conferindo hostname público desligado. Cadastrar META_APP_SECRET somente como secret desse serviço, após acesso autorizado ao app Verdefy. Preservar o app e os callbacks da operação oficial ao acrescentar o callback de clientes.

Publicar os Workers individuais com o binding META_APP, preservando seus bancos e secrets. Publicar o provisionador por `npm run deploy:provisioner`, que preserva seus service bindings e secrets. A credencial CF_API_TOKEN desse serviço continua sendo necessária para criar novas instalações.

## Aprovação da Meta

`configured:true` indica que a configuração técnica existe; não indica aprovação do app pela Meta. O responsável deve consultar Publicar e Permissões e recursos no app, concluir os requisitos reais e solicitar o acesso necessário para usuários externos. Não adicionar cada cliente como testador para simular prontidão pública. Não inventar verificação empresarial, política publicada ou aprovação já concedida.

Na conferência desta alteração, o navegador usava Wyara Sammira e a Meta solicitou nova entrada com senha. A tentativa de abrir o app redirecionava para a página inicial. O histórico identifica Welliton como o perfil usado na configuração anterior. O login correto permanece necessário para consultar ou modificar o app na Meta; nenhuma aprovação foi declarada.


## Reutilização da configuração existente

O serviço privado agora pode encaminhar a troca OAuth ao Worker oficial por PLATFORM_META_APP. A aplicação oficial usa exclusivamente seu app ID, configuração de login e secret já cadastrados na Cloudflare. Não lê nem reutiliza o token Facebook do administrador ou seu banco de dados para clientes.

O OAuth de clientes utiliza o callback já registrado do app no domínio oficial. Um prefixo reservado no estado diferencia esse fluxo e encaminha a resposta somente ao callback fixo do portal. O estado aleatório permanece vinculado à sessão e ao D1 do cliente, é consumido uma vez e não substitui a conexão administrativa. Isso elimina a necessidade de copiar o secret ou cadastrar outro app/callback para testar o fluxo existente.

A conexão é iniciada diretamente pelo botão de Integrações. A Meta continua responsável por consentimento e eventual aprovação para usuários externos. Acesso funcionando com o administrador não prova acesso público; o teste real com Facebook externo ainda é obrigatório.
