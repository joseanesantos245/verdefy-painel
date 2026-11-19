> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Arquitetura e mapa do código

```mermaid
flowchart LR
  A[Administrador] --> X[Cloudflare Access]
  X --> P[Pages: UI e Worker central]
  P --> D[(D1 central: vínculos/auditoria)]
  P -->|Service binding e JWT| M[Worker Meta]
  M --> G[Graph / Marketing API]
  M --> MD[(D1 Meta: token criptografado)]
  P -->|HTTPS e JWT central| T[Worker Loja B]
  P -->|HTTPS e JWT central| L[Worker Loja A]
  T --> TD[(D1 Loja B)]
  L --> LD[(D1 Loja A)]
  T --> U[Umbrella]
  L --> U
  T --> R[Resend]
  L --> R
```

O navegador chama a mesma origem do painel. Tokens de provedores não vão ao frontend. As lojas descriptografam seus dados dentro do próprio Worker. Compradores/pedidos não são copiados para o D1 central.

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| dist/index.html | Estrutura, navegação e tabelas |
| dist/app.css | Tema dark, cards, funil, tabelas e responsividade |
| dist/app.js | Estado, chamadas API, filtros, renderização, detalhe do pedido e CSV |
| dist/multiselect.js | Checkboxes; null=all; []=nenhum; escolhas preservadas |
| dist/privacy.js | Olhos por campo/coluna, blur e bloqueio de interação |
| dist/campaign-ui.js | Tabela e revisão de alterações de campanha |
| dist/_worker.js | Autenticação, agregação e proxies restritos |
| dist/modules/auth.js | JWT, JWKS e cookie Access assinado |
| dist/modules/model.js | Datas, atribuição, filtros e finanças |
| dist/modules/campaigns.js | Métricas por campanha |
| dist/modules/bridge-template.js | Referência da ponte inline; não importada pelo painel |
| preview.js | Prévia isolada, não publicada |
| tests/ | Testes e regressões centrais |
| integrations/ | Snapshots dependentes e manifesto |

## Recursos atuais

Pages/D1 `gestao-lojas-central`; D1 binding `CENTRAL_DB`; service binding `META_CONNECTOR` aponta para `painel-conversoes`. Domínio principal gestao.example.com; antigo gestao-antiga.example.com redireciona após a proteção Access. Administrador: administrador@example.com. IDs completos no wrangler.jsonc/ESTADO; não são segredos nem concedem acesso sozinhos.

Registro de lojas: `projects` em model.js, com ID local, nome, base, admin e tracking. ID local não é ID de produto Umbrella.

## Persistência

- D1 central: campaign_projects associa conta/campanha a project_id; mapping_audit registra vínculos.
- D1 Meta: meta_general_connection mantém OAuth geral criptografado/expiração; meta_connection antigo é preservado. central_campaign_audit registra mutações de anúncios.
- D1 de cada loja: pedidos e detalhes criptografados, eventos, outbox, entrega, tentativas, reentregas e finanças da transação.

Nunca trocar chave de criptografia da loja sem migração: dados existentes dependem do segredo configurado. Não compartilhar D1 entre cópias de lojas.

## Atualizações e limites

Atualização a cada 300 segundos com página visível e sem popup aberto. Catálogo é renovado após cinco minutos; campanhas presentes nas consultas são incorporadas. Não há cron do painel coletando Ads com a página fechada.

Pedidos: páginas de 250, até 10 mil por loja/consulta; excedeu, reduzir período. Meta e catálogo também têm paginação e limites explícitos, com erro em vez de truncamento silencioso. Contas suportadas: BRL e fusos brasileiros previstos no código.

Respostas antigas não substituem filtro novo por causa do contador de versão da consulta. Preferências de blur e seleção são da sessão; recarregar reinicia. Blur é visual: não remove dados do DOM nem substitui autenticação.
