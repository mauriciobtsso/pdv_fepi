# Perfil gratuito e compatível

## Objetivo

Este perfil prepara o FEPI ERP + PDV para hospedar o serviço web sem cobrança no Render, mantendo o código e o banco na família MySQL. Ele não inventa credenciais e não substitui o OAuth institucional por um provedor não autorizado.

## Componentes

| Camada | Opção | Compatibilidade e limites |
|---|---|---|
| Serviço web | Render Web Service Free | Compatível com o Dockerfile atual e `/api/health`. Pode suspender por inatividade, não oferece shell, jobs one-off, disco persistente ou IP de saída dedicado. |
| Banco | MySQL/MariaDB externo ou TiDB Cloud Starter MySQL-compatible | Requer URL externa, TLS, usuário próprio, acesso a partir do Render e compatibilidade com as migrations. A cota gratuita e a retenção devem ser confirmadas no provedor antes do uso institucional. |
| ORM/driver | Drizzle ORM + `mysql2` | Mantidos sem alteração. PostgreSQL/Neon não pode ser usado diretamente. |
| Login | OAuth institucional Manus | Continua sendo o login atual. Requer configuração autorizada de projeto, segredo, endpoint OAuth e callback. Não é substituído automaticamente por login local. |

## Variáveis de ambiente

Use [`.env.example`](../.env.example) apenas como modelo. Os valores reais devem ser cadastrados no ambiente de execução e nunca versionados.

### Obrigatórias para a aplicação principal

- `DATABASE_URL`: URL MySQL/MariaDB ou MySQL-compatible.
- `MANUS_PROJECT_ID`.
- `MANUS_JWT_SECRET`.
- `MANUS_OAUTH_API_URL`.

### Necessárias para módulos dependentes da API Manus

- `MANUS_API_URL`.
- `MANUS_API_KEY`.

Essas últimas são usadas por capacidades como armazenamento, geração de imagem, LLM, mapas, notificações e heartbeat externo, conforme o módulo acionado. Não devem ser substituídas por valores fictícios.

`OWNER_OPEN_ID` permanece opcional. Se vazio, nenhum usuário é promovido automaticamente por essa regra; a gestão deve ocorrer pela tela normal de usuários e pelos perfis autorizados.

## Checklist do banco gratuito

Antes de migrar ou criar um banco novo, confirme:

1. É MySQL/MariaDB ou declara compatibilidade com protocolo MySQL.
2. Aceita conexões externas do Render Free.
3. Oferece TLS e permite exigir conexão segura.
4. Possui armazenamento persistente e política de backup conhecida.
5. A cota gratuita é suficiente para o ambiente de testes ou operação autorizada.
6. O usuário do aplicativo não possui privilégios administrativos desnecessários.
7. Um backup foi feito antes da primeira migration e antes de alterações de schema.
8. A aplicação consegue executar `pnpm db:migrate` a partir de um ambiente seguro.

## Migrações

O Render Free não oferece pre-deploy nem jobs one-off. Execute migrations fora do Render, em ambiente seguro com acesso ao banco:

```bash
DATABASE_URL='URL_REAL_DO_MYSQL' pnpm db:migrate
```

Não use `pnpm db:push` em produção. Não cole a URL real em chat, GitHub, documentação ou arquivo versionado.

## OAuth e callback

Depois que o Render gerar o domínio do serviço, registre no OAuth institucional:

```text
https://SEU_SUBDOMINIO.onrender.com/api/oauth/callback
```

O domínio precisa ser autorizado pelo responsável pelo projeto OAuth. Sem isso, a aplicação pode estar saudável em `/api/health`, mas o login não funcionará.

## O que não foi alterado

- O banco não foi migrado para PostgreSQL.
- Nenhum provedor pago foi criado.
- Nenhuma credencial foi inventada.
- Nenhuma integração financeira externa foi simulada.
- Nenhum login local, recuperação de senha ou MFA foi ativado sem provedor e política validados.
