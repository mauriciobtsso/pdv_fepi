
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
