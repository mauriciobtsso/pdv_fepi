
## 2026-12-15 — Preparação para deploy no Render

### Pedido

Preparar o projeto para subir no Render sem publicar o serviço nem configurar credenciais externas automaticamente.

### Ações

- Mantive o deploy como Web Service Docker usando o `Dockerfile` existente.
- Criei `render.yaml` apontando para a branch `main` do repositório `mauriciobtsso/pdv_fepi`.
- Configurei health check em `/api/health` e porta `10000`, conforme o padrão documentado do Render.
- Configurei `pnpm db:migrate` como pre-deploy para aplicar somente migrações versionadas.
- Marquei banco, OAuth, segredo JWT e chaves de API como `sync: false`, exigindo preenchimento seguro no painel do Render.
- Documentei a região inicial Virginia, o plano Starter e os cuidados antes do primeiro deploy.
- Não criei o serviço no Render, não publiquei domínio e não inseri credenciais.

### Testes e evidências

- `pnpm check` passou.
- `pnpm build` passou.
- `git diff --check` passou.
- A imagem Docker não foi construída localmente porque o Docker CLI não está disponível no Sandbox.
- A validação pelo Render CLI não foi executada porque o CLI não está disponível no Sandbox.
- A configuração foi conferida contra a documentação oficial atual do Render para Docker Web Services, health checks, Blueprints e pre-deploy.

### Limitações e riscos

- O pre-deploy de migrações exige um Web Service pago no Render; o Blueprint está configurado com plano Starter para suportar esse fluxo.
- A URL do OAuth institucional e os valores de `DATABASE_URL`, `MANUS_PROJECT_ID`, `MANUS_JWT_SECRET`, `OWNER_OPEN_ID`, `MANUS_API_URL` e `MANUS_API_KEY` ainda precisam ser preenchidos pela FEPI ou pelo ambiente autorizado.
- Antes do primeiro deploy, é necessário confirmar backup, origem do banco, domínio permitido no OAuth e política de auto-deploy.

### Próximo passo prioritário

Criar o Web Service no Render a partir do Blueprint, preencher as variáveis secretas e executar um primeiro deploy de homologação com health check, login OAuth e migrações verificados antes de qualquer uso operacional.

## 2026-12-15 — Ajuste para Render Free

### Pedido

Preparar o projeto para hospedagem gratuita no Render, sem criar recursos pagos.

### Ações

- Alterei `render.yaml` de `starter` para `free`.
- Removi o `preDeployCommand`, pois o Render Free não oferece pre-deploy, shell ou jobs one-off.
- Mantive Docker, branch `main`, região Virginia, health check e auto-deploy.
- Documentei o procedimento de migração manual com `pnpm db:migrate` a partir de ambiente seguro.
- Mantive o MySQL fora do Blueprint, porque o Render Free não fornece MySQL gerenciado gratuito compatível com este projeto.

### Limitações e riscos

- O Web Service Free dorme após 15 minutos sem tráfego e pode levar cerca de um minuto para voltar.
- O serviço Free não é adequado para produção crítica e não possui shell para rodar migrações dentro do container.
- A gratuidade do MySQL existente precisa ser confirmada separadamente; o Render Free não resolve essa parte.
- O banco precisa aceitar conexões do serviço Render sem depender de IP de saída fixo.

### Próximo passo prioritário

Criar o Web Service Free no Render, preencher as variáveis de ambiente e fazer um deploy de homologação. Depois, executar `pnpm db:migrate` manualmente apenas quando houver migração pendente, antes de ativar código que dependa dela.

## 2026-12-15 — Preparação para ferramentas gratuitas compatíveis

### Pedido

Preparar o projeto para utilização de ferramentas gratuitas e totalmente compatíveis, sem inventar credenciais nem migrar o banco para PostgreSQL sem autorização.

### Ações

- Criei `.env.example` com o contrato de ambiente, sem valores reais.
- Criei `docs/perfil-gratuito.md` com o perfil Render Free + banco MySQL-compatible, checklist de TLS, acesso externo, backup, migrations e OAuth.
- Mantive Drizzle, `mysql2`, dialeto MySQL e migrations existentes.
- Documentei que Neon/PostgreSQL não é compatível diretamente com a implementação atual.
- Documentei que Render Free hospeda somente o serviço web e que a base deve ficar em provedor MySQL/MariaDB ou MySQL-compatible externo.
- Separei as variáveis obrigatórias do OAuth das APIs Manus usadas por módulos específicos, sem substituir integrações institucionais por APIs fictícias.
- Mantive `OWNER_OPEN_ID` opcional e sem valor inventado.

### Testes e evidências

- Conferi os usos de `MANUS_API_URL` e `MANUS_API_KEY` no runtime; eles são acionados por storage, imagem, LLM, mapas, notificações, voz e heartbeat externo.
- A configuração do Render Free continuou sem pre-deploy e sem recursos pagos.
- Ainda devem ser executados `pnpm check`, `pnpm test`, `pnpm build` e `git diff --check` antes do commit.

### Limitações e riscos

- O login atual depende do OAuth institucional Manus e exige valores autorizados; eles não podem ser gerados localmente.
- O banco gratuito MySQL-compatible ainda precisa ser escolhido, criado e validado pelo responsável, com backup e política de retenção conhecidos.
- A cota gratuita do provedor de banco deve ser confirmada separadamente e não é tratada como garantia de produção crítica.

### Próximo passo prioritário

Validar uma instância MySQL-compatible gratuita em ambiente de homologação, aplicar as migrations a partir de ambiente seguro e somente depois configurar o domínio OAuth do Render.


## 2026-12-15 — Remoção do OAuth Manus e autenticação local

- Removi as dependências e rotas OAuth/Manus do runtime, inclusive SDK, configuração pública, debug collector, storage proxy, módulos externos não utilizados e `axios`.
- Implementei login local com hash scrypt, sessão JWT HS256 em cookie HttpOnly, logout, bloqueio de contas suspensas e bootstrap idempotente do primeiro administrador por variáveis explícitas.
- Atualizei o Blueprint Render, `.env.example`, README, perfil gratuito e requisitos.
- Não implementei recuperação de senha, SMS ou MFA sem provedor e política institucional validados.
- Validações: `pnpm check`, `pnpm test` (3 arquivos, 16 testes), `pnpm build` e `git diff --check` passaram.
- Risco pendente: aplicar a migration `drizzle/0008_local_auth.sql` no TiDB de homologação/produção em operação controlada; nenhuma conexão real foi executada nesta sessão.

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

## 2026-12-15 — Correção da sessão após login e conclusão do schema TiDB

### Diagnóstico

O login positivo emitia o cookie `webdev_app_session`, mas `auth.me` falhava porque o banco TiDB continha apenas `users`; as tabelas `operator_invites`, catálogo, caixa, vendas e permissões ainda não existiam. O frontend interpretava o erro interno como ausência de sessão e retornava à tela de login.

### Ações

- Redefini o hash e o salt da conta administrativa existente, preservando seu e-mail, perfil e demais dados.
- Completei as migrations `0002` a `0008` no TiDB com TLS, sem apagar dados.
- O schema passou a conter 18 tabelas, incluindo `__drizzle_migrations`.
- Ajustei `drizzle.config.ts` para usar TLS validado no TiDB Cloud.
- Corrigi `auth.me` para nunca retornar `passwordHash` ou `passwordSalt` ao cliente.
- Reproduzi o login no navegador e confirmei o painel autenticado com o administrador.

### Validação

- Login: HTTP 200.
- `auth.me` com cookie: HTTP 200.
- Painel inicial: exibido com sessão protegida e perfil Administrador.
- `pnpm check`, `pnpm test`, `pnpm build` e `git diff --check`: aprovados.

### Risco residual

A nova senha administrativa deve ser mantida somente pelo responsável. Recuperação de senha, MFA e redefinição por e-mail continuam desabilitados até a validação de provedor e política institucional.
