# DID em estoque

DID sem tenant e sem destino representa um número comprado e ainda livre. Atribuir é um PATCH com `tenantId` e o destino; devolver é um PATCH com `tenantId` nulo. Mover direto de um tenant para outro não existe: devolve ao estoque e atribui de novo, para o destino e o CallerID padrão nunca ficarem apontando para o tenant antigo.

## Consequences

`dids.tenant_id` e `destination_type` aceitam nulo, e o CHECK exige que estoque não tenha destino. O Kamailio não conhece DID sem tenant (a view `kam_ht_did` faz JOIN com `tenants`), então a chamada recebe 404/1 sem mudança no `kamailio.cfg`. Devolver ao estoque zera `caller_id_did_id` das contas que usavam o número, senão o Kamailio continuaria mandando como origem um número que deixou de ser do tenant. Um estoque separado por operadora, ou reserva para um tenant específico, ficou de fora.
