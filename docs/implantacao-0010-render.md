# Implantação da migration 0010 e deploy no Render

## Status verificado em 15/12/2026

Foi feita uma consulta somente leitura ao banco TiDB configurado no ambiente seguro. O banco respondeu normalmente e a tabela `__drizzle_migrations` existe. A migration 0010 foi aplicada posteriormente com `pnpm db:migrate` após confirmação explícita e a tabela `auth_sessions` foi verificada com as 12 colunas esperadas.

A branch `main` está limpa no commit `a128fb7`, que contém o código da nova autenticação, a migration e os testes. O endpoint público `/api/health` respondeu HTTP 200. Esse health check confirma disponibilidade do serviço, mas não confirma aplicação de migrations nem login.

Não foram executados comandos destrutivos nem `pnpm db:push`. A aplicação ocorreu somente pelo journal versionado do Drizzle.

## Pré-condições

1. Confirmar backup ou exportação possível do TiDB conforme a política institucional.
2. Confirmar que o repositório e o Render continuam apontando para `mauriciobtsso/pdv_fepi`, branch `main`, plano Free e auto-deploy habilitado.
3. Usar um ambiente seguro com o repositório no commit `a128fb7` e acesso ao TiDB. Não inserir a string de conexão em arquivos, commits, histórico ou chat.
4. Não usar `pnpm db:push` no banco real.

## Aplicação controlada

No ambiente seguro, definir `DATABASE_URL` apenas como variável secreta da sessão e executar:

```bash
pnpm install --frozen-lockfile
pnpm drizzle-kit check
pnpm db:migrate
```

O comando usa o journal versionado e aplica apenas as migrations ainda não registradas, em ordem. Antes de confirmar a execução, conferir no log que não há mudança de host, banco ou usuário. Não executar comandos de reset, `db:push`, `drop` ou SQL destrutivo.

Depois, validar somente por leitura:

```bash
pnpm drizzle-kit check
```

E consultar o banco com uma ferramenta segura para confirmar que `auth_sessions` existe e que a migration 0010 está registrada em `__drizzle_migrations`. A consulta não deve imprimir a URL, senha, token ou dados pessoais.

## Deploy no Render

Depois de confirmar a migration no TiDB:

1. Abrir o serviço `pdv-fepi` no Render.
2. Confirmar que o deploy está associado à branch `main` e ao commit `a128fb7` ou posterior.
3. Confirmar que o plano continua Free e que não há recurso pago, pre-deploy pago ou banco criado pelo Render.
4. Aguardar o auto-deploy do commit já enviado. Se o Render ainda mostrar commit anterior, usar somente o deploy manual do commit `a128fb7`; não alterar variáveis secretas sem necessidade.
5. Aguardar o health check `/api/health` retornar sucesso.
6. Fazer um teste funcional controlado: login, consulta autenticada, logout e nova consulta sem sessão. Depois testar conflito em outro navegador/dispositivo, encerramento da sessão anterior, heartbeat e logout entre duas abas.

A migration deve ser aplicada antes de liberar o novo código para uso operacional, porque o backend agora rejeita tokens antigos sem `sid` e precisa da tabela `auth_sessions` para criar e validar novas sessões.

## Rollback e limites

Não há rollback automático recomendado para a tabela nova. Se o deploy precisar ser interrompido, manter a tabela criada e corrigir o código; não apagar `auth_sessions` enquanto houver possibilidade de o novo código já estar ativo. A aplicação permanece MySQL/TiDB-compatible e no perfil gratuito. Recuperação de senha, MFA e integrações pagas continuam fora deste procedimento.
