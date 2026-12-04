# Verdefy para clientes

> Esta pasta faz parte do repositório único `joseanesantos245/verdefy-painel` (desde 27/11/2026). O repositório `analuiza214/verdefy-customer` não recebe mais alterações. Faça commits e push pelo repositório raiz; publique os Workers do portal com Wrangler a partir desta pasta.

Portal com Supabase Auth e um Worker privado compartilhado para novos clientes. O registro D1 associa cada UUID autenticado a um identificador público aleatório. Uma classe Durable Object com SQLite isola os dados de cada cliente, sem criar scripts ou bancos D1 por cadastro. Instalações anteriores continuam nos bindings existentes. Uma conta nova abre diretamente o próprio Resumo com o nome informado no cadastro. O Worker individual concentra recepção de vendas, rastreador, credenciais, token Meta criptografado e filas.

Use Node 24 e execute `npm ci`, `npm test`, `npm run test:integrations` e `npm run check`. Os testes simulam Supabase, Meta e os eventos de pagamento. A configuração de produção e os segredos ficam na Cloudflare. O arquivo de exemplo da instalação tem placeholders.

[Instalação, serviços e rollback](docs/28-PLATAFORMA-INDEPENDENTE.md)

[Interface oficial, APIs individuais e validação](docs/29-PARIDADE-DO-PAINEL.md)

