# DID não guarda a operadora

O DID registra só o tenant e o destino, não a operadora que entrega o número. O roteamento não precisa disso: a entrada é aceita de qualquer tronco cadastrado, identificado pelo IP de origem, e a saída segue o plano de rotas. Guardar a operadora no DID obrigaria um update em massa a cada portabilidade de números entre operadoras.

## Consequences

Sai também a opção "preferir o tronco dono do DID" na rota de saída. Se uma operadora recusar CallerID que não é dela, a solução é pelo plano de rotas (rota ou grupo de tronco específico), não pelo cadastro do número.
