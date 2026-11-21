# Tracking centralizado Verdefy

## Funil e rastreamento da GOKOCO

O funil do Resumo combina cliques da API da Meta, `PageView` e `InitiateCheckout` do coletor Verdefy e Pix/aprovações enviados pelo backend. Para um recorte Meta, o evento do site precisa trazer o `utm_id` exato da campanha. Eventos sem produto permanecem disponíveis por loja e campanha. A tabela `tracking_pixel_sources` vincula cada rastreador à origem de pedidos para os recortes por loja.

O Worker serve um rastreador autocontido que preserva os parâmetros entre as páginas. A GOKOCO usa o mesmo rastreador nas origens HTTPS autorizadas. A confirmação de pagamento mantém o identificador registrado pelo checkout e o `event_id` existente. A Meta pode confirmar o `Purchase` somente após um pagamento legítimo enviado pelo backend.

Direcao confirmada pelo proprietario em05/11/2026: site instala somente script Verdefy; backend da loja envia pagamentos ao Verdefy com sua credencial propria. Configuracao/destino Meta e segredos ficam exclusivamente na infraestrutura central. Conexao Meta Ads nao implica automaticamente permissao de CAPI; validar ativos e acesso no servidor.

Estado: script captura PageView/UTMs e o recebedor aceita Pix gerado, expirado, pago e estornado (ciclo monotonico source+orderId). CAPI central implementado: fila com estados, retry sem reenvio cego, respostas registradas em capi_attempts, destino salvo/ativado por tracker com cutoff e acao de pausa que cancela pendencias (rollback). Purchase leva event_id da origem (loja usa pix_<orderId>, igual ao do Pixel do navegador) somente em confirmacao do gateway; tracking._browser alimenta fbp/fbc/ip/UA/source_url sem salvar esses dados no D1. Migracao Utmify->central e entrega real Meta ainda nao homologadas: destino pausado, zero eventos reais. Nao ativar destino paralelo nem reenviar historico Meta. Eventos de navegador para CAPI so com CAPI_BROWSER_EVENTS=true. CredencialFB_ACCESS_TOKEN da loja nao e a arquitetura final; nao remover enquanto seu papel e rollback nao estiverem analisados.

Fluxo final desejado: navegador -> coletor publico (origem/pixel/evento validado) -> fila central -> Meta; backend -> recebedor autenticado -> venda persistida + filaPurchase. Eventos browser nunca promovem pagamento. Purchase apenas do backend, event_id estavel; fila por destino, estados pending/accepted/failed/uncertain, sem afirmar atribuicao final por aceitacao. Segredos nao entram no script, respostas de configuracao nem logs.

## Implementacao publicada

Workers: Meta4be1eefd-c477-4bef-8ac0-7a5a1d90a89c; recebedorbecdccfa-3dad-4639-8d0a-cfffcea44f3f; painel5b7fcf68. RPC privado Capi usa a conexao OAuth existente, sem exportar token. Cron de minuto processa ate3 eventos, lease/CAS; timeout ou crash vira uncertain sem repeticao automatica. Eventos expirados nao sao enviados. Payload aceito/rejeitado e limpo, incertezas sao limpas apos7dias.

Tracker publica PageView e InitiateCheckout (automatico em /pagamento ou /checkout, ou window.Verdefy.track('InitiateCheckout')); nunca publica Purchase pelo browser. Sale intake enfileira Purchase somente apos autenticacao/validacao, por tracker configurado e pagamento posterior ao cutoff. Valor em centavos convertidoBRL, event_id estavel source+order_id; matching fbp/fbc. Correcao local remove external_id derivado do pedido; event_id conserva deduplicacao. Nao e garantia de correspondencia/atribuicao Meta.

Integracoes/Pixel consulta Pixels reais da conta autorizada; destino salvo inicialmente em pausa. Ativacao exige confirmacao explicita de outro emissor desativado, relendo conta/Pixel autorizados e definindo cutoff atual. Nenhum historico e reenviado. Existe um destino salvo em pausa e zero envios CAPI reais. Utmify ativa.

39 testes centrais,9 integracao/check, builds/dry-runs passaram. TestesSQLite isolados de idempotencia, corte temporal, estado incerto, origem e ativacao. Previa local conferida. HealthRPC real confirmou connected:true;499 vendas recebidas. Confirmacao de eventos pela Meta ainda nao comprovada, depende de destino autorizado e compra legitima apos corte.

Validacao real final: contaEscova1 retornou PixelEscovaSecadora1542362403143695 peloOAuth central. Vinculo salvo em pausa, script existente preservado. Nenhum tokenMeta da loja foi utilizado por esse caminho; nenhum Purchase enviado pelo Verdefy. Nao declarar envio homologado antes de uma compra legitima apos corte.
