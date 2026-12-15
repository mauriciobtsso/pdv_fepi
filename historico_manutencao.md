

## 2026-12-15 — Testes funcionais pós-deploy no Render

### Pedido

Executar os primeiros testes funcionais após a publicação do ERP + PDV no Render.

### Testes executados

- `GET /api/health`: HTTP 200, retorno `{ "status": "ok" }`.
- Aplicação pública `/`: HTTP 200.
- `POST /api/auth/login` com payload vazio: HTTP 400, rejeição correta.
- `POST /api/auth/login` com credenciais inválidas: HTTP 401, rejeição correta sem exposição de detalhes.
- `GET /api/trpc/auth.me` sem sessão: HTTP 200 com usuário `null`.
- `GET /api/trpc/users.list` sem sessão/permissão: HTTP 403, bloqueio correto da funcionalidade administrativa.
- `pnpm test`: 3 arquivos e 16 testes aprovados.
- `pnpm check`: aprovado.
- `pnpm build`: aprovado.
- `git diff --check`: aprovado.

### Resultado e limitações

O serviço publicado está disponível, o health check está operacional e as rotas de autenticação e autorização rejeitam acessos inválidos conforme esperado. O teste de login positivo ainda depende de execução no navegador ou cliente seguro com as credenciais mantidas exclusivamente no Render; elas não estão armazenadas no ambiente local e não foram repetidas no chat.
