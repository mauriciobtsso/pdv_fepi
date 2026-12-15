# FEPI ERP + PDV

Sistema institucional para a Livraria Ramiro Gama da Federação Espírita Piauiense.

## Estado atual

A primeira versão funcional contém painel responsivo, autenticação local por e-mail e senha, catálogo de produtos, busca, filtros, paginação, cadastro e edição, estoque total, reservado, consignado e disponível, autorização fina por domínio, controle de usuários em `/usuarios`, perfis, permissões, convites temporários, suspensão de contas, auditoria de acesso, terminais e caixa em `/pdv`, carrinho, vendas transacionais, pagamentos múltiplos, parcelamento de crédito, idempotência, comprovantes e registro seguro de reversões financeiras, banco MySQL com Drizzle ORM e API tRPC protegida.

Ainda não há integração financeira externa, MarketUP, Google Drive, recuperação de conta ou MFA ou instaladores nativos. Vendas e caixas já exigem sessão única do operador/terminal e heartbeat recente.

## Arquivos de referência

`architecture.md` registra a arquitetura e o design. `requirements.md` registra os requisitos por fase. `historico_manutencao.md` registra pedidos, ações, testes e riscos. `docs/perfil-gratuito.md` descreve o perfil Render Free + banco MySQL-compatible e suas limitações. `.env.example` lista o contrato de ambiente sem valores reais. `drizzle/schema.ts` contém o modelo persistente. `server/catalog.ts` contém as regras do catálogo. `server/users.ts` contém as regras de acesso. `server/routers.ts` contém o contrato da API. `client/src/pages/CatalogPage.tsx` e `client/src/pages/UsersPage.tsx` contêm as telas funcionais.

## Como executar

O projeto usa Node.js e pnpm 10.18.0.

```bash
pnpm install
pnpm check
pnpm test
pnpm build
pnpm dev
```

O comando `pnpm dev` usa as variáveis fornecidas pelo ambiente do projeto. A aplicação abre na porta definida pelo runtime. Consulte `.env.example` para os nomes das variáveis, sem inserir segredos no repositório.

## Banco

O banco usa `DATABASE_URL` e a implementação atual é MySQL-compatible, usando `mysql2` e Drizzle com dialeto MySQL.

Para desenvolvimento controlado:

```bash
pnpm db:push
```

Para um ambiente hospedado, use migrations versionadas:

```bash
DATABASE_URL='URL_REAL_DO_MYSQL' pnpm db:migrate
```

Não use `pnpm db:push` em produção. Não copie um arquivo de banco ativo; o banco transacional deve permanecer no servidor. Neon/PostgreSQL não pode ser usado diretamente sem uma migração técnica autorizada de driver, dialeto, schema e migrations.

## Deploy no Render

O repositório inclui `render.yaml` para criar um Web Service Docker gratuito a partir da branch `main`. O Blueprint usa o `Dockerfile`, configura o health check em `/api/health` e está configurado para a região Virginia e plano Free. O serviço gratuito pode dormir após períodos sem tráfego e não é indicado isoladamente para produção crítica.

No painel do Render, conecte o repositório `mauriciobtsso/pdv_fepi` e aplique o Blueprint. Preencha `DATABASE_URL`, `LOCAL_BOOTSTRAP_ADMIN_EMAIL` e `LOCAL_BOOTSTRAP_ADMIN_PASSWORD` no painel. O `SESSION_SECRET` é gerado pelo Blueprint. Remova ou rotacione a senha de bootstrap após a primeira criação. Não coloque segredos no Git.

O plano Free não oferece pre-deploy, shell ou jobs one-off. Por isso, execute as migrations manualmente a partir de um ambiente seguro que tenha acesso ao banco. O Render Free hospeda apenas o serviço web; o banco deve permanecer em um provedor MySQL/MariaDB ou MySQL-compatible acessível, e sua gratuidade precisa ser confirmada separadamente. Consulte `docs/perfil-gratuito.md` para o checklist completo.

## Segurança

Não use `/admin`. Não coloque credenciais no código. Não publique dados institucionais em repositórios públicos. Use os procedimentos protegidos do tRPC. Não declare integração como concluída sem evidência. Não use vendas reais em testes sem autorização.

## Próxima etapa sugerida

Confirmar o provedor MySQL-compatible gratuito e executar a validação das migrations em uma base de teste. O login inicial é local; recuperação de senha e MFA permanecem fora do escopo até validação institucional. Depois entram relatórios e integrações verificadas.
