# Desempenho do painel — 07/11/2026

Publicado: Pages `056c6a0c`; Meta Worker `fdc7e1ed-8fdf-44c4-a06d-5b8c1f79f3a5`.

## Carregamento
- O navegador inicia vendas, resumo Meta, catálogo e status em paralelo. Vendas não filtradas por BM/conta/campanha vêm diretamente do D1, sem Meta nem câmbio. Filtros Meta continuam exigindo autorização e atribuição exata.
- Receita, líquido, taxas e contagens podem aparecer antes de gastos/ROI/lucro. Valores sem fonte usam travessão. Erro Meta não apaga vendas disponíveis nem inventa gasto zero.
- Lucro por horário é consulta separada, apenas quando selecionado. Suas vendas são alinhadas ao mesmo snapshot exibido no resumo, preservando os gastos horários reais.
- Leituras D1 concorrentes; criação de tabelas só no caminho de tabela ausente, sem escritas de schema a cada leitura.
- AbortController e versão de consulta impedem resposta antiga de substituir filtros novos. Layout/editor e fórmulas preservados.

## Consulta Meta reutilizável
Cache de leitura no servidor por até60 segundos para contas/BMs/campanhas/Insights/horário. Autenticação e conexão atual verificadas antes do cache; chave inclui hash da credencial atual, usuário, versão Graph e parâmetros exatos. Troca de conexão não usa dados do perfil anterior. Erros não são armazenados. Limite de corpo2.000.000 caracteres.

Usa namespace separado `caches.open`, não o cache de fetch/CDN. Respostas privadas continuam `no-store`; nenhum dado privado novo é persistido no navegador. Cache é local ao datacenter e pode não existir em outra região. Referência: https://developers.cloudflare.com/workers/reference/how-the-cache-works/.

O horário real da consulta aparece junto de Atualizar. Quando reaproveitado, indica consulta anterior. Atualizar força nova consulta Meta; o restante da consulta usa os metadados recém-obtidos.

## Verificação real
Chrome autenticado, chamadas de rede medidas após recarregar:
- Antes: catálogo3.243ms seguido de resumo4.891ms; cerca8,1s até os valores.
- Final, primeira leitura: vendas215ms; resumoMeta3.457ms; horário separado2.118ms.
- Final, reabertura: vendas216ms; resumoMeta811ms; horário separado727ms.
- Atualizar manual removeu indicação de consulta anterior e avançou o horário Meta de13:13:09 para13:13:48.
São amostras desta sessão/rede, não promessa para todas as redes ou primeira consulta Meta.

77 testes centrais,9 de integração e check45scripts passaram. Prévia isolada validou API lenta, falhaMeta mantendo receita, mobile390x844 e gráfico tardio. Login200; dashboard sales/hourly e sessão401 sem autenticação. Evidência `verdefy-carregamento-rapido.jpg` na pasta de visualizações, fora do repositório. Prévia encerrada.

Loja, recebedor, segredos, anúncios e CAPI não foram alterados. Nenhuma cobrança, evento Meta ou notificação fictícia foi gerada. Utmify permanece preservada; esta entrega não altera o estado do corte CAPI.


## Abertura visual — 08/11/2026

Pages a05f12e9 inclui pré-carregamento com a marca SVG local. O CSS de abertura entra no começo do head; theme-init aplica app-booting antes da montagem. boot.js escuta verdefy:boot-ready, disparado após o funil e o dashboard receberem a primeira resposta (inclusive a fase rápida de vendas) ou após erro tratado. O painel então aparece com fade curto, enquanto consultas adicionais seguem normalmente. Atualizações de dados dentro da página não reabrem a cobertura.

A barra é indeterminada, sem porcentagem inventada. Abertura adapta ao tema e ao celular e respeita prefers-reduced-motion. Após6s informa demora; o timeout independente de15s em theme-init remove cobertura mesmo sem o módulo principal. JavaScript desativado não adiciona app-booting. Nenhum cache financeiro, controle de autenticação ou fórmula mudou. Rollback visual: Pages f732fc4f.

Verificação isolada com respostas pausadas, respostas com erro, escape15s e viewport390x844; interceptações/viewport restaurados. Produção com sessão confirmou cobertura e retorno ao Resumo; APIs permanecem401 semsessão.


## Retomar a tela aberta — 09/11/2026

A publicação c65b892e restaura a seção e suas abas ao recarregar, em vez de reiniciar no Resumo. A cobertura de abertura só é liberada pela consulta da própria tela Campanhas quando essa é a seção restaurada. Ver [guia25](25-NAVEGACAO-AO-RECARREGAR.md) para contexto, limites e verificação.
