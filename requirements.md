# Requisitos do FEPI ERP + PDV

## Escopo desta fase

- R001: A aplicação deve funcionar como sistema web responsivo.
- R002: O banco central deve guardar os dados transacionais.
- R003: O acesso deve usar sessão autenticada.
- R004: Usuários autenticados podem consultar o catálogo.
- R005: Administradores podem criar e editar produtos.
- R006: A lista de produtos deve ter paginação.
- R007: A consulta não deve carregar todo o catálogo sem pedido do operador.
- R008: A busca deve aceitar título, autor, editora, ISBN, EAN, SKU e código de barras.
- R009: A consulta deve filtrar disponibilidade, categoria e consignação.
- R010: O produto deve separar estoque total, reservado, consignado e disponível.
- R011: O estoque disponível não pode ficar negativo.
- R012: O backend deve validar as regras. A interface não é a única barreira.
- R013: Criação e edição devem gerar auditoria.
- R014: O módulo não deve usar `/admin`.
- R015: A interface deve funcionar em celular, tablet e desktop.
- R016: O código deve evitar consultas N+1 no catálogo.

## Requisitos de acesso implementados nesta fase

- R035: O sistema deve usar usuários individuais identificados pelo OAuth institucional.
- R036: O sistema deve permitir perfis padrão e perfis personalizados.
- R037: O sistema deve relacionar perfis a permissões de funcionalidades.
- R038: O administrador deve listar usuários com busca, filtro de status e paginação.
- R039: O administrador deve ativar, suspender e atribuir perfil a um usuário.
- R040: Convites devem ser individuais, temporários, vinculados ao e-mail OAuth e de uso único.
- R041: Alterações de acesso e aceitação de convites devem gerar auditoria.
- R042: Contas suspensas não podem usar procedimentos protegidos.
- R043: A área de acesso deve funcionar em `/usuarios`, sem rota `/admin`.
- R044: Procedures de catálogo, acesso e PDV devem exigir permissões específicas por domínio.
- R045: O sistema deve cadastrar terminais com código, nome, local e situação.
- R046: O sistema deve permitir no máximo um caixa aberto por terminal.
- R047: O sistema deve registrar abertura e fechamento de caixa com valores, operador, horário e observações.
- R048: Um terminal com caixa aberto não pode ser inativado.
- R049: O operador deve montar um carrinho com produtos disponíveis e quantidades.
- R050: A venda deve exigir terminal e caixa abertos.
- R051: A venda deve baixar estoque em transação e impedir saldo disponível insuficiente.
- R052: A venda deve aceitar pagamentos em dinheiro, débito, crédito, PIX ou outro meio.
- R053: A venda deve exigir que a soma dos pagamentos seja igual ao total.
- R054: A venda deve usar chave de idempotência única.
- R055: O sistema deve gerar comprovante com número, itens, total e pagamentos.
- R056: O operador deve cancelar uma venda com motivo e reversão de estoque.
- R057: O operador deve estornar ou devolver itens com controle de quantidade restante.
- R058: O operador deve trocar itens com entrada dos itens devolvidos e saída dos itens de reposição.
- R059: Operações de pós-venda devem ser idempotentes e auditadas.
- R060: O crédito deve aceitar de 1 a 24 parcelas e os demais meios devem permanecer à vista nesta fase.
- R061: A reversão financeira deve ser vinculada ao pagamento original, ao ajuste e ao valor revertido.
- R062: A reversão deve exibir estado pendente quando não houver provedor autorizado configurado.
- R063: A autorização deve separar consulta de usuários, gestão de perfis e gestão de convites.
- R064: A autorização do PDV deve separar consulta de terminais, abertura e fechamento de caixa, vendas, ajustes e gestão de terminais.
- R065: Os códigos antigos de autorização devem permanecer aceitos durante a migração dos perfis existentes.
- R066: A interface deve ocultar ações de usuários e PDV quando a permissão correspondente não estiver presente.
- R067: Deve existir no máximo uma sessão de caixa aberta por operador e por terminal.
- R068: A sessão de caixa deve possuir chave de cliente, heartbeat periódico e expiração operacional explícita.
- R069: Vendas devem exigir que o operador seja o dono da sessão e que o heartbeat esteja dentro do prazo.

## Requisitos preservados para as próximas fases

- R018: Definir política institucional de expiração, retenção e revogação de convites.
- R019: Implementar recuperação de senha e MFA quando o provedor for validado.
- R020: Controlar sessões únicas por operador e terminal.
- R021: Criar PDVs, caixas e terminais.
- R022: Compartilhar estoque central entre todos os PDVs.
- R023: Integrar reversões financeiras de cancelamento, estorno, troca e devolução aos meios de pagamento.
- R024: Implementar vendas com vendedor, operador, cliente e histórico imutável.
- R025: Integrar o parcelamento e a reversão a adquirentes e gateways autorizados pela FEPI.
- R026: Aplicar idempotência também às integrações externas.
- R027: Implementar consignações sem baixa antecipada.
- R028: Implementar custos fiscais, custo histórico e DRE.
- R029: Implementar relatórios, OFX gerencial e comprovantes.
- R030: Validar formatos reais do MarketUP antes de importar ou exportar.
- R031: Integrar Google Drive com confirmação remota e hash.
- R032: Criar backups consistentes e testes de restauração.
- R033: Criar instaladores Windows, macOS e Android quando os ambientes forem autorizados.
- R034: Testar concorrência com seis tipos de aparelho.

As regras originais de senha mínima de seis caracteres, máxima de doze, maiúscula, número e caractere especial permanecem pendentes. O fluxo atual usa OAuth institucional e não deve inventar login local.

## Regras de evidência

O projeto deve separar código escrito, teste automatizado, teste simulado, teste físico e homologação. Nenhuma integração externa deve ser declarada como concluída sem evidência de envio, resposta e reconciliação.

## Pendências que exigem dados da FEPI

- logo oficial e manual de identidade;
- lista de perfis e responsáveis;
- contratos de consignação vigentes;
- modelos oficiais do Drive;
- exportações reais do MarketUP;
- taxas confirmadas do Banco do Brasil e da Rede;
- documentos fiscais e DRE aprovadas;
- autorização para testes com vendas reais.
