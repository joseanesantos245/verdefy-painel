# Verdefy — material para publicação e revisão da Meta

Minuta para revisão pelo operador. Completar a identificação do responsável, o canal público de atendimento, os prazos de retenção e o procedimento de exclusão integral antes da publicação.

## Texto para a página de privacidade

O Verdefy reúne informações de vendas e publicidade no painel de cada cliente. Usamos o nome e o e-mail de cadastro para identificar sua conta. Quando você conecta uma loja, o painel usa informações de pedidos, valores, produtos e atribuição para apresentar os resultados de vendas.

Ao escolher **Adicionar perfil**, você entra no Facebook e decide quais acessos concede ao Verdefy. A senha é informada diretamente ao Facebook. O Verdefy usa a autorização para consultar os ativos disponíveis para o perfil, como empresas, contas de anúncios, campanhas e métricas, e apresentar os resultados no seu painel. Recursos de gerenciamento dependem das permissões concedidas ao perfil e ao aplicativo.

A credencial da integração é armazenada de forma criptografada na instalação do cliente. O portal usa serviços da Cloudflare para executar a aplicação e armazenar os dados da instalação. A autenticação do portal usa o Supabase. A conexão com o Facebook envolve comunicação com a Meta.

## Texto para a página de exclusão

Para remover a conexão do Facebook, entre na sua conta do Verdefy, abra a página de conexão Meta e escolha **Desconectar desta instalação**. Essa ação remove a credencial armazenada e o estado de autorização nessa instalação. Sua conta Verdefy e o histórico de vendas continuam disponíveis.

Para solicitar a exclusão da conta e dos dados associados, o pedido deve identificar a conta pelo e-mail de cadastro e indicar se abrange a integração Meta ou toda a instalação. Senhas, tokens e códigos de autenticação devem permanecer privados.

**Complemento necessário antes de publicar:** inserir o canal que efetivamente recebe o pedido, como o titular acompanha a resposta, o prazo praticado e as regras de retenção aplicáveis, inclusive a cópias de segurança.

## Roteiro para a análise do aplicativo

1. Entrar em uma instalação reservada ao teste e abrir **Integrações → Anúncios → Adicionar perfil**.
2. Mostrar que o login e a escolha dos ativos acontecem na Meta. Ocultar senhas, tokens e parâmetros de retorno na gravação.
3. Retornar ao Verdefy e mostrar as contas disponibilizadas ao perfil. Selecionar uma conta de teste e abrir o relatório de campanhas para demonstrar o uso de leitura de anúncios.
4. Demonstrar a consulta das empresas se o app solicitar acesso a empresas. Se solicitar gerenciamento de anúncios, demonstrar a funcionalidade correspondente com campanha de teste e documentar a finalidade separadamente.
5. Demonstrar a desconexão e verificar que novas consultas exigem autorização. Repetir o teste de entrada com um perfil externo após a liberação pela Meta.

O teste com a UTMify comprovou a reconexão de um perfil à UTMify. A evidência para a revisão do Verdefy deve ser gravada usando o próprio Verdefy.
