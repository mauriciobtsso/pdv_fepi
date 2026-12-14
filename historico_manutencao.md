
## 2026-12-14 — Pagamentos múltiplos

### Pedido

Adicionar suporte a múltiplos pagamentos na mesma venda. Informar o próximo passo pela ordem de prioridade.

### Ações

- Substituí o pagamento único por uma lista de pagamentos.
- Permiti dividir o total entre PIX, dinheiro, débito, crédito e outro meio.
- Adicionei inclusão e remoção de pagamentos no checkout.
- Mostrei total pago e valor restante.
- Bloqueei confirmação com diferença ou excesso.
- Mantive a validação no backend e a idempotência da venda.
- Atualizei arquitetura, requisitos e README.

### Testes e evidências

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `pnpm build` passou.
- A interface usa o endpoint transacional já validado para gravar todos os pagamentos.

### Próximo passo prioritário

Implementar cancelamento, estorno, troca e devolução com trilha de auditoria, reversão transacional de estoque e regras de autorização. Esse bloco vem antes de integrações externas e relatórios financeiros porque protege a consistência das vendas já registradas.

### Riscos pendentes

- Parcelamento ainda não foi implementado.
- Integrações com adquirência e emissão fiscal ainda não foram validadas.
