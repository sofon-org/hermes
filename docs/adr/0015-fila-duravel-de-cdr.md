# Fila durável de CDR no RabbitMQ, com INSERT direto como reserva

Revisa o ADR-0007 (que mantinha o RabbitMQ fora do caminho do CDR). O motivo: o `sql_query_async` guarda o INSERT só em memória, então Postgres fora do ar, reinício ou falha de conexão perdia o registro, e o CDR é o que o provedor usa para conferir consumo.

No fim de cada diálogo o Kamailio monta o CDR em JSON (módulo `jansson`, todo campo como texto) e o põe num `mqueue` em memória; um `rtimer` de 1 s, em processo próprio, publica o que está lá no exchange `hermes`, routing key `cdr.insert`. O processo SIP nunca fala com a rede do RabbitMQ. A fila `cdr-insert` é durável e a mensagem é persistente. O worker consome, valida (`cdrs.ingest.ts`), junta em lote (até 200 ou 100 ms) e grava com um INSERT só; o ack vem depois da gravação. Banco fora: a casca do consumidor devolve a mensagem à fila e ela espera lá.

## Decisões

- **Publicação fora do processo SIP.** Antes, `rabbitmq_publish` rodava no fim da chamada e, com o broker lento ou pendurado, segurava o processo que atende SIP. Agora o SIP só faz `mq_add` (memória). `async_task_route` não serve: os event routes do `dialog` usam mensagem simulada e o módulo recusa. O `$var` também não chega a uma rota assíncrona, por isso a fila carrega o JSON inteiro. `interval` do `rtimer` é em segundos.
- **Reserva no Kamailio.** `rabbitmq_publish` não avisa a falha no `if` (devolve "true" nos dois casos); só `$rc` distingue: 1 publicou, 3 falhou. Se `$rc != 1`, o timer remonta o INSERT a partir do JSON (`jansson_get`) e grava direto no Postgres, com `ON CONFLICT DO NOTHING`. Fila em memória cheia (50 mil): INSERT direto no processo SIP. Broker e banco fora ao mesmo tempo ainda perdem o CDR.
- **Janela de perda.** O `mqueue` é memória: reiniciar ou travar o Kamailio perde o que ainda não saiu (até cerca de 1 s de CDRs). Aceito: antes era o `sql_query_async` em memória, sem janela menor.
- **Sem confirmação de publicação.** O módulo do Kamailio não usa publisher confirms. Por isso exchange, fila e binding são declarados no passo `migrate` do deploy (que roda antes do Kamailio) e de novo no boot do worker (`assertCdrTopology`): sem fila ligada, a mensagem some em silêncio. A ordem entre worker e Kamailio deixou de importar.
- **Idempotência.** Entrega é "ao menos uma vez" (worker cai depois do INSERT e antes do ack). A migration 0017 cria o índice único `(call_id, direction, started_at, ended_at)` e o INSERT ignora conflito. Em tabela grande o índice trava escrita enquanto constrói: a fila segura os CDRs.
- **Duração calculada no worker.** `$TV(Sn)` é decimal e o Kamailio não faz aritmética com ele; o worker usa `round(fim - atendimento)`, igual ao INSERT direto.
- **Mensagem inválida** é descartada com log (`cdrs.message_discarded`) em vez de travar a fila.

## Consequences

- O Kamailio abre uma conexão AMQP por processo (cerca de 20). Com o broker fora, a reconexão acontece no timer, não no processo SIP: medido, a fase 2 leva os mesmos 35 s com o RabbitMQ parado ou não.
- O worker sai quando o canal do RabbitMQ fecha (o orquestrador o reinicia). Em dev nada o sobe de novo.
- Em produção o RabbitMQ publica `127.0.0.1:5672`, porque o Kamailio roda na rede do host.
- Fila parada com mensagens é sinal de worker fora: a profundidade de `cdr-insert` sai no `/monitoring/prometheus` (`hermes_cdr_queue_messages`).
