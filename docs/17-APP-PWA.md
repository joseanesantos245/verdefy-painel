# App Verdefy (PWA)

Menu Instalar app abre instalacao e controles de notificacoes por aparelho. Android usa beforeinstallprompt quando disponivel; iPhone requer Safari e Adicionar a Tela de Inicio, iOS16.4+. Abra pelo icone, entre no painel e toque Ativar notificacoes. A permissao e solicitada por gesto do usuario. Desativar remove a assinatura desse aparelho.

Manifest e icones proprios, service worker com apenas pagina offline no cache. Nenhum HTML autenticado, pedido, API ou sessao e colocado em cache. App continua exigindo login. Rota /api/push valida sessao criptografica e origem explicitamente. Somente manifest/sw/offline/icones sao publicos; API anonima401.

Chave WEB_PUSH_VAPID privada somente no Worker sales; VAPID_PUBLIC_KEY publica no Pages, cadastradas diretamente na Cloudflare. Nao rotacionar sem planejar reassinatura dos aparelhos. Assinaturas armazenadas no D1, limite20. Endpoints limitados a provedores Google/Mozilla/Apple, redirects bloqueados. Por solicitacao explicita do proprietario, aviso exibe valor BRL do pedido e titulo Pix Gerado - Verdefy ou Venda Aprovada - Verdefy; sem nomes de clientes. Valor pode aparecer na tela bloqueada. Icone Verdefy proprio.

Avisos de Pix gerado e venda paga vao para push_outbox por source+orderId+status+deviceId; repeticoes nao duplicam. Eventos com mais15min e anteriores a inscricao do aparelho nao enfileiram. Cron minuto envia ate10, mensagens expiram apos1h; 404/410 removem assinatura. Resposta incerta nao repete automaticamente para evitar duplicidade. Aceito pelo provedor nao significa comprovado no aparelho. Registros da fila retidos7dias. Sessao expirada exige novo login para configurar; assinatura persiste ate desativar ou revogar no navegador.

Publicacao Pages6edd8c2b e Sales4deaea54.50 testes centrais/9 integracao/check e dry-run. Previa remota fda427d5; arquivospublicos200/API401; mobile390x844 conferido. Zero aparelhos inscritos e nenhum Push real enviado durante desenvolvimento. Instalacao fisica e entrega dependem do proprietario instalar/autorizar e ocorrer Pix/pagamento real. CAPI Meta segue pausado; Utmify preservada.

Fontes: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ e https://github.com/block65/webcrypto-web-push

## Mensagens personalizadas de lucro/prejuízo (05/12/2026)

- Opção "Mensagens personalizadas" no diálogo Instalar app, por aparelho (tabela `push_preferences`, ação `alerts` em `/api/push`, exige sessão, origem e aparelho já inscrito).
- O cron do Worker `verdefy` confere o lucro de HOJE às 9h, 12h, 15h, 18h, 21h e 23h30 (horário de Brasília, janela de 10 min) só quando há aparelho com a opção ligada. Usa o próprio `/api/dashboard?preset=today` (mesmo número do card Lucro) com uma sessão interna de 2 minutos que não sai do servidor (`createSession(env,120000)`).
- Título "Prejuízo de R$ X" ou "Lucro de R$ X"; corpo com recado do horário (ex.: "Já é hora do almoço e você está com esse prejuízo. É melhor verificar.") e linha Faturamento/Anúncios. Fila `push_outbox` com event_id `profit:AAAA-MM-DD:horario`, uma vez por aparelho e horário.
- Sem Meta, sem cotação ou lucro nulo: nada é enviado (nada inventado); tenta de novo no minuto seguinte dentro da janela. Sem gasto e sem venda no dia: não envia.
- Código: `dist/modules/profit-alerts.js`, `worker.js` (scheduled), `dist/pwa.js`. Testes: `tests/profit-alerts.test.js`.
