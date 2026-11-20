# App Meta para clientes

A entrada unificada aceita chamadas de app apenas pelo origin interno `https://meta-app.internal` e por um service binding privado. Ela usa somente app ID, configuração de login e secret já cadastrados na Cloudflare. O módulo não consulta o D1 nem a conexão Facebook administrativa.

O callback registrado permanece `/api/meta/callback`. Estados com o prefixo reservado `vfy_customer_` e 64 caracteres hexadecimais são encaminhados exclusivamente para `https://verdefy-auth.loja-oficial.workers.dev/conta/meta/callback`. O portal e a instalação individual validam o nonce, o usuário e a sessão, com consumo único. Callbacks administrativos continuam no caminho anterior. Não há destino de redirecionamento fornecido pelo navegador.

Os testes cobrem o contrato privado, o callback fixo, ausência do secret nas respostas, falhas sem exposição de dados e preservação de callbacks administrativos. Os testes de recepção, deduplicação e atualização de vendas continuam obrigatórios. Nenhuma compra, anúncio ou envio é usado como demonstração em produção.

Logs de invocação e traces foram desativados para evitar registrar detalhes de OAuth. A consulta e os logs explícitos não sensíveis permanecem disponíveis. Rollback anterior à alteração: `7b1d30ba-3b50-462e-a1be-1e151d1e2d9a`.
