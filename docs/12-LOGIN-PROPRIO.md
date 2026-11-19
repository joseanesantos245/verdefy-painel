# Login próprio do Verdefy

Ativado em 2026-11-03 por solicitação do proprietário. O acesso humano passou da tela Cloudflare Access para /login, com e-mail e senha no próprio painel.

## Configuração

- Pages verdefy-painel: ADMIN_EMAIL existente e ADMIN_PASSWORD como segredo Cloudflare. Não registrar a senha em documentação, código, logs, commits ou capturas.
- SESSION_SIGNING_KEY: chave aleatória independente da senha, como segredo no Pages e no Worker verdefy-meta. A senha do usuário não foi compartilhada com o conector.
- Conector usa CENTRAL_ADMIN_EMAIL para validar o mesmo administrador. Alterar o e-mail no Pages exige alinhar esse valor no conector.

## Proteção

Sessão vf1 assinada HMAC-SHA256 com chave aleatória de 48 bytes. Validação de assinatura, versão, administrador e validade de 12 horas. Cookie host-only, HttpOnly, Secure, SameSite=Lax (necessário para retorno OAuth da Meta). A senha não é chave de assinatura da sessão.

APIs e assets privados continuam validados no servidor; conector Meta valida a assinatura novamente. Requisições POST de configuração exigem origem e conteúdo válidos. Login tem limite de corpo 2 KB, comparação criptográfica e limite de 10 tentativas por IP a cada 15 minutos, usando hash do IP no D1.

/login é público e não exibe dados do painel. /logout limpa o cookie e redireciona para /login. API sem sessão retorna401; HTML privado sem sessão redireciona para /login.

## Cloudflare Access

Aplicação existente b1d7e381-8815-4078-a66e-e3685ca8087c mantida. Política adicional bcfbdee3-04e8-447b-b3dc-6827c08a474b, Login proprio Verdefy - autenticacao no servidor, decision bypass, retira o intersticial do Access. Foi aplicada somente depois de testar login e conector no deployment alternativo. A autenticação da aplicação é obrigatória no backend.

A política allow anterior continua registrada para recuperação. Para voltar ao Access, remover/restringir a política bypass e publicar a configuração/código adequados em janela controlada. Não retirar autenticação do backend.

## Manutenção

Alterar ADMIN_PASSWORD em Pages / Settings / Variables and Secrets / Production e publicar novamente. Para invalidar todas as sessões já emitidas, gerar uma nova SESSION_SIGNING_KEY e cadastrar o mesmo valor no Pages e no conector, sem divulgá-lo. Rotação de senha não revoga automaticamente sessões ainda válidas.

## Verificação real

Deployment https://b62924ae.verdefy-painel.pages.dev. Worker Meta71c4b5c2-7dfb-47a9-a207-b50a38dfd4a1.

22 testes centrais,9 de integração e check passaram. Validado no deployment alternativo e no domínio principal: login200, API sem sessão401, login correto303, API autenticada200 e status Meta200/conectado. Saída /logout redireciona303 para /login e limpa sessão. Entrada pelo navegador também abriu o painel. Nenhuma senha ou cookie de sessão registrado como evidência.
