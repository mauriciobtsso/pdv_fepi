# Arquitetura do FEPI ERP + PDV

## Objetivo

O sistema atende a Livraria Ramiro Gama da Federação Espírita Piauiense. A aplicação deve operar de forma permanente. Ela deve centralizar estoque, vendas, caixas, usuários, auditorias, relatórios e integrações.

## Arquitetura escolhida

- Frontend: React, TypeScript, Vite e Tailwind CSS.
- Backend: Node.js, Express e tRPC.
- Banco: MySQL gerenciado pelo projeto.
- ORM: Drizzle ORM.
- Autenticação inicial: OAuth institucional do template Manus.
- API interna: procedimentos tRPC protegidos.
- Deploy: container Node com Dockerfile do template.
- Integrações futuras: Google Drive e MarketUP. Elas só entram após validação de documentos, formatos e credenciais.

O banco é a fonte transacional. O Google Drive não substitui o banco. Arquivos de relatório, backup e integração terão registro de hash, destino e estado.

## Estrutura de domínio

```text
client/
  src/pages/              telas de negócio
  src/components/         layout e componentes reutilizáveis
server/
  catalog.ts              regras e consultas do catálogo
  users.ts                usuários, perfis, convites e auditoria de acesso
  routers.ts              contrato tRPC
  db.ts                   conexão e helpers do banco
drizzle/
  schema.ts               tabelas e tipos persistentes
  *.sql                   migrações versionadas
shared/
  const.ts                constantes compartilhadas
architecture.md           decisões de arquitetura e design
requirements.md           requisitos de produto
historico_manutencao.md   histórico curto de mudanças e riscos
```

## Primeiro módulo

O primeiro módulo é o Catálogo e Estoque inicial. Ele entrega:

- cadastro e edição de produtos;
- título, autor, editora, categoria, identificadores e preços;
- estoque total, reservado, consignado e disponível;
- busca textual;
- filtros combináveis básicos;
- paginação obrigatória;
- mutações restritas a administradores;
- leitura restrita a usuários autenticados;
- auditoria de criação e edição;
- validação de estoque para evitar saldo disponível negativo.

A tela não lista todo o catálogo ao abrir. O operador precisa pedir uma consulta.

## Segurança e autorização

O starter possui sessão OAuth institucional, cookie seguro e procedimentos tRPC protegidos. O papel técnico `admin` protege a gestão de acesso. A tela não usa `/admin`: ela fica em `/usuarios`, dentro da navegação normal, e o backend mantém a autorização.

O módulo de acesso usa quatro camadas:

1. `users` identifica a pessoa pelo `openId` OAuth, e-mail e estado `active` ou `suspended`.
2. `profiles` representa funções institucionais, como Administrador, Operador de PDV e Auditor.
3. `permissions` representa capacidades pequenas e auditáveis, como `pos.sell` e `users.manage`.
4. `user_profiles` e `profile_permissions` relacionam pessoas, perfis e permissões sem contas compartilhadas.

O middleware de procedimento protegido recusa sessão inexistente e conta suspensa. Os procedures administrativos exigem `role = admin`. Essa é uma camada inicial segura enquanto a matriz fina de permissões passa a ser usada em cada domínio. A interface também esconde ações administrativas para reduzir erro de operação, mas não é a barreira de segurança.

As procedures agora usam autorização por domínio: `catalog.read` e `catalog.write` protegem o catálogo; `users.manage` protege usuários e perfis; `pos.open` protege terminais operacionais e caixa; `pos.manage` protege o cadastro e a situação dos terminais. O papel técnico `admin` mantém acesso amplo durante a transição. Os perfis padrão recebem permissões explícitas no catálogo de acesso.

O fluxo de venda exige `pos.sell`, terminal ativo e sessão de caixa aberta. A venda é criada em uma transação: valida os itens, verifica estoque disponível, baixa o estoque, grava cabeçalho, itens e um ou mais pagamentos e retorna um número de comprovante. A interface permite dividir o total entre PIX, dinheiro, débito, crédito e outro meio, sempre exigindo soma exata. A `idempotencyKey` única impede duplicação quando o cliente repete a confirmação. O comprovante consulta os snapshots dos itens e os pagamentos registrados, sem depender do estado atual do catálogo.

As operações de pós-venda usam `sale_adjustments` e `sale_adjustment_items`. Cancelamento, estorno e devolução retornam os itens ao estoque; troca retorna os itens recebidos e baixa os itens de reposição na mesma transação. Cada operação exige motivo, operador e chave de idempotência. Quantidades já ajustadas não podem ser ajustadas novamente. A reversão financeira efetiva ainda depende da integração de pagamentos.

O pagamento agora guarda quantidade de parcelas. Crédito aceita de 1 a 24 parcelas; os demais meios permanecem à vista nesta fase. `payment_reversals` registra o valor a reverter por pagamento e parcela, com estado `pending_provider`, `completed` ou `failed`. Como a FEPI ainda não forneceu credenciais e contrato de adquirência, a aplicação registra a solicitação com segurança, mas não simula uma chamada externa.

O fluxo de convite cria um token aleatório, guarda somente o SHA-256 no banco, associa o convite a um e-mail OAuth, define expiração de 1 a 30 dias e marca `usedAt` quando o usuário correspondente acessa o sistema. O token retornado deve ser entregue por canal institucional seguro. A aceitação atribui o perfil e grava auditoria.

Cada sessão de caixa possui uma `sessionKey` aleatória, operador proprietário e `lastHeartbeatAt`. O backend impede uma segunda sessão aberta para o mesmo operador ou terminal. A tela envia heartbeat a cada 20 segundos; após 90 segundos sem atualização, a sessão fica stale, não pode registrar vendas e deve ser fechada explicitamente. A migração preenche chaves para sessões históricas sem remover dados.

`access_audit_log` registra alterações de status, criação de perfis, atribuições e aceitação de convites. O modelo evita senha local, recuperação inventada e MFA sem provedor validado. Dados pessoais ficam limitados ao necessário para operação e devem seguir LGPD, com acesso administrativo e retenção definidos pela FEPI.

O sistema não usa `/admin`. Todas as telas de operação ficam no frontend responsivo. O backend valida autorização, filtros e regras de estoque.

## Dados e concorrência

A consulta usa `limit`, `offset` e contagem total. O backend calcula o estoque disponível. Não há consulta por item. Isso evita N+1 no módulo inicial.

O fluxo de venda usa transação, idempotência e atualização condicional do estoque. Cancelamentos e ajustes seguem a mesma regra. A venda não confia só no estado do navegador.

## Design

### Estilos considerados

- **Institucional editorial** — 0,06. Organização de acervo com sensação de biblioteca contemporânea.
- **Console operacional escuro** — 0,04. Alta densidade e foco em caixa.
- **Minimalismo natural** — 0,03. Espaço amplo e tom sereno para a rotina institucional.

Foi escolhido **Institucional editorial**.

### Movimento visual

A interface combina editorial de acervo com painel operacional leve. Ela evita o aspecto de sistema financeiro genérico.

### Princípios

1. Clareza antes de densidade.
2. Ação principal sempre visível.
3. Estado do estoque sempre explícito.
4. Responsividade desde o primeiro componente.

### Paleta

A paleta inicial usa verde profundo, verde sálvia, creme claro e dourado suave. Ela aproxima o sistema do caráter institucional e espiritual da FEPI. A paleta é uma primeira aproximação. A FEPI deve validar a identidade final quando fornecer os ativos oficiais.

### Layout

O layout usa navegação lateral recolhível e conteúdo alinhado à esquerda. O painel evita uma grade central rígida. A leitura começa com contexto, segue para métricas e termina em ações.

### Elementos de assinatura

- marca textual FEPI com símbolo circular simples;
- pequenas etiquetas de estado para estoque;
- linhas de tabela com bastante respiro e números alinhados.

O símbolo é provisório. Ele não representa a logomarca oficial.

### Interação

A tela revela dados sob solicitação. O catálogo começa vazio. A busca é explícita. Cadastros usam diálogo curto. Mensagens confirmam o resultado sem esconder erro.

### Animação

A animação deve ser curta. Use transições de cor, sombra e opacidade. Não use movimento decorativo durante uma venda. Estados de carregamento devem manter a estrutura da tela.

### Tipografia

Use fonte de sistema para estabilidade. Títulos podem usar uma serifa discreta. Textos de operação usam sans-serif. A hierarquia usa contraste e peso, não apenas tamanho.

### Essência da marca

Painel confiável para organizar o acervo, a operação e a prestação de contas da FEPI.

Personalidade: serena, cuidadosa e prática.

### Voz

- Cabeçalhos: diretos e calmos.
- Botões: verbos no infinitivo.
- Erros: dizer o que falhou e o próximo passo.

Exemplos:

- `Consultar catálogo`
- `Estoque disponível para a próxima venda`

### Cor de assinatura

Verde profundo institucional: `#185547`.

## Matriz fina de permissões

A autorização agora diferencia leitura e mutação por domínio. O catálogo mantém `catalog.read` e `catalog.write`; o acesso passa a oferecer `users.read`, `users.profiles.manage` e `users.invites.manage`; e o PDV passa a oferecer `pos.terminals.read`, `pos.cash.open`, `pos.cash.close`, `pos.sell`, `pos.adjust` e `pos.manage`. Os códigos legados `users.manage` e `pos.open` continuam aceitos como compatibilidade durante a migração de perfis já atribuídos.

O backend usa `permissionProcedureAny` para aceitar explicitamente a permissão nova ou o código legado equivalente. A interface usa a mesma matriz para ocultar ações de criação, atribuição, suspensão, abertura e fechamento de caixa. O perfil administrador continua com acesso amplo, enquanto o perfil operador recebe somente as capacidades operacionais necessárias. A proteção efetiva permanece no backend; a interface apenas reduz ações indevidas.

## Próximas fases

1. Definir responsáveis institucionais e política de expiração, retenção e revogação de convites.
2. Controlar sessões únicas por operador e terminal, incluindo heartbeat.
3. Configurar provedor financeiro autorizado e implementar autorização, consulta, estorno e reconciliação.
4. Consignações, documentos fiscais, custos, DRE, taxas e resultados.
5. Google Drive, MarketUP e exportações verificadas.
6. Backups, instaladores e testes multiplataforma.

## Limitações atuais

- Ainda não existe login local por senha.
- Ainda não existe venda.
- Ainda não existe caixa.
- Ainda não existe integração autenticada com Google Drive ou MarketUP.
- Ainda não há instaladores nativos.
- O símbolo visual da FEPI é provisório.
- Não houve homologação em seis aparelhos físicos.
