# Ações diretas e seleção hierárquica Meta

Atualização de 08/11/2026, solicitada pelo proprietário. Publicação Pages: f732fc4f, https://verdefy-painel.pages.dev.

## Comportamento

- A bolinha/chave de campanha, conjunto ou anúncio aplica ACTIVE/PAUSED com um clique, sem diálogo de confirmação. A intenção é capturada no clique; uma leitura recente já no estado desejado não inverte a operação.
- O formulário de orçamento preserva moeda e modalidade originais; “Salvar orçamento” aplica o valor sem segunda revisão. Campanha CBO ou conjunto ABO são editados no nível que já possui orçamento.
- Ações em lote de status executam diretamente; desde 17/12/2026 sem janela, como a chave individual (ver "Chave instantânea"). Orçamento em lote salva o valor por CBO elegível e informa as ABO ignoradas. Até 50 campanhas por operação, mesma moeda, sem aumentar permissões.
- Mantidas sessão/origem, ads_management, validação de vínculo entre IDs, expected, operationId, auditoria e releitura da Meta no servidor. Cliques pendentes duplicados são suprimidos. Falha incerta não é repetida automaticamente; é necessário consultar o estado atual.
- As caixas de seleção das campanhas persistem ao abrir Conjuntos/Anúncios. Uma campanha limita aos filhos dela; várias limitam à união dos filhos dessas campanhas, por IDs exatos. Selecionar conjuntos limita Anúncios ainda mais.
- Mudar a seleção de campanhas limpa seleções de conjuntos. Mudar conta limpa toda a seleção. “Limpar seleção” retorna à consulta sem recorte de pais. Clicar no nome continua abrindo os filhos daquele item.
- Busca/status apenas filtram a exibição; não apagam a seleção. Atualização e mudança de período mantêm os pais selecionados. O contador continua incluindo itens selecionados fora da busca atual.
- Consultas com vários pais têm concorrência máxima de três. Não há fallback para todos se um recorte falhar ou não tiver filhos. Até 50 pais por consulta.

## Verificação

101 testes centrais, nove de integração e check (52 scripts) passaram. Testes cobrem clique duplicado, concorrência, permissão, IDs de filhos, erro de gravação sem repetição, filtragem exata, lista vazia e falha parcial sem ampliação do recorte.

Prévia isolada: seleção simples/múltipla, seleção de conjunto, limpar seleção, persistência entre abas; uma escrita simulada por ação individual em campanha/conjunto/anúncio; orçamento individual; lote de status e lote CBO com ABO ignorada. Nenhuma chamada de escrita à Meta real.

Produção autenticada: Conta Escova 1, campanha 10/10 CBO Bid Cap (120249651978280694) selecionada por checkbox → quatro conjuntos. Conjunto Aberto 03hrs img 1 img 2 v 4 (120249651978290694) selecionado → somente V 1, Img 1 e Img 2. Voltar preservou a campanha marcada. Editor real apresentou “Salvar orçamento”, fechado sem gravar. Login HTTP200 e APIs session/meta/accounts HTTP401 sem sessão, verificados com curl. Nenhuma campanha real foi alterada.

Somente Pages publicado. Loja, Meta Worker, recebedor, filas, pagamentos, segredos e destinos CAPI preservados. A pasta raiz não tem Git; site-source permaneceu limpo. Prévia encerrada após verificação. Evidência fora do repositório: verdefy-selecao-hierarquia.png.

## Recuperação

Para reverter esta interface, usar o Pages anterior a7411a54. Banco e integrações não sofreram migração. Este comportamento de clique direto representa a ação do usuário; agentes continuam sem autorização para escolher campanhas, status ou gastos reais durante testes.

## Chave instantânea (05/12/2026)

- A chave de status (Meta Ads: campanha, conjunto e anúncio; Campanhas do Resumo) muda na tela no clique, sem "Atualizando status..." e sem recarregar a tabela. A gravação na Meta (`directStatus`: consulta, `expected`, `operationId`) roda em segundo plano por `backgroundStatus` em `dist/modules/ad-action.js`.
- Cliques repetidos durante um envio valem pelo último estado escolhido, enviados em sequência (nunca em paralelo). Recargas que chegam antes da confirmação mantêm o estado escolhido.
- Só em erro aparece aviso, e a tabela é conferida de novo em silêncio, voltando a chave ao estado real da Meta. Sucesso não mostra mensagem.
- Portal de clientes (`customer-source`) ainda usa o comportamento anterior.
- 05/12/2026: a coluna "Veiculação" da linha também muda junto com a chave (`refreshDelivery` em `dist/column-editor.js`); antes só a bolinha mudava até a próxima recarga.
- 16/12/2026: tela Meta Ads compacta (linhas de 43 px, ~10 campanhas visíveis em 1800x900); "Editar colunas" virou lápis ao lado da setinha do dashboard (só na Meta Ads; no celular na barra de cima); "Limpar seleção" removido; "Atualizar" menor.
- 16/12/2026: linha Total da Meta Ads soma só os itens marcados; sem nenhum marcado, só os ativos ("N campanhas ativas/selecionadas"), e se atualiza ao marcar ou ao trocar a chave.
- 17/12/2026: "Ativar/Pausar selecionadas" também é instantâneo, sem janela: `setEntitiesStatus` muda as chaves marcadas no clique e grava em segundo plano (3 por vez); aviso único só se alguma falhar. Orçamento em lote continua com janela.
