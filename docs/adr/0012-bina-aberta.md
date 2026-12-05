# BINA aberta: número de origem escolhido pela empresa

Conta SIP com `allowExternalCallerId` (na tela, "Permitir caller ID externo") deixa a empresa apresentar qualquer número de origem, normalmente o do cliente final (PBX de provedor). O Kamailio lê o número em `P-Asserted-Identity`, depois `Remote-Party-ID` e por último `From`, normaliza para E.164 e usa como CallerID da chamada de saída. Sem o switch, só vale o `From` e ele precisa ser um DID do próprio tenant; qualquer outro número cai no DID padrão da conta, ou a chamada é recusada com 403/21 se a conta não tem DID padrão. O `P-Asserted-Identity` e o `Remote-Party-ID` que chegaram são sempre removidos antes de sair, e o Hermes monta o `P-Asserted-Identity` da operadora com o número escolhido.

## Consequences

- Em conta digest o Kamailio exige que o usuário do `From` seja o usuário autenticado (`pv_auth_check` com checagem de usuário). Logo o número do cliente só chega em `P-Asserted-Identity` ou `Remote-Party-ID`; um `From` externo falha na autenticação. Só conta por IP (sem digest) pode mandar o número do cliente no `From`. Falhas de autenticação repetidas contam para o ban por IP (`AUTH_FAIL_LIMIT`), então um PBX mal configurado se silencia sozinho.
- A leitura de `P-Asserted-Identity` e `Remote-Party-ID` só vale com o switch ligado. Com ele desligado esses cabeçalhos nunca decidem o número, então não há como vazar um número externo.
- O switch é por conta SIP (`route[CALLERID]` no `kamailio.cfg`, htable `acct::extcid`). Ligar para o tenant inteiro não existe: cada conta é decidida à parte.
- A operadora pode recusar número que não é do provedor; isso é combinado com ela, o Hermes não valida o número externo além do formato E.164.
- Cobertura: `scripts/test-bina.sh` (PAI e Remote-Party-ID viram o caller ID com o switch ligado; com ele desligado o número externo não vaza). O script liga o switch na conta 1001 e devolve o valor original no fim.
