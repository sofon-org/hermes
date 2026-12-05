# Monitoramento de troncos e ramais por sonda do Kamailio

O estado de um **tronco** vem de uma sonda OPTIONS feita pelo próprio Kamailio (módulo `dispatcher`, a cada 15 s). Só o timeout derruba: qualquer resposta SIP da operadora, até 4xx e 5xx, conta como viva. O dispatcher não roteia nada (o roteamento continua no `drouting`); a view `kam_dispatcher` só entrega a lista de destinos. O estado de um **ramal** (conta SIP com senha) vem do `usrloc`, lido pelo RPC `ul.dump`: tem contato registrado, está online. Conta por IP não registra e não entra.

Um job do worker (`MONITOR_POLL_SECONDS`, 15 s) lê os dois RPCs, compara com `monitor_state` e grava cada mudança em `monitor_events` com a duração do estado anterior. A API só lê essas tabelas: `GET /monitoring/overview`, `/extensions` e `/events` (super_admin), mais `/monitoring/prometheus` por token (`METRICS_TOKEN`, desligado sem ele).

## Decisões

- **Sonda no Kamailio, não na API.** A API pode não alcançar a operadora, e a operadora autoriza o IP do Kamailio. Sondar de lá mede o caminho real da chamada.
- **A queda sobrevive ao reload.** `dispatcher.reload` zera o estado dos destinos, e o reload completo roda a cada 5 min. A view entrega `flags = 1` (inativo) para o tronco que `monitor_state` tem como caído, então o reload preserva a queda e só um OPTIONS respondido a desfaz.
- **Alerta por webhook** (`MONITOR_WEBHOOK_URL`, formato Discord e Slack): um aviso por queda e por volta de tronco. Ramal só avisa em queda em massa (`MONITOR_MASS_DROP_THRESHOLD` juntos numa rodada), porque telefone desligado à noite é normal. Primeira leitura de ramal offline não vira evento.
- **A sonda não decide rota.** Tronco caído continua no `drouting` e o failover por timeout segue valendo. Pular tronco caído por antecipação fica para depois.
- `ds_ping_reply_codes` exclui o 408: é o código que o Kamailio gera no timeout, e incluí-lo como "vivo" esconderia a queda.

## Consequences

- A sonda vira tráfego novo para a operadora: um OPTIONS por tronco a cada 15 s. Operadora que bloqueia OPTIONS aparece como caída: tire o tronco do monitoramento inativando-o.
- Sem worker rodando não há checagem: a tela avisa quando a última passa de 1 min.
- Migration nova que cria view lida pelo Kamailio precisa do `GRANT SELECT` no `deploy/kamailio-role.sql` (a `kam_dispatcher` lê `monitor_state`).
- No dev, o sipp das operadoras falsas roda com `-aa` para responder OPTIONS.
