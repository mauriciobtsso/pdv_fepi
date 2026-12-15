# Perfil gratuito e compatível

## Objetivo

Este perfil prepara o FEPI ERP + PDV para hospedar o serviço web sem cobrança no Render, mantendo o código e o banco na família MySQL. O login local não depende de credenciais de plataforma externa.

## Componentes

| Camada | Opção | Compatibilidade e limites |
|---|---|---|
| Serviço web | Render Web Service Free | Compatível com o Dockerfile atual e `/api/health`. Pode suspender por inatividade, não oferece shell, jobs one-off, disco persistente ou IP de saída dedicado. |
| Banco | MySQL/MariaDB externo ou TiDB Cloud Starter MySQL-compatible | Requer URL externa, TLS, usuário próprio, acesso a partir do Render e compatibilidade com as migrations. A cota gratuita e a retenção devem ser confirmadas no provedor antes do uso institucional. |
| ORM/driver | Drizzle ORM + `mysql2` | Mantidos sem alteração. PostgreSQL/Neon não pode ser usado diretamente. |
| Login | E-mail e senha locais | Usa `SESSION_SECRET`, cookie HttpOnly e bootstrap idempotente do primeiro administrador. |

## Variáveis de ambiente

Use [`.env.example`](../.env.example) apenas como modelo. Os valores reais devem ser cadastrados no ambiente de execução e nunca versionados.

### Obrigatórias para a aplicação principal

- `DATABASE_URL`: URL MySQL/MariaDB ou MySQL-compatible.
- `SESSION_SECRET`.
- `LOCAL_BOOTSTRAP_ADMIN_EMAIL`.
- `LOCAL_BOOTSTRAP_ADMIN_PASSWORD`.

### Opcional

- `VITE_GOOGLE_MAPS_API_KEY`.

Essa chave só é necessária se o módulo de mapa for habilitado com um projeto Google autorizado. O restante do ERP/PDV não depende de APIs externas de plataforma.

A promoção inicial ocorre apenas pelo bootstrap local explícito; não existe promoção automática por identificador legado.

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

## Login local

O login usa e-mail e senha locais, com sessão assinada por `SESSION_SECRET` e cookie HttpOnly. O primeiro administrador é criado de forma idempotente somente quando `LOCAL_BOOTSTRAP_ADMIN_EMAIL` e `LOCAL_BOOTSTRAP_ADMIN_PASSWORD` estão definidos. A senha deve ter pelo menos 12 caracteres.

Não há recuperação por e-mail/SMS nem MFA nesta fase, pois esses recursos exigem provedor e política institucional validados.
