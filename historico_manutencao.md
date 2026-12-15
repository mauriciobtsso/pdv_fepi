

## 2026-12-15 — Homologação funcional da autenticação no Render

### Testes executados

A autenticação foi testada no serviço público em navegador sandbox, sem registrar credenciais em arquivos ou no histórico. O login positivo com a conta administrativa autorizada abriu o painel, exibiu o nome do usuário, perfil Administrador, menu protegido e o indicador de sessão protegida. A chamada autenticada a `auth.me` retornou HTTP 200 e não expôs `passwordHash` nem `passwordSalt`.

O logout pelo menu foi executado. A chamada posterior a `auth.me` retornou usuário nulo e HTTP 200, e a navegação para `/catalogo` sem sessão apresentou novamente a tela de login. Uma senha incorreta foi rejeitada com mensagem genérica `E-mail ou senha inválidos`, sem informar se o e-mail existe.

A autenticação local utiliza senha com mínimo de 12 caracteres, hash scrypt, JWT HS256, cookie HttpOnly, Secure em produção, SameSite apropriado e validade de 8 horas. Os testes automatizados anteriores de autorização e logout continuam aprovados.

### Resultado

Foram homologados com evidência no Render: login positivo, criação e leitura da sessão, proteção de rota, logout, invalidação efetiva do cookie, rejeição de credencial inválida e não exposição dos campos sensíveis. O serviço continua no perfil gratuito e nenhuma credencial foi alterada.

### Lacunas identificadas antes de declarar o item 4 completo

A implementação atual ainda não mantém uma tabela de sessões revogáveis por dispositivo e, portanto, não impõe sessão única entre locais. Também não há fluxo de escolha para encerrar a sessão anterior quando o mesmo usuário entra em outro aparelho. O logout entre abas depende de nova consulta ou navegação; não há sincronização imediata por `BroadcastChannel` ou evento de `localStorage`. O heartbeat existente monitora sessões de caixa/terminal, não a sessão de autenticação geral.

A expiração de oito horas é aplicada pelo JWT e será rejeitada pelo backend depois do prazo, mas o cliente não possui um teste de espera de oito horas nem um mecanismo próprio de aviso antecipado. O teste visual foi realizado em viewport desktop; a estrutura utiliza classes responsivas, mas a homologação final em viewport móvel real ainda precisa ser executada em dispositivo ou ferramenta com redimensionamento controlado.

### Próximo passo prioritário

Implementar, em migration separada e sem aplicar ao TiDB real até confirmação, sessões de autenticação persistidas com identificador de dispositivo, revogação individual, heartbeat/última atividade, aviso de sessão concorrente e sincronização de logout entre abas. Depois repetir os testes no Render em desktop e celular e só então encerrar o item 4 como homologado integralmente.
