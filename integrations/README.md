# Referências dos sistemas dependentes

Estas cópias permitem estudar e reproduzir os contratos sem acesso ao histórico do chat. Não são publicadas pelo deploy `dist/`.

| Diretório | Conteúdo | Origem |
| --- | --- | --- |
| meta-reference | Worker, autenticação, campanhas, OAuth, migrações, UI legada e testes | Exemplo genérico do conector Meta |
| store-reference/loja-b-worker.js | Worker canônico completo da loja, incluindo ponte e regras | Exemplo genérico Loja B |
| store-reference/loja-a-worker.js | Worker canônico completo da loja, incluindo ponte e regras | Exemplo genérico Loja A |

O [manifesto](REFERENCE-MANIFEST.json) registra caminho e SHA-256 de cada exemplo. `npm run check` verifica integridade. Nenhum token/chave foi copiado. Identificadores de produtos/domínios são fictícios e precisam ser configurados.

## Como usar

1. Leia o contrato em docs/05 e o roteiro em docs/00.
2. Para modificar produção, trabalhe no repositório canônico correspondente e leia suas instruções. Não editar só o snapshot esperando que mude o serviço publicado.
3. Teste e publique o componente autorizado, com sua configuração real preservada.
4. Depois atualize a referência e manifesto conscientemente, registrando novo commit. Não gerar manifesto novo apenas para esconder uma mudança acidental.

## Conector Meta reproduzível

`npm --prefix integrations/meta-reference test` roda testes locais sem providers reais. A pasta inclui todos os fontes, migrações e assets daquele Worker. O exemplo de configuração está em [meta-worker.example.jsonc](../config/meta-worker.example.jsonc).

Para outra operação, adaptar domínio canônico/callbacks, identidade, bindings, DB, app/login config e segredos; ler docs/02. A versão copiada mantém rotas e recursos legados, inclusive referências Cakto. É necessário decidir conscientemente entre manter o Worker completo ou extrair só a integração central. A aplicação central usa somente as rotas `/api/central-meta/` pelo service binding.

As migrações dependem de um banco novo ou compatível. Não executar novamente SQL desconhecido contra banco existente. Fazer backup antes de migração e não apagar a conexão antiga. Segredos e token cifrado não estão no repositório: precisam ser cadastrados/autorizados na hospedagem.

## Workers de loja

Não são um checkout completo copiado: são referências do backend. Faltam os assets/configuração específicos da loja, que continuam nos repositórios canônicos. Eles têm principal, dois adicionais, preços, domínio e regras próprias. Não publicar como se fossem uma nova loja genérica.

Para instalar só a ponte em outra loja, usar o corpo de centralBridge e seus helpers compatíveis. Depende de `json`, `verifyAccess`, funções de criptografia, `adminRoutes`, tabelas de pedidos/entrega/outbox e configuração própria. A flag CENTRAL_VERIFIED é criada no servidor depois da verificação, nunca recebida do cliente.

Testes completos das lojas ficam nos repositórios de origem, com fixture SQLite e providers simulados. O painel verifica a sintaxe dos snapshots e documenta os contratos; isso não substitui a suite da loja ao modificá-la.

## Sanitização

Nomes, domínios e IDs destes exemplos foram substituídos por dados fictícios. O manifesto verifica as cópias genéricas, sem indicar repositório de cliente. Não usar valores fictícios em produção.
