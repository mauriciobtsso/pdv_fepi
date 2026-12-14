
## 2026-12-14 — Vendas, pagamentos e comprovantes

### Pedido

Construir o fluxo de vendas. Depois implementar pagamentos e comprovantes.

### Ações

- Modelei vendas, itens e pagamentos.
- Criei chave de idempotência única por venda.
- Criei carrinho visual no PDV.
- Adicionei busca de produtos disponíveis.
- Exigi terminal e caixa abertos para vender.
- Validei estoque disponível dentro de transação.
- Baixei estoque ao concluir a venda.
- Registrei pagamentos em dinheiro, débito, crédito, PIX e outro meio.
- Validei que os pagamentos totalizam a venda.
- Gerei número único de comprovante.
- Criei consulta do comprovante com itens e pagamentos.
- Adicionei impressão visual do comprovante.
- Registrei conclusão da venda na auditoria de acesso.
- Atualizei a arquitetura, os requisitos e o README.

### Testes e evidências

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `pnpm build` passou.
- `pnpm db:push` gerou e aplicou `0004_graceful_zodiak.sql`.
- Health check respondeu HTTP 200.
- Manifesto respondeu HTTP 200.
- `/pdv` respondeu HTTP 200.

### Riscos pendentes

- A interface atual confirma um meio de pagamento por venda; o backend já aceita múltiplos pagamentos.
- Parcelamento, pagamentos mistos e conciliação ainda precisam de interface própria.
- Cancelamento, estorno, troca e devolução ainda não existem.
- Integrações com adquirência e emissão fiscal ainda não foram validadas.
- O comprovante atual é operacional e não substitui documento fiscal.
