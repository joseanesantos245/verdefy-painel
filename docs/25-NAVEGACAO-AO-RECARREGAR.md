# Navegação ao recarregar o Verdefy

Publicação Pages c65b892e em 09/11/2026, https://verdefy-painel.pages.dev.

## Correção

A inicialização usava sempre view=overview. Agora a seção escolhida é restaurada antes de iniciar as consultas, sob a cobertura do pré-carregamento. Resumo, Campanhas, Pedidos, Meta Ads, Integrações e Taxas mantêm a seção ao atualizar na mesma aba. O link da marca continua levando explicitamente ao Resumo.

Integrações mantém a aba Anúncios/Webhooks/UTMs/Pixel/Testes. Campanhas mantém Contas/Campanhas/Conjuntos/Anúncios, conta, período, datas personalizadas válidas, busca, filtro de status e seleções exatas de campanhas/conjuntos. Períodos relativos são recalculados na data corrente; personalizado conserva datas. O navegador guarda somente contexto de interface em sessionStorage, chave verdefy.navigation.v1, independente por aba. Isso não sincroniza entre dispositivos nem promete persistência após encerrar a sessão do navegador.

Não são guardados tokens, senha, valores financeiros, pedidos, formulários de orçamento, operationId nem ações pendentes. Atualizar só realiza consultas, nunca reenvia alteração de anúncio. Configuração de acesso, validações do servidor e APIs permanecem intactas. Conta restaurada é conferida contra contas habilitadas retornadas pela sessão atual; se não estiver disponível, a seleção de filhos é limpa e a interface pede outra conta. Estado inválido/corrompido ou armazenamento bloqueado não impede a abertura: usa os padrões.

O pré-carregamento aguarda o resultado da própria tela Campanhas ao restaurá-la, inclusive erro/ausência de conta. Consultas de Resumo em segundo plano não liberam essa cobertura antes da tela correspondente. O limite de15s continua preservado.

## Verificação

104 testes centrais, nove de integração e check54scripts passaram. Novos testes cobrem combinação de seção/aba/pais exatos, patches que preservam outros contextos, datas/IDs/rotas inválidas, exclusão de campos sensíveis e armazenamento indisponível/corrompido. Um teste de fila já existente usava evento fixo de01/11 e venceu a janela de sete dias com a virada do calendário: o relógio foi fixado somente nesse teste. Código de pagamentos/CAPI inalterado.

Prévia: recarga de Taxas, Pedidos e Meta Ads; Pixel preservado; Anúncios manteve conta, campanha, conjunto, Últimos7dias e busca; marca levou ao Resumo; zero mutações simuladas registradas. Produção autenticada: Taxas e Integrações→UTMs preservadas; Conta Escova1→10/10CBOBidCap→Aberto03hrsimg1img2v4→Anúncios permaneceu após reload e retornou V1/Img1/Img2. Abertura encerrou normalmente. Nenhum anúncio real alterado. Login200/APIs401 sem sessão. Evidência fora do repositório: verdefy-recarregar-pagina-publicado.png.

Somente Pages publicado. Raiz sem Git; site-source limpo. Prévia encerrada. Rollback de interface: Pages a05f12e9; bancos/serviços/credenciais não precisam de migração.
