# Medições de performance

Banco descartável com 2 milhões de chamadas (30 dias, ~0,8 chamada/s), Postgres do compose de dev. Servidor real com 50 chamadas/s gera ~130 milhões por mês: os tempos "antes" abaixo crescem linear com o volume.

| Consulta | Antes | Depois | O que mudou |
|---|---|---|---|
| Total da listagem do CDR (31 dias) | 286 a 317 ms | 9 ms | Contagem para em 10.000 (`totalCapped`); tela mostra "10.000+" |
| Busca por trecho de número, rara | 656 ms | 2,5 ms | Índices trigram GIN em origem, destino e DID (migration 0016) |
| Só falhas (`answered_at` nulo) | 390 ms | 0,2 ms | Índice parcial por `started_at` (migration 0016) |
| Resumo do painel (4 agregados, 7 dias) | ~380 ms por refresh | 5 ms em cache | Redis 30 s, compartilhado entre painéis, com uma consulta só por janela |
| Listagem página 1 e página 500 | 0,3 e 3,6 ms | igual | Já usava o índice por `started_at` |
| Filtro por tenant | 110 ms (count) | 9 ms | Contagem limitada |

Custo dos índices novos: 3 GIN + 1 parcial somaram cerca de 10 s de construção e ~130 MB para 2 milhões de linhas (o índice trigram cresce com o volume). O INSERT do CDR é assíncrono e de poucos por segundo, então a escrita a mais não pesa; confirme no servidor com `scripts/load-test.sh`. Trecho de 1 ou 2 dígitos na busca não usa o índice (trigram pede 3).

## Kamailio: precisa de cache?

Não. O caminho da chamada (identificar conta, DID, tenant, rota, tronco, autenticar) lê só estruturas em memória carregadas das views `kam_*` (htable, drouting, dialplan, permissions, usrloc). A única ida ao banco é o INSERT assíncrono do CDR no fim da chamada. Redis no caminho da chamada só somaria latência de rede e um ponto de falha.

O que pesa é o **reload**: a view `kam_dr_rules` expande as rotas do grupo `lowest_cost` (rotas x prefixos de tarifa), então com muitas tarifas o reload do `drouting` cresce em tempo e em memória. Em dev as views levam menos de 1 ms. Antes de carregar uma tabela de tarifas completa:

1. Meça `EXPLAIN ANALYZE select * from kam_dr_rules` com as tarifas reais e confira `KAMAILIO_SHM_MB`.
2. Suba `KAMAILIO_FULL_RELOAD_SECONDS` (padrão 300) se o reload completo demorar: ele é só rede de segurança, as escritas já recarregam o alvo certo.
3. Se a view ficar lenta, materialize `kam_dr_rules` numa tabela mantida pela API (a regra continua a mesma, o custo sai do reload).

## Riscos que sobraram

- **CDR com o Postgres fora:** resolvido pelo ADR-0015 (fila durável `cdr-insert`, INSERT direto como reserva). Sobra o caso de RabbitMQ e Postgres fora ao mesmo tempo.
- **Resumo do painel em volume muito alto** (dezenas de milhões por semana): o cache esconde a consulta, mas o primeiro acesso de cada janela ainda agrega o período. O passo seguinte é uma tabela de agregados por hora (tenant, tronco, direção, código SIP) mantida pelo worker.
- **Cache do estado de listas auxiliares** (selects de tenant e tronco, até 100 itens): barato no banco hoje, sem ganho em cachear.

## Revisão de 2026-12-05 (depois da fila de CDR)

- **Views `kam_*`:** as 13 respondem em menos de 10 ms no dev (o tempo medido de ~40 ms é do `docker exec`). Nenhuma FK sem índice e nenhuma tabela com varredura sequencial dominante. Refazer com volume real: `kam_dr_rules` é a única que cresce com o número de tarifas (`lowest_cost`).
- **Frontend:** o maior chunk (`index`) tem 640 kB, 202 kB comprimido; o resto vem por rota (79 arquivos). Não vale mexer agora. Se crescer, separar `motion` e `zod` com `manualChunks` ajuda o cache entre deploys, não o tamanho.
- **Fila de CDR:** o worker grava até 200 CDRs por INSERT (100 ms de espera no máximo), então o volume previsto (poucas dezenas por segundo) vira poucas gravações por segundo. Medir com `scripts/load-test.sh` no servidor, junto do custo dos 4 índices novos do CDR.
- **RabbitMQ fora (medido):** com a publicação no timer, a fase 2 leva 35 s com ou sem o broker. Antes passava de 100 s. Com carga e broker pendurado (não só parado) ainda não medi.
