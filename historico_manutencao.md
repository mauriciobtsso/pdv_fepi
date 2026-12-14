
## 2026-12-14 — Autenticação e controle de usuários

### Pedido

Implementar autenticação e controle de usuários para o PDV sobre o OAuth existente. Documentar a arquitetura.

### Ações

- Ampliei o schema com estado de conta, perfis e permissões.
- Criei relações entre usuários, perfis e permissões.
- Criei convites individuais com expiração e uso único.
- Criei auditoria de acesso.
- Criei procedures tRPC administrativos.
- Bloqueei contas suspensas nos procedimentos protegidos.
- Criei a tela `/usuarios`.
- Adicionei busca, filtro e paginação de usuários.
- Adicionei ativação, suspensão e atribuição de perfil.
- Adicionei criação de perfis e seleção de permissões.
- Adicionei criação e listagem de convites pendentes.
- Atualizei arquitetura, requisitos e README.

### Erros e falhas

- A primeira checagem encontrou booleano em coluna de auditoria inteira.
- A primeira tentativa de inserção também revelou o contrato inteiro do schema.
- Não houve falha após a correção.

### Solução

- Mantive booleano na função interna de auditoria.
- Converti o valor para `1` ou `0` antes da escrita MySQL.
- Mantive o fluxo local por OAuth.

### Testes executados

- `pnpm check` passou após a correção.

### Evidências obtidas

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `pnpm build` passou.
- `pnpm db:push` gerou e aplicou `0002_moaning_menace.sql`.
- O health check respondeu `{"status":"ok"}`.
- O manifesto respondeu HTTP 200 e incluiu `/usuarios`.
- A rota `/usuarios` respondeu HTTP 200.
- O teste direcionado cobriu conta ativa, conta suspensa e papel administrativo.

### Riscos pendentes

- O fluxo ainda depende do OAuth institucional do template.
- Login local, recuperação, SMS e TOTP não foram implementados.
- A matriz fina ainda precisa ser aplicada em cada módulo de negócio.
- A política de retenção e revogação deve ser validada pela FEPI.
- O token de convite precisa ser distribuído por canal institucional seguro.
- O build ainda emite aviso não bloqueante sobre o script de configuração do template e o tamanho do bundle.
