
## 2026-12-14 — Permissões finas, terminais e caixa

### Pedido

Aplicar permissões finas nos módulos existentes. Depois implementar PDVs, terminais e caixa.

### Ações

- Criei middleware de autorização por código de permissão.
- Protegi catálogo com `catalog.read` e `catalog.write`.
- Protegi usuários e perfis com `users.manage`.
- Criei `pos.manage` para gerenciar terminais.
- Apliquei `pos.open` às consultas operacionais e ao caixa.
- Atualizei os vínculos dos perfis padrão.
- Modelei terminais e sessões de caixa.
- Implementei cadastro de terminal.
- Implementei ativação e inativação de terminal.
- Implementei abertura de caixa.
- Implementei fechamento de caixa.
- Impedi mais de um caixa aberto no mesmo terminal.
- Impedi inativar terminal com caixa aberto.
- Registrei eventos operacionais na auditoria de acesso.
- Criei a tela `/pdv`.
- Atualizei menu, manifesto, painel e documentação.

### Testes e evidências

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `pnpm build` passou.
- `pnpm db:push` gerou e aplicou `0003_curious_beast.sql`.
- Health check respondeu HTTP 200.
- Manifesto respondeu HTTP 200 e incluiu `/pdv`.
- Rota `/pdv` respondeu HTTP 200.

### Riscos pendentes

- O fluxo de venda ainda não existe.
- Pagamentos, comprovantes e idempotência ainda não existem.
- O papel técnico `admin` ainda tem acesso amplo durante a transição.
- A matriz final de responsáveis e perfis deve ser validada pela FEPI.
- O módulo ainda não foi homologado em terminais físicos.
