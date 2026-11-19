# Validacao Verdefy — 05/11/2026

Estado: validacao parcial; nao homologado para substituir integralmente a Utmify.

## Evidencias
- 36 testes centrais, 9 testes de integracao, check e 11 testes especificos (adaptador, corte de migracao, diagnostico e reconciliador) passaram nesta verificacao e na etapa imediatamente anterior.
- D1: 38 recebimentos,38 identidades source+order_id distintas, total bruto143621 centavos. Nenhuma duplicacao observada nessa consulta.
- Fonte da loja: consulta da etapa anterior retornou499 pedidos pagos,R$20217,47;37 espelhados e497 com estado Utmify sent. Sao fotografias em momentos diferentes; nao comparar como fechamento contabil sem exportacao no mesmo instante. Cobertura historica parcial comprovada.
- Em04/11, consulta por data registrada de pagamento retornou1 pedido deR$37,94, espelhado;3/R$77,74 da imagem nao reconciliados.
- Token FB_ACCESS_TOKEN presente como secret_text na Cloudflare. Valor nao lido/exportado.
- Diagnostico autenticado no admin consultou Graph v25.0 Pixel1542362403143695 com fields=id. Resultado meta_rejected/codigo100. Isso NAO prova token invalido nem permissao de escrita; requer conferir destino e acesso ao ativo.
- Nenhum Purchase, cobranca, email ou WhatsApp foi enviado para demonstracao.
- Modo da loja permanece auto com UTMIFY_API_TOKEN; Utmify continua o destino de Purchase. Nao houve ativacao de meta nem corte temporal em producao.
- Protecao publicada impede redirecionar para Meta compras com estado Utmify previo, inclusive incerto. Corte temporal disponivel quando configurado; testes isolados.
- gateway_fees vazio. Liquido/lucro nao podem ser homologados sem taxas ou valor liquido real.
- Recebedor atual cobre paid. Pendentes, estornos, taxas de reentrega e historico integral nao estao consolidados; USD permanece moeda nativa sem cambio para lucro BRL.

## Pendencias para homologacao
1. Corrigir/verificar acesso do token ao Pixel certo. Leitura bem-sucedida nao substitui comprovacao posterior de envio.
2. Reconciliar historico por ID, datas e valores, sem reenvio de Purchase historico.
3. Implementar estados pendentes/estornos/reentregas no contrato e fila, preservando idempotencia.
4. Cadastrar taxas reais e regra de cambio explicita antes de comparar lucro com Utmify.
5. Acompanhar uma compra legitima apos corte autorizado, verificar aceitacao Meta e deduplicacao; nao afirmar atribuicao final por mero HTTP200.

Publicacao loja: https://bc4b02f3.gokoco-tiktok.pages.dev. Commit cbfe7db. Diagnostico GET protegido pela autenticacao do admin, nao usa dados de clientes. Evidencia verdefy-validacao-meta.png.
