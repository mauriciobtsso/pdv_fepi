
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

## 2026-12-14 — Cancelamento, estorno, troca e devolução

### Pedido

Implementar as quatro operações de pós-venda.

### Ações

- Modelei ajustes de venda e itens ajustados.
- Implementei cancelamento da venda inteira.
- Implementei estorno parcial por item.
- Implementei devolução parcial por item.
- Implementei troca com itens devolvidos e itens de reposição.
- Reverti e baixei estoque na mesma transação.
- Impedi ajuste acima da quantidade ainda disponível.
- Exigi motivo, operador e chave de idempotência.
- Adicionei ações ao comprovante visual.
- Registrei as operações na auditoria de acesso.
- Atualizei arquitetura e requisitos.

### Testes e evidências

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `pnpm build` passou.
- `pnpm db:push` gerou e aplicou `0005_sleepy_maria_hill.sql`.

### Limitações

- A reversão financeira real ainda não chama adquirente ou gateway.
- A operação registra o valor do ajuste, mas a devolução do dinheiro depende da integração de pagamento.
- A tela de troca seleciona um item de reposição por operação; o backend aceita mais de um.

### Próximo passo prioritário

Integrar parcelamento e reversão financeira aos meios de pagamento autorizados, sem avançar para integrações externas não validadas pela FEPI.

## 2026-12-15 — Parcelamento e reversão financeira

### Pedido

Integrar parcelamento e reversão financeira aos meios de pagamento autorizados.

### Ações

- Adicionei parcelas aos pagamentos da venda.
- Permiti de 1 a 24 parcelas para crédito.
- Mantive PIX, dinheiro, débito e outro meio à vista.
- Criei o livro de reversões financeiras.
- Vinculei reversão ao pagamento e ao ajuste original.
- Registrei valor, motivo, operador e estado da reversão.
- Mostrei parcelas e estado da reversão no comprovante.
- Mantive estado `pending_provider` sem simular adquirente.
- Atualizei arquitetura, requisitos e README.

### Testes e evidências

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `pnpm build` passou.
- `pnpm db:push` gerou e aplicou `0006_complex_salo.sql`.

### Limitações

- Nenhum provedor financeiro autorizado foi configurado.
- A aplicação registra a solicitação de reversão, mas não chama adquirente, gateway ou PIX externo.
- A conclusão financeira depende das credenciais, contratos e regras aprovadas pela FEPI.

### Próximo passo prioritário

Configurar um provedor financeiro autorizado e implementar o adaptador real de autorização, consulta e estorno, com reconciliação e evidência de resposta.
