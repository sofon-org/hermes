# Saúde da infraestrutura na tela de Monitoramento

A tela `/monitoring` tem duas abas: **Telefonia** (troncos, ramais e histórico de quedas, ADR-0014) e **Infraestrutura**. Esta ADR cobre a segunda. Ela responde "o Hermes está saudável?" e "alguém está atacando ou martelando o SIP?", sem precisar abrir o Homer, o painel do RabbitMQ ou o log do Kamailio.

## O que a aba mostra

`GET /monitoring/infra` (super_admin) lê tudo na hora, sem gravar nada; o painel consulta a cada 10 s e só enquanto a aba está aberta.

- **Serviços:** PostgreSQL (`select 1`), Redis (`ping`), RabbitMQ (declara a fila de CDR), Kamailio (`core.uptime`), RTPengine (`rtpengine.show`: ativo, parcial ou fora) e worker (o monitoramento não grava checagem há mais de 4 ciclos). Cada um com latência ou o motivo da falha.
- **Carga e capacidade:** CDRs esperando na fila e consumidores (0 = worker fora), canais ativos, requisições SIP por segundo, memória compartilhada do Kamailio, tempo ligado, latência p95 e 5xx da API.
- **Rede e bloqueios:** IPs banidos pelo pike (flood), IPs com falha de autenticação (contagem contra `AUTH_FAIL_LIMIT`) e tráfego SIP por IP na janela atual do pike. O super_admin pode **liberar** um IP (`POST /monitoring/infra/unban`), com confirmação na tela.

## Decisões

- **Leitura direta, sem tabela nova.** Os dados já existem no Kamailio (RPC `htable.dump`, `pike.top`, `stats.get_statistics`, `core.shmmem`) e nas dependências. Não há histórico: é retrato do momento. Série temporal fica no Prometheus (`/monitoring/prometheus`), se um dia for preciso.
- **Cada leitura falha sozinha.** `safeRead` devolve `null` e o campo some, em vez de derrubar a resposta inteira. Kamailio fora faz o card dele (e o do RTPengine) ficar vermelho, não a tela quebrar.
- **Taxa de SIP por segundo** é a diferença entre duas leituras, guardada em memória no processo da API. A primeira leitura vem vazia, e uma queda do contador (reinício do Kamailio) também zera a taxa.
- **Tráfego por IP é só o do pike.** O pike só olha clientes (operadoras ficam de fora, ADR-0002) e só guarda a janela atual. Não é histórico de consumo de banda: banda de rede é do host, e fica para o monitor da VPS.
- **`AUTH_FAIL_LIMIT` existe também no backend** (padrão 30, mesmo valor do Kamailio) só para o painel marcar quem passou do limite. Em produção o `.env` do compose já é compartilhado; em dev, mantenha os dois iguais.
- **Liberar IP apaga as duas chaves** (`ipban` e `authfail`) e é idempotente: chave que já expirou não dá erro. Se o IP continuar atacando, o pike bane de novo.
- **Fila de CDR:** `down` sem consumidor ou sem broker, `degraded` acima de 100 mensagens (`CDR_QUEUE_WARN`).

## Consequences

- O endpoint faz uma dezena de RPCs e consultas por chamada. Com vários painéis abertos, são poucas por segundo, mas ele não deve entrar em alerta externo com intervalo curto: para isso use o Prometheus.
- Mudou o nome de uma htable (`ipban`, `authfail`) ou do perfil do pike no `kamailio.cfg`? Atualize `monitoring.infra.ts` junto.
- O RPC `stats.get_statistics` espera o nome sem grupo (`rcv_requests`); com o prefixo (`core:rcv_requests`) devolve lista vazia sem erro.
