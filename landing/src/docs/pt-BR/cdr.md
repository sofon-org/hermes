# Chamadas (CDR) e erros SIP

## O CDR

O registro de uma chamada: origem, destino, tenant, conta SIP, tronco, duração e motivo de término. É mantido por 2 anos. O painel filtra por período, empresa, tronco, direção e resultado, e exporta em CSV, Excel e PDF.

O fuso de cada empresa (`America/Sao_Paulo` por padrão) define como o painel mostra os horários e como o período do filtro é lido. O banco e o CSV ficam em UTC.

## A fila durável

O Kamailio deixa cada CDR na fila `cdr-insert` do RabbitMQ, e o worker grava no Postgres:

- Worker ou banco fora: o CDR espera na fila.
- RabbitMQ fora: o Kamailio grava direto no Postgres.

## Motivo de falha

A razão pela qual uma chamada não completou, comunicada a quem ligou por código SIP e Q.850: conta offline, ocupado, DID inexistente, tenant bloqueado, limite de canais, destino bloqueado, operadoras falharam.

### Códigos SIP mais comuns

| Código  | Significado             |
| ------- | ----------------------- |
| SIP 486 | Ocupado                 |
| SIP 404 | Número inexistente      |
| SIP 408 | Sem resposta do destino |
| SIP 480 | Destino indisponível    |
| SIP 503 | Serviço indisponível    |
| SIP 603 | Recusada pelo destino   |

### Causas Q.850 mais comuns

| Causa    | Significado                   |
| -------- | ----------------------------- |
| Q.850 16 | Chamada encerrada normalmente |
| Q.850 17 | Usuário ocupado               |
| Q.850 19 | Sem resposta do usuário       |
| Q.850 21 | Chamada rejeitada             |
| Q.850 28 | Formato de número inválido    |
| Q.850 34 | Sem circuito disponível       |

## IP que recusou

O endereço de quem respondeu a falha na rede, guardado no CDR em `reject_ip`: a operadora na saída, o telefone da conta SIP na entrada. Mostra se o problema está no destino ou no Hermes. Fica vazio quando o próprio Hermes recusou (conta offline, limite, bloqueio) ou quando ninguém respondeu (tempo esgotado).

## Alerta de fraude

O registro de que uma conta SIP passou do limite de chamadas para operadora num minuto. Só avisa, não bloqueia.
