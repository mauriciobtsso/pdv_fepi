# FEPI ERP + PDV

Sistema institucional para a Livraria Ramiro Gama da Federação Espírita Piauiense.

## Estado atual

A primeira versão funcional contém painel responsivo, autenticação OAuth do ambiente Manus, catálogo de produtos, busca, filtros, paginação, cadastro e edição, estoque total, reservado, consignado e disponível, autorização fina por domínio, controle de usuários em `/usuarios`, perfis, permissões, convites temporários, suspensão de contas, auditoria de acesso, terminais e caixa em `/pdv`, carrinho, vendas transacionais, pagamentos múltiplos, parcelamento de crédito, idempotência, comprovantes e registro seguro de reversões financeiras, banco MySQL com Drizzle ORM e API tRPC protegida.

Ainda não há integração financeira externa, MarketUP, Google Drive, login por senha, recuperação de conta, MFA ou instaladores nativos. Vendas e caixas já exigem sessão única do operador/terminal e heartbeat recente.

## Arquivos de referência

`architecture.md` registra a arquitetura e o design. `requirements.md` registra os requisitos por fase. `historico_manutencao.md` registra pedidos, ações, testes e riscos. `drizzle/schema.ts` contém o modelo persistente. `server/catalog.ts` contém as regras do catálogo. `server/users.ts` contém as regras de acesso. `server/routers.ts` contém o contrato da API. `client/src/pages/CatalogPage.tsx` e `client/src/pages/UsersPage.tsx` contêm as telas funcionais.

## Como executar

O projeto usa Node.js e pnpm 10.18.0.

```bash
pnpm install
pnpm check
pnpm test
pnpm build
pnpm dev
```

O comando `pnpm dev` usa as variáveis fornecidas pelo ambiente do projeto. A aplicação abre na porta definida pelo runtime.

## Banco

O banco usa `DATABASE_URL`. Para gerar e aplicar uma migração:

```bash
pnpm db:push
```

Não copie um arquivo de banco ativo. O banco transacional deve permanecer no servidor.

## Deploy no Render

O repositório inclui `render.yaml` para criar um Web Service Docker gratuito a partir da branch `main`. O Blueprint usa o `Dockerfile`, configura o health check em `/api/health` e está configurado para a região Virginia e plano Free. O serviço gratuito pode dormir após 15 minutos sem tráfego e não é indicado para produção.

No painel do Render, conecte o repositório `mauriciobtsso/pdv_fepi` e aplique o Blueprint. Preencha manualmente todas as variáveis marcadas com `sync: false`, especialmente `DATABASE_URL`, `MANUS_JWT_SECRET`, `MANUS_PROJECT_ID` e `MANUS_OAUTH_API_URL`. Não coloque esses valores no Git nem no `render.yaml`.

O plano Free não oferece pre-deploy, shell ou jobs one-off. Por isso, execute as migrações manualmente a partir de um ambiente seguro que tenha acesso ao banco: `DATABASE_URL="..." pnpm db:migrate`. Não use `pnpm db:push` em produção. Antes do primeiro deploy e de cada mudança de schema, valide a origem do banco, faça backup e confirme as URLs de OAuth e os domínios autorizados. O Render Free hospeda apenas o serviço web; o MySQL existente deve permanecer em um provedor acessível, e sua gratuidade precisa ser confirmada separadamente.

## Segurança

Não use `/admin`. Não coloque credenciais no código. Não publique dados institucionais em repositórios públicos. Use os procedimentos protegidos do tRPC. Não declare integração como concluída sem evidência. Não use vendas reais em testes sem autorização.

## Próxima etapa sugerida

Após o reforço da matriz fina de permissões, o próximo passo é definir responsáveis e políticas de acesso e, na sequência, configurar um provedor financeiro autorizado para concluir reversões externas. Depois entram relatórios e integrações verificadas. A matriz está em `requirements.md`.
