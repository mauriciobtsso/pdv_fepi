
## 2026-12-15 — Reforço da matriz fina de permissões

### Pedido

Reforçar a matriz fina de permissões nos módulos existentes, após concluir parcelamento e reversão financeira.

### Ações

- Adicionei permissões separadas para consulta de usuários, gestão de perfis e gestão de convites.
- Separei no PDV consulta de terminais, abertura e fechamento de caixa, vendas, ajustes de pós-venda e gestão de terminais.
- Criei `permissionProcedureAny` para aceitar a permissão refinada ou o código legado equivalente durante a migração.
- Atualizei os perfis padrão, mantendo o administrador com acesso amplo e o operador com capacidades operacionais explícitas.
- Ajustei a interface para ocultar ações de usuários, perfis, convites, abertura e fechamento de caixa sem a permissão correspondente.
- Atualizei `requirements.md`, `architecture.md` e `README.md`.

### Testes e evidências

- `pnpm check` passou.
- `pnpm test` passou com 7 arquivos e 118 testes.
- `git diff --check` passou.
- Não foi necessária nova migração: o catálogo de permissões é sincronizado por `ensureAccessCatalog` e os novos códigos são aditivos.

### Limitações e riscos

- Os códigos legados `users.manage` e `pos.open` continuam aceitos temporariamente para não interromper perfis já atribuídos.
- A matriz ainda precisa ser aplicada a relatórios, auditorias consultáveis e futuros módulos de consignação, fiscal e financeiro.
- A definição de responsáveis institucionais, retenção e revogação de convites continua pendente da FEPI.

### Próximo passo prioritário

Definir responsáveis institucionais e políticas de expiração, retenção e revogação de convites; depois controlar sessões únicas por operador e terminal antes da integração financeira externa.
