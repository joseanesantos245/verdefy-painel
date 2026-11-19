# Preparação da troca Utmify → Verdefy — 07/11/2026

## Resultado real
Loja ativa: https://gokoco-tiktok.loja-oficial.workers.dev. O diagnóstico privado autenticado confirmou seis verificações: login, banco, credencial Verdefy, origem gokoco, segredo da rotina automática e destino correto da rotina. Gateway configurado: masterfy. Não houve rotação de credencial. O problema de comunicação entre Workers foi corrigido com service bindings, mantendo a autenticação por token/segredo. Referência oficial: https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/http/.

A conexão OAuth do painel listou Conta Escova 1 e Pixel Escova Secadora 1542362403143695. O rastreador preservou seu ID 98988e4c-9c44-4d29-afea-9759b20d8604, agora com domínio principal Worker e alias exato https://gokoco-tiktok.pages.dev. Script público responde 200. APIs privadas do painel, loja e recebedor respondem 401 sem sessão; login do painel responde 200. Os 20 Secrets da loja foram preservados.

## Publicações verificadas
- Loja: commit aca823afbc42c6a6bb3399b45a506e4ad0aba8d0, Workers Build 3e1969d2-f974-49f8-b43c-6e7cff277e09 concluído com sucesso; versão 1542300d-79a7-49cb-8c3f-de6e24767958 ativa 100%.
- Reconciliador: 375cffd0-6ce8-4d44-adba-fdfb95f84180, agendamento por minuto e binding STORE para loja atual.
- Recebedor: 1ce34144-91d8-47e6-bec1-77df638bb22d.
- Meta: 84be2f33-c3fe-4ead-9228-9a2c0bfd6778, ativo 100%, somente serviço interno.
- Painel Pages: 1daefbb3.

## Implementado nesta etapa
Modo explícito verdefy sem fallback para Utmify/Meta direto. Cobertura principal/tl/video: UTMs e IDs reais de itens, captura de navegador, eventos estáveis e espelho independente de Pix/pagamentos/expiração/estorno. Video reconfirma pagamento no gateway; não reconstrói cobrança inexistente. Diagnóstico privado somente leitura, sem carregar pedidos ou executar filas. Token tolera espaços externos/prefixo Bearer sem alterar o segredo.

Rastreador aceita somente origens exatas cadastradas, acompanha navegação SPA e rotas de pagamento, nunca cria Purchase do navegador. Fila CAPI processa até dez eventos, até três concorrentes, com lease e retry limitado apenas para recusa transitória estruturada. Resposta incerta não é reenviada automaticamente. Push recupera lease vencido como incerto e não repete cegamente. Interface mostra problemas na fila.

## Validação
84 testes centrais + 9 integração + check de 45 scripts; 65 testes selecionados da loja passaram. Build completo, multisite, performance-assets, dry-run e prévia privada com provedores simulados passaram. Diagnóstico de produção conferido no Chrome após login do proprietário. Nenhum Pix, contato, evento Meta ou alteração de anúncio criado para teste.

Backup D1 antes da migração: C:/Users/welli/Downloads/verdefy-backups/central-pre-integracao-20261107-175604.sql. Migrações são aditivas. A tabela push_outbox ganhou lease_until: NÃO voltar a receiver antigo com INSERT VALUES sem lista explícita de colunas. Rollback operacional é pausar envio central, restaurar destino Utmify e coordenar emissor; preservar banco e credenciais.

## Estado final e pendências reais
Utmify segue sendo o emissor atual; destino central enabled=0/cutoff=0, fila e tentativas Meta vazias. D1: 500 recebimentos pagos/estornos históricos, 14 registros Pix ao fim da verificação (antes eram 13; tráfego/rotina normal, nenhum Pix gerado pelo agente). Não afirmar corte concluído ou Purchase entregue à Meta.

Próxima etapa é a troca coordenada, com decisão explícita do proprietário: interromper Purchase da Utmify para a oferta, selecionar PURCHASE_DELIVERY_MODE=verdefy na loja e ativar destino central para eventos novos com horário de corte. Nenhum histórico deve ser reenviado. Depois, acompanhar pagamento legítimo confirmado pelo gateway: identidade/valor/UTMs no Verdefy, push e resposta de aceitação da Meta; conferir também no Gerenciador de Eventos. Só então retirar Utmify definitivamente. Manter possibilidade de rollback.

Limites ainda existentes: SDK nativo Meta permanece responsável por PV/IC nas ofertas atuais; CAPI_BROWSER_EVENTS não definido evita duplicação. Script único Verdefy ainda não substitui sozinho todo SDK Meta das ofertas. Retry Vídeo é limitado a registros recentes de 48h; webhook imediato continua válido. Reconciliação completa de histórico por ID e todos os gateways/cartão não homologados com compra real. Taxas e ROI preservados (7,99% + R$1,49; Meta12%; ROI lucro/(gasto+imposto)); divergem da configuração Utmify auditada. PTAX atual é aplicada ao período, não câmbio histórico diário. Dependências antigas da loja têm avisos de segurança preexistentes, sem atualização forçada nesta etapa. Antigo Pages não foi homologado integralmente como fallback do checkout.

Final follow-up: documentation/test-label commit a25cda808c50165c149e335f288b72df9a4b7491 also built successfully (78b79f1b-8703-467d-92b2-7a61aac20383); runtime3f683912-07e1-4044-a9aa-f9016ecdf60f active100%. No functional changes after authenticated six-check verification. Cutover approval requested; pending, no sender switch performed.


## Corte autorizado e aplicado - 07/11/2026
O proprietario autorizou explicitamente trocar o emissor Purchase para Verdefy, apenas pagamentos novos. Configuracao do Worker alterada sem deploy de codigo: PURCHASE_DELIVERY_MODE=verdefy; PURCHASE_MIGRATION_AT=2026-11-07T21:24:18.515Z (18:24:18 America/Fortaleza). Secrets20 e37bindings preservados. Versao e6592636-543b-4a24-ab31-6a35724986e4 ativa100%.

Destino central do rastreador98988e4c-9c44-4d29-afea-9759b20d8604, conta1966409300708807, Pixel1542362403143695 ativado enabled1 com cutoff1794086658515. Ativacao concluiu pelo conectorCloudflare apos travamento da confirmacao no navegador; destino e saude OAuth conferidos antes. Navegador novo confirmou Pixel ativo e diagnostico privado com seis verificacoes positivas/Envio atual:verdefy. Nenhuma chave regenerada ou historico reenviado. Utmify deixou de ser o destino de pagamentos da loja; credenciais e scripts antigos preservados para rollback. PV/IC nativos Meta permanecem.

Consulta apos ativacao: zero pagamentos no D1 desde o corte, filaMeta0/tentativas0. Portanto nao houve recibo no intervalo de configuracao a recuperar e NAO se afirma Purchase aceito pela Meta. Proxima compra legitima confirmada no gateway deve ser acompanhada no Verdefy, push e Meta. Nao gerar cobranca/evento ficticio para provar isso. Cancelar assinatura/remover scriptsUtmify definitivamente ainda nao foi feito.

Rollback: pausar primeiro destino central no painel, confirmar cancelamento das pendencias ainda nao enviadas, depois restaurar PURCHASE_DELIVERY_MODE=utmify. Nao reenviar historico nem eventos uncertain/accepted sem revisao individual. A configuracao usa keep_vars=true para preservar modo/corte em deploys futuros. Evidencias fora doGit: verdefy-envio-central-ativo.png e verdefy-loja-emissor-ativo.png.


## Rechecagem apos corte - 07/11/2026
Verificacao solicitada pelo proprietario para concluir integracoes existentes de pagamentos legitimos. Loja permanece PURCHASE_DELIVERY_MODE=verdefy,20Secrets e bindings privados preservados; destinoMetaenabled1 com cutoff1794086658515. SaudeOAuthconnectedtrue, expiracao2027-01-02. Recebedor registrou2Pix apos o corte, ambos com o tracker correto; nenhuma venda paga recebida apos o corte. Push:5registros accepted no total, o que prova aceitacao pelo servico de push, nao entrega/exibicao garantida no aparelho. Fila e tentativasCAPI vazias; ausencia de Purchase nao significa falha enquanto nao houver pagamento confirmado recebido.

Reexecutados84testes centrais+9integracao+65loja (158) e check45scripts, todos passaram. GETprincipal/pagamento/tl/video200 com loader; script200 com ID/receiver/utm_id corretos; APIs privadasloja/receiver/painel401 semsessao. Nenhuma alteracao de configuracao/codigo/deploy necessaria nesta rechecagem; nenhum evento/cobranca/contato/anuncio gerado. O fluxo de taxa alfandegaria simulada nao foi integrado nem ampliado.

Pendente: compra legitima apos corte para verificar pagamento canonicogateway, valor/UTMs do recibo, aprovacao/push e resposta realMeta. Nao afirmar homologacao total, integracao universal de gateways/checkout, produto multiusuario, SDKunico ou cancelamentoUtmify; limites do relatorio permanecem. Nao reemitir historico para preencher fila de teste.
