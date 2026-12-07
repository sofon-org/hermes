# DIDs e contas SIP

## Conta SIP

Uma identidade de telefonia dentro de um tenant, que origina e recebe chamadas. Autentica de duas formas:

- **Por senha:** o telefone registra no Kamailio.
- **Por IP:** o endereço de origem autentica a conta, sem senha. É o caso de um PABX próprio do tenant com IP fixo. Conta por IP não registra e não é monitorada.

A senha de uma conta nova aparece uma única vez na tela.

O **DDD padrão** é o DDD assumido quando a conta disca um número local sem DDD. A **normalização** converte qualquer formato discado (0 mais DDD, sem DDD, +55, código de operadora) para E.164.

## DID

Um número público (E.164) de um tenant, que recebe chamadas de entrada vindas de qualquer operadora cadastrada. O DID não guarda a operadora.

### DID em estoque

É o DID comprado e livre, sem tenant e sem destino. Quem liga para ele recebe "número inexistente" (404/1), como num DID que não existe. Atribuir a um tenant escolhe o destino. Devolver ao estoque apaga o destino e tira o número do CallerID padrão das contas.

### Destino do DID

Para onde vai a chamada de entrada: **uma conta SIP ou um IP**. Nas duas formas a chamada fica dentro do limite de canais do tenant.

## CallerID e BINA aberta

- **CallerID:** o número de origem apresentado numa chamada de saída. Precisa ser um DID do próprio tenant.
- **DID padrão:** o DID que substitui o CallerID quando a conta apresenta um número que não é do tenant. Sem DID padrão, a chamada é recusada.
- **BINA aberta:** uma conta com essa permissão apresenta qualquer número de origem (o do cliente final), lido de `P-Asserted-Identity`, `Remote-Party-ID` ou `From`. A permissão é por conta, não por tenant.

## Limite de canais

O máximo de chamadas simultâneas, contado separadamente para entrada e saída. O limite do tenant é o teto da empresa. O da conta SIP é um sublimite (vazio significa "Padrão do tenant") que nunca passa do teto. Os dois valem juntos: a chamada só passa se couber nos dois.

## Chamada interna e emergência

- **Chamada interna:** entre duas contas SIP do mesmo tenant, não passa por nenhuma operadora.
- **Número de emergência:** número curto de 3 dígitos, de 190 a 199. Não passa pela normalização, sai como discado, nunca é destino bloqueado e não consome limite de canais. Uma conta com ramal 19x perde esse ramal.

## Status do tenant

Ativo ou bloqueado. Tenant bloqueado não inicia nem recebe novas chamadas, e as chamadas em curso continuam. O bloqueio é manual (feito no painel) ou do IXC, por contrato inadimplente. O do IXC se desfaz quando o contrato volta a valer, o manual não.
