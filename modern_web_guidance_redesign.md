# Redesign FEPI ERP + PDV — Modern Web Guidance

## Objetivo

Modernizar o layout e o design do FEPI ERP + PDV seguindo as recomendações do repositório público [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance), sem alterar regras de negócio, contratos tRPC, autenticação, dados persistentes ou fluxos já homologados.

## Estado preservado

As fases funcionais estão pausadas. O branch `main` estava limpo e alinhado ao remoto no commit `31482bc` antes da abertura desta frente. A aplicação já possui autenticação, navegação persistente, catálogo, estoque, PDV, caixas, usuários, instituição, auditoria e relatórios financeiros com paginação backend publicados e homologados.

## Orientações aplicadas ao plano

- Acessibilidade: contraste mínimo de 4,5:1 para texto normal e 3:1 para componentes não textuais; estado não pode depender apenas de cor; foco visível; nomes acessíveis em controles de ícone; preservação de zoom até 200% e reflow até 320 CSS px.
- Responsividade: controles com pelo menos 24 px e 44 px em ponteiros de toque; componentes adaptáveis ao container; tabelas com rolagem própria, nome acessível e foco por teclado; uso de propriedades lógicas.
- Tipografia: `rem`, `line-height` unitless, `text-wrap: balance` em títulos, `text-wrap: pretty` em corpo, sem alturas fixas que possam cortar texto.
- Tema: `meta[name="color-scheme"]`, `color-scheme` na raiz, tokens claro/escuro, `prefers-color-scheme`, forced colors e scrollbar compatível.
- Navegação: uma árvore semântica, item atual identificado por `aria-current`, navegação compacta em telas estreitas e foco preservado.
- Interação: feedback de hover, pressionado e foco; `prefers-reduced-motion`; ações com elementos nativos; diálogos e popovers nativos quando adequados.
- Performance: preservar espaço durante carregamento, evitar layout shift, usar skeletons sem substituir a semântica, reduzir JS desnecessário e acompanhar o bundle grande identificado no build.
- Ruído visual: conteúdo principal prioritário, barras persistentes compactas e informações secundárias sob demanda.

## Checklist de execução

### Fundação transversal

- [x] Registrar pausa das fases funcionais no diário.
- [x] Baixar e estudar o Modern Web Guidance.
- [x] Executar `legacy-scan` no repositório FEPI.
- [x] Corrigir o achado `dark-mode-toggle`.
- [x] Corrigir o achado `ime-safe-enter-submit`.
- [x] Atualizar viewport, `color-scheme`, foco e alvos de toque.
- [x] Padronizar tokens de cor, superfície, borda, sombra e tipografia.
- [x] Revisar skeletons e estados de carregamento sem layout shift.

### Shell e navegação

- [x] Redesenhar sidebar/header preservando a árvore de rotas.
- [x] Adicionar skip link e landmark principal identificável.
- [x] Garantir item atual com `aria-current="page"` e indicador que não dependa só de cor.
- [x] Melhorar navegação móvel e fechamento/foco do drawer.
- [x] Reduzir ruído visual e manter a navegação compacta.

### Telas

- [x] Revisar login.
- [x] Revisar visão geral.
- [x] Revisar catálogo e estoque.
- [x] Revisar PDV e caixa, priorizando alvos de toque e densidade operacional.
- [x] Revisar relatórios e tabelas responsivas.
- [x] Revisar auditoria, usuários, perfis e instituição.

### Qualidade

- [x] Rodar `legacy-scan` novamente.
- [x] Rodar `pnpm check`, `pnpm test`, `pnpm build` e `git diff --check`.
- [x] Validar viewport 320 px, móvel, tablet e desktop.
- [ ] Validar teclado, foco, contraste, reduced motion, dark mode e forced colors.
- [ ] Homologar visualmente no Render sem alterar dados.
- [ ] Registrar erros, soluções, commits e deploys no diário oficial.

### Evidência parcial da validação autenticada — 2026-12-16

No Render, em viewport desktop autenticado, foram comprovados login, skip link, foco em `main#conteudo-principal`, ordem inicial de Tab, foco visível, landmarks, `aria-current="page"`, estados ARIA do shell, navegação para `/catalogo`, ausência de overflow no viewport disponível e contraste do tema claro. A sessão foi somente leitura e não houve alteração persistente.

A caixa geral permanece desmarcada porque esta sessão não permitiu viewport autenticado móvel nem emulação de `prefers-reduced-motion`/`forced-colors`; portanto, drawer mobile, foco interno, fechamento por rota/Escape/overlay, retorno de foco e essas variantes não foram observados no Render. O `ThemeProvider` publicado permanece com `switchable={false}`, então a alternância de tema não foi exercitada como ação real de usuário. O detalhamento completo está no diário oficial.

### Alternância de tema habilitada — 2026-12-16

O `ThemeProvider` passou a usar `switchable` com tema claro como padrão e persistência da escolha em `localStorage`. O menu do usuário autenticado recebeu a ação acessível `Usar tema escuro`/`Usar tema claro`, com ícone correspondente, atualização da classe `.dark`, `color-scheme` e meta tag já implementadas no contexto. A mudança foi validada com `pnpm check`, `pnpm test` (35 testes), `pnpm build` e `git diff --check`. A homologação visual autenticada da alternância no Render ainda será feita junto com a próxima rodada de qualidade.

## Diagnóstico inicial

O `legacy-scan` encontrou duas oportunidades:

1. `client/src/contexts/ThemeContext.tsx:35`: o tema adiciona a classe `.dark`, mas não atualiza `meta[name="color-scheme"]`.
2. `client/src/components/AIChatBox.tsx:184`: Enter é tratado sem verificar `event.isComposing` ou `keyCode === 229`, o que pode interromper entrada IME.

Nenhuma migration ou alteração de dados é necessária para esta frente.
