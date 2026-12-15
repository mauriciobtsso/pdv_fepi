# FEPI ERP + PDV

Sistema institucional para a Livraria Ramiro Gama da Federação Espírita Piauiense.

## Estado atual

A primeira versão funcional contém painel responsivo, autenticação local por e-mail e senha, sessões persistidas por dispositivo com revogação, conflito de login, heartbeat e sincronização de logout entre abas, catálogo de produtos, busca, filtros, paginação, cadastro e edição, estoque total, reservado, consignado e disponível, autorização fina por domínio, controle de usuários em `/usuarios`, perfis, permissões, convites temporários, suspensão de contas, auditoria de acesso, terminais e caixa em `/pdv`, carrinho, vendas transacionais, pagamentos múltiplos, parcelamento de crédito, idempotência, comprovantes e registro seguro de reversões financeiras, cadastro institucional editável em `/instituicao`, importação idempotente de produtos MarketUP, banco MySQL com Drizzle ORM e API tRPC protegida.

Ainda não há integração financeira externa, Google Drive, recuperação de conta, MFA ou instaladores nativos. A importação MarketUP usa arquivo XLSX/CSV e não depende de API externa. Vendas e caixas já exigem sessão única do operador/terminal e heartbeat recente.

## Arquivos de referência

`architecture.md` registra a arquitetura e o design. `requirements.md` registra os requisitos por fase. `historico_manutencao.md` registra pedidos, ações, testes e riscos. `docs/perfil-gratuito.md` descreve o perfil Render Free + banco MySQL-compatible e suas limitações. `.env.example` lista o contrato de ambiente sem valores reais. `drizzle/schema.ts` contém o modelo persistente. `server/catalog.ts` contém as regras do catálogo. `server/institution.ts` contém as regras institucionais. `server/productImport.ts` contém o upsert idempotente. `server/users.ts` contém as regras de acesso. `server/routers.ts` contém o contrato da API. `client/src/pages/CatalogPage.tsx`, `client/src/pages/InstitutionPage.tsx` e `client/src/pages/UsersPage.tsx` contêm as telas funcionais.

## Como executar

O projeto usa Node.js e pnpm 10.18.0.

```bash
pnpm install
pnpm check
pnpm test
pnpm build
pnpm dev
```

Para importar uma planilha exportada do MarketUP de forma idempotente, sem apagar produtos ausentes no arquivo:

```bash
pnpm import:marketup /caminho/Produtos.xlsx
```

O comando reconhece `Código de Barras`, descrição, custo, preço varejo, estoque, marca, categoria e situação. A primeira execução cria os produtos; novas execuções atualizam por código de barras, EAN, ISBN ou SKU e registram auditoria. Linhas sem identificador estável não são criadas.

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

A migration `drizzle/0010_auth_sessions.sql` cria o armazenamento persistido das sessões de autenticação. Ela foi apenas versionada e validada localmente; ainda deve ser aplicada ao TiDB real de forma controlada, após confirmação operacional. Tokens anteriores sem `sid` deixam de ser aceitos após o novo deploy.

Não use `pnpm db:push` em produção. Não copie um arquivo de banco ativo; o banco transacional deve permanecer no servidor. Neon/PostgreSQL não pode ser usado diretamente sem uma migração técnica autorizada de driver, dialeto, schema e migrations.

## Deploy no Render

O repositório inclui `render.yaml` para criar um Web Service Docker gratuito a partir da branch `main`. O Blueprint usa o `Dockerfile`, configura o health check em `/api/health` e está configurado para a região Virginia e plano Free. O serviço gratuito pode dormir após períodos sem tráfego e não é indicado isoladamente para produção crítica.

No painel do Render, conecte o repositório `mauriciobtsso/pdv_fepi` e aplique o Blueprint. Preencha `DATABASE_URL`, `LOCAL_BOOTSTRAP_ADMIN_EMAIL` e `LOCAL_BOOTSTRAP_ADMIN_PASSWORD` no painel. O `SESSION_SECRET` é gerado pelo Blueprint. Remova ou rotacione a senha de bootstrap após a primeira criação. Não coloque segredos no Git.

O plano Free não oferece pre-deploy, shell ou jobs one-off. Por isso, execute as migrations manualmente a partir de um ambiente seguro que tenha acesso ao banco. O Render Free hospeda apenas o serviço web; o banco deve permanecer em um provedor MySQL/MariaDB ou MySQL-compatible acessível, e sua gratuidade precisa ser confirmada separadamente. Consulte `docs/perfil-gratuito.md` para o checklist completo.

O status da migration 0010 e o procedimento coordenado de aplicação no TiDB e deploy no Render estão em `docs/implantacao-0010-render.md`.

## Segurança

Não use `/admin`. Não coloque credenciais no código. Não publique dados institucionais em repositórios públicos. Use os procedimentos protegidos do tRPC. Não declare integração como concluída sem evidência. Não use vendas reais em testes sem autorização.

O formulário institucional aplica máscara e validação local para CNPJ, CEP e telefone brasileiro. O CEP pode ser preenchido via [ViaCEP](https://viacep.com.br/) e o CNPJ pode ser consultado via [BrasilAPI](https://brasilapi.com.br/docs); ambas as consultas são opcionais e a gravação funciona com preenchimento manual quando os serviços estiverem indisponíveis. Não há API gratuita confiável necessária para validar CPF ou existência de telefone: esses campos permanecem sujeitos à validação local e conferência institucional.

## Próxima etapa sugerida

Confirmar o provedor MySQL-compatible gratuito e executar a validação das migrations em uma base de teste. O login inicial é local; recuperação de senha e MFA permanecem fora do escopo até validação institucional. Depois entram relatórios e integrações verificadas.
