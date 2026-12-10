# Pixel Verdefy simplificado (ID do Pixel + token da API de Conversões)

Em **Integrações → Pixel Verdefy → Criar Pixel Verdefy** você informa só:

1. o **ID do Pixel do Facebook**;
2. o **token da API de Conversões**, gerado no próprio Pixel (Gerenciador de Eventos → Configurações → API de Conversões → Gerar token);
3. um nome, se quiser. Em branco, o painel usa o nome do Pixel na Meta.

O Verdefy então:

- confere na Meta se o token enxerga esse Pixel. É só uma leitura (`GET /{pixel}?fields=id,name`): nenhum evento é enviado e um token errado é recusado;
- guarda o token **cifrado** (AES-GCM) na tabela `capi_tokens`. A chave `CAPI_TOKEN_KEY` existe só como segredo na Cloudflare, e o token nunca volta para a tela, nem para respostas ou logs;
- cria o Pixel Verdefy com o envio à Meta já ligado (`capi_destinations.account_id='direct'`) e devolve **um script só** para o `<head>` de todas as páginas do site.

## Domínio

Não é preciso digitar o domínio. Os primeiros sites HTTPS que mandarem visitas ficam registrados sozinhos, **até 3 domínios por Pixel** (ex.: `loja.com`, `www.loja.com` e `checkout.loja.com`). Ficam nas tabelas `tracking_pixel_auto` e `tracking_pixel_origins`, e endereços `localhost` não contam. Todas as páginas de um domínio liberado funcionam (`/oferta`, `/checkout`, `/obrigado` e links com UTMs). A partir do 4º domínio, as visitas são recusadas. Os Pixels antigos, com domínio digitado, continuam só com os domínios cadastrados.

## Envio

`drainCapi` envia direto para `graph.facebook.com/{pixel}/events` com o token do Pixel. Os Pixels ligados pelo login da Meta continuam usando a conexão geral (`META_CAPI`).

Em "Trocar token", no cartão do Pixel, você troca o Pixel do Facebook ou o token. Ao excluir o Pixel Verdefy, o token também é apagado.

## Atenção

Se outra ferramenta (ex.: Utmify) ou o backend da loja já envia a compra para o mesmo Pixel do Facebook, desligue o outro envio. Senão a Meta conta a venda duas vezes.

Testes: `tests/quick-pixel.test.js`.
