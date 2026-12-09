# Dashboards separadas (lojas em dólar, euro e outras moedas)

Separa a operação em dashboards para não misturar números, por exemplo uma loja vendendo em dólar.

## Como funciona

- **Principal** (fixa): mostra tudo o que **não** foi colocado em outra dashboard.
- **Outra dashboard**: tem nome próprio e reúne:
  - **Lojas (vendas)**: integrações (source) cujas vendas e Pix aparecem só nela;
  - **Contas de anúncio (gasto)**: contas da Meta cujo gasto entra só nela;
  - **Pixels do site (funil)**: visitas e checkouts contados só nela.
- Cada item pertence a uma dashboard só. O servidor recusa com 409 uma loja, conta ou pixel que já esteja em outra.
- Ao apagar uma dashboard, os itens dela voltam para a Principal. Nenhuma venda é apagada.
- Na troca pelo cabeçalho, a escolha fica salva no aparelho (`localStorage` `verdefy:board`). No celular, toque no nome da dashboard.

## Moedas

- O recebedor `/v1/sales` aceita qualquer moeda ISO de 3 letras. A venda é gravada com a moeda original e o aviso no celular sai na moeda dela, por exemplo "Venda Aprovada · US$ 19,90". O aviso de "Pix Gerado" continua só em reais.
- Ao ler, valores em outra moeda viram reais pela PTAX de venda do BCB, lida diretamente do BCB ou pela BrasilAPI; o módulo `exchange.js` busca a cotação de cada moeda.
- O pedido guarda `originalAmount`, `originalCurrency`, `exchangeRate` e `exchangeDate`.
- Sem cotação, a venda **fica fora** e entra em `salesConversion.unconverted`: não vira zero e não é somada como se fosse em reais.
- O gasto de contas em USD, EUR ou outra moeda é convertido da mesma forma.
- A Meta (CAPI) recebe o valor na moeda original.

## Onde está

- `dist/modules/boards.js`: tabela `verdefy_boards`, API `/api/boards` (GET lista, POST cria/edita, DELETE apaga) e `boardScope`.
- `dist/_worker.js`: `?board=` em `/api/dashboard`. Recorta vendas, contas e funil. Na tela de campanhas, as vendas vêm da dashboard que contém a conta.
- `dist/modules/stored-sales.js`: recorte por loja e conversão.
- `dist/modules/site-funnel.js`: `boardPixels` `{include}` ou `{exclude}`.
- `dist/boards-ui.js`: seletor e cadastro.
- Testes: `tests/boards.test.js`.
