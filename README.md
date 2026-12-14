# FEPI ERP + PDV

Sistema institucional para a Livraria Ramiro Gama da Federação Espírita Piauiense.

## Estado atual

A primeira versão funcional contém painel responsivo, autenticação OAuth do ambiente Manus, catálogo de produtos, busca, filtros, paginação, cadastro e edição para administradores, estoque total, reservado, consignado e disponível, auditoria de criação e edição, banco MySQL com Drizzle ORM e API tRPC protegida.

Ainda não há venda, caixa, MarketUP, Google Drive, login por senha ou instaladores nativos.

## Arquivos de referência

`architecture.md` registra a arquitetura e o design. `requirements.md` registra os requisitos por fase. `historico_manutencao.md` registra pedidos, ações, testes e riscos. `drizzle/schema.ts` contém o modelo persistente. `server/catalog.ts` contém as regras do catálogo. `server/routers.ts` contém o contrato da API. `client/src/pages/CatalogPage.tsx` contém a tela do catálogo.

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

## Segurança

Não use `/admin`. Não coloque credenciais no código. Não publique dados institucionais em repositórios públicos. Use os procedimentos protegidos do tRPC. Não declare integração como concluída sem evidência. Não use vendas reais em testes sem autorização.

## Próxima etapa sugerida

Implementar perfis institucionais e permissões, depois PDVs e abertura de caixa. A matriz está em `requirements.md`.
