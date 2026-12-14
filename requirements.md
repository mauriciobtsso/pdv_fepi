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

## Requisitos preservados para as próximas fases

- R017: Criar perfis personalizados e permissões individuais.
- R018: Criar convites temporários e de uso único.
- R019: Implementar recuperação de senha e MFA quando o provedor for validado.
- R020: Controlar sessões únicas por operador e terminal.
- R021: Criar PDVs, caixas e terminais.
- R022: Compartilhar estoque central entre todos os PDVs.
- R023: Implementar reserva, baixa, cancelamento, estorno, troca e devolução.
- R024: Implementar vendas com vendedor, operador, cliente e histórico imutável.
- R025: Implementar pagamentos simples, parcelados e mistos.
- R026: Implementar idempotência para vendas e integrações.
- R027: Implementar consignações sem baixa antecipada.
- R028: Implementar custos fiscais, custo histórico e DRE.
- R029: Implementar relatórios, OFX gerencial e comprovantes.
- R030: Validar formatos reais do MarketUP antes de importar ou exportar.
- R031: Integrar Google Drive com confirmação remota e hash.
- R032: Criar backups consistentes e testes de restauração.
- R033: Criar instaladores Windows, macOS e Android quando os ambientes forem autorizados.
- R034: Testar concorrência com seis tipos de aparelho.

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
