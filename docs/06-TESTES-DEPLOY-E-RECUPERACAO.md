> Matriz genérica: nomes, IDs e domínios são exemplos. Não há instalação ativa. Para usuários individuais, leia ASSISTENTE-CONFIGURACAO-E-USUARIOS.md na raiz.

# Testar, publicar e recuperar

## Prévia e verificações

Na raiz, Node 24:

```powershell
npm ci
npm test
npm run test:integrations
npm run check
npm run preview
```

A prévia em 4180 tem banner e exemplos fictícios; não chama provedores. Interrompa com Ctrl+C antes de encerrar o trabalho. Referências Meta têm testes isolados próprios; os testes completos das lojas devem ser executados nos repositórios das lojas se seu Worker for alterado.

Verificações manuais necessárias conforme alteração:

- Todas/nenhuma/duas campanhas; produto individual e vários; mudar produto sem apagar escolhas; datas e mudança de conta.
- Cards, funil, tabela de campanhas e vendas exibem o mesmo recorte. Busca/status afetam linhas da tabela e exportação.
- Cliente sem UTM continua sem atribuição. Dois produtos selecionados no mesmo pedido não duplicam receita.
- Taxa líquida não é descontada duas vezes; reentrega permanece separada; falha Meta não mostra zero fictício.
- ACTIVE verde, PAUSED vermelho; ler editor real sem confirmar gravação. Gravações somente em mocks ou quando o usuário pediu a alteração real específica.
- Popup de entrega só em pago; etapas/e-mail testados com provedores falsos, nunca com contato real por acidente.
- Olho afeta a coluna toda, preserva controles de revelar e resiste à atualização da tabela.
- Tela estreita, valores longos, tabela com rolagem, foco/teclado e mensagem de erro.

## Deploy atual

Há autorização para a operação existente, mas confirme o escopo da tarefa atual. Não escolher outro projeto só porque o comando falhou. Primeiro conferir login e conta:

```powershell
npx wrangler whoami
git status --short
git diff --check
```

Faça commit/push do código validado e prévia antes de publicar. Na conta configurada:

```powershell
npx wrangler pages deploy dist --project-name gestao-lojas-central --branch main --commit-dirty=false
```

O projeto não tem build de framework: dist é o código de produção. O comando publica assets e Worker; não publica docs/integrations. Push dispara CI; não assumir que push por si só publicou Pages. Registrar hash Git, deployment ID/URL e sucesso real.

Se o conector Meta mudou, testar/publicar no seu repositório próprio ou seguir o procedimento de cópia documentado. Se a loja mudou, testar/publicar a loja no Pages correto, preservando seu wrangler e segredos. Não executar deploy do snapshot contra um projeto aleatório.

## Conferência pós-deploy

1. Pages confirmou sucesso; domínio customizado ativo/TLS válido.
2. Sem sessão: domínio privado exige Access; `/api/session` no host alternativo retorna 401. Conectores das lojas retornam 401 sem JWT.
3. Com administrador: HTML, CSS, módulos e `/api/catalog` carregam. Seletores têm dados reais e não banner de demonstração.
4. Aplicar um recorte conhecido; conferir fonte, período e tabelas. Ler catálogo e editor sem mutações financeiras.
5. Lojas/checkout existentes continuam HTTP200. Não gerar Pix para provar isso.
6. Conferir CI GitHub e diferenças locais. Salvar evidência sem tokens/clientes desnecessários, preferencialmente fora do Git quando contiver finanças reais.

## Recuperação

Para defeito de frontend, preferir rollback para um deployment Pages anterior validado ou reverter o commit problemático, testar e republicar. Não apagar banco, reautorizar tudo ou redefinir segredos para um problema CSS.

Antes de mudança de schema, exportar D1 pelo mecanismo autorizado da Cloudflare e guardar fora do repositório. Deploy rollback não reverte dados/schema. Migrações devem ser aditivas quando possível; documentar compatibilidade do código anterior.

Se alteração de campanha ficou unconfirmed, consultar objeto atual na Meta e a auditoria. Não repetir automaticamente, nem afirmar que não houve alteração só porque houve timeout. Resolver com o operador.

Para migração de domínio, manter antigo até validar novo, atualizar Access e callbacks exatos, conferir cookies/sessão. Evitar ciclo de redirecionamento: o Worker serve o asset raiz como `/`, não pede `/index.html` que o Pages redireciona para `/`.
