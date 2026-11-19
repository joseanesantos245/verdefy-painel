> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Novas lojas, produtos, adicionais e automação

## O que é automático

| Evento | Comportamento |
| --- | --- |
| Produto criado na conta Umbrella autorizada | Aparece no catálogo após renovação; pode ficar não conectado |
| Nova campanha acessível na conta | Consulta incorpora a campanha; vínculo de produto ainda precisa ser configurado |
| Pedido criado na loja conectada | Banco/fluxo da loja persistem itens, IDs e atribuição |
| Webhook de pagamento | Loja consulta transação canônica, atualiza status, fila de e-mail e Purchase elegível |
| Painel aberto | Reconsulta dados a cada cinco minutos quando visível/sem popup |
| Nova BM/conta | Só aparece se perfil/token/app tiverem acesso e consentimento adequados |
| Etapa de transporte | Nunca automática pela passagem do tempo; exige fato registrado |

Catálogo automático não configura webhook, não cria banco e não libera acesso à loja. Nenhuma IA deve prometer que cadastrar produto sozinho conecta toda a operação.

## Checklist para conectar outra loja

Solicitar somente o que faltar: nome, ID local novo, URL-base/admin/rastreio, projeto Cloudflare e D1, IDs Umbrella do principal/dois adicionais/reentrega, situação do webhook, remetente e administrador. Conta/Pixel compartilhados só se o proprietário autorizar.

1. Ler instruções e estado do repositório da loja. Confirmar checkout e processamento canônico existentes.
2. Instalar ponte autenticada conforme guia 05, adaptando helpers reais. A referência inline não é um módulo autossuficiente.
3. Configurar CENTRAL_ACCESS_AUD/TEAM_DOMAIN e administrador da aplicação central. Não mudar audiência usada pelo painel individual da loja.
4. Garantir produtos: main, bump e redelivery com IDs reais; catálogo devolve somente campos necessários.
5. DTO de itens deve carregar productId da externalRef exata; não identificar item pelo título. Reentrega tem transação/ID próprios e parentProductIds.
6. Registrar projeto em model.js. **Hoje a rota central de ações aceita apenas 001/002 em expressão regular**: ampliar a lista/validação ao adicionar outro ID, preferindo derivar do registro. Não basta editar o array e declarar ações prontas.
7. Testar 401 sem JWT, assinatura/audiência incorretas, leitura, paginação, origem, método, pedido pago/pendente, idempotência e ausência de rotas financeiras genéricas.
8. Publicar loja autorizada e painel após prévia; validar no catálogo que os produtos estão conectados.
9. Em Configurações, vincular as campanhas à loja/produto anunciado. Conferir UTMs e IDs no pedido. Não gerar compra real só para criar atribuição.
10. Atualizar estado, docs e referências versionadas com commit da loja.

## Adicionais e reentrega

Adicionais fazem parte dos itens da mesma venda e do bruto original. Seus cards são destaque, não receita somada novamente. Cada loja atual tem exatamente dois opcionais; não alterar checkout para acomodar o painel.

Frete inicial faz parte do pedido conforme checkout. A taxa separada deste projeto é **reentrega**, após regras de tentativa: não renomeá-la como frete inicial nem tratar como nova compra de produto.

No catálogo do painel, taxas ganham nome amigável “Taxa de reentrega — loja”; adicionais recebem sufixo da loja. `providerName` preserva o nome original. Isso **não altera o nome do produto no cadastro Umbrella**. Para alterar o cadastro real, pedir/confirmar produto e nome, manter preço/regras e usar acesso autorizado específico.

## Conectar campanhas e rastreamento

Webhook é por loja/produto; não carrega automaticamente o contexto de anúncio perdido. URL dos anúncios deve gravar campaign.id em utm_id. checkout deve transportar first/last e o banco preservar em sincronizações.

Uma campanha pode ter orders atribuídos e ainda não ter vínculo de produto para gasto. A visão geral continua incluindo seu gasto; filtro de produto exclui campanhas sem vínculo e avisa. Configure conscientemente. Não dividir o gasto por quantidade de vendas para inventar custo por produto.

Nova loja sem marketingContext/consentimento não deve disparar Purchase para preencher o painel. Conferir configuração e preferências de privacidade antes de ativar Meta.
