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

## Carga de sinalização (2026-12-05, dev no Mac, Kamailio emulado)

### Ambiente e método

- **Máquina:** MacBook com Apple M4 (10 núcleos, 16 GB), macOS 27.2.1. O Docker roda numa VM Linux (aarch64) com apenas **2 vCPUs e ~2 GB de RAM**, e essa VM dividia tudo: Kamailio, RTPengine, Postgres, Redis, RabbitMQ, Homer, a operadora falsa e o próprio gerador de carga (sipp).
- **Kamailio emulado:** a imagem oficial só existe em amd64, então no Mac ele roda sob emulação (`platform: linux/amd64`), bem mais lento que nativo. RTPengine em userspace, sem módulo de kernel.
- **Gerador:** sipp em container na rede `hermes_net`, uma única conta (1001) autenticada por digest, chamadas de saída para a operadora falsa (sipp UAS, 172.30.0.50), 20 s cada, sem áudio. Pico de canais = chamadas/s x 20.
- **Configuração:** Kamailio com `KAMAILIO_MAX_CPS` e `KAMAILIO_PIKE_DENSITY` em 100000 (tudo parte de um IP e uma conta; em produção ficam os limites normais), 8 processos SIP (`children=8`), faixa RTP do dev (`30000-40000`). API e worker rodando no mesmo Mac, fora do Docker.
- **Coleta:** `docker stats` a cada 10 s durante o teste. CPU é percentual de **um núcleo** da VM (100% = 1 vCPU cheia). O número de canais vem do `dlg.stats_active` do Kamailio e os CDRs são contados pela API ao fim.
- **Reprodução:** subir o stack com `docker compose --profile test`, criar empresa, contas 1001 e 1002, DID, dois troncos (um morto e a operadora falsa), grupo e rota `55`, e rodar `CPS=<n> TOTAL=<n> DURATION_MS=20000 scripts/load-test.sh`.

### O que esperar numa VPS

Este é o pior cenário de hardware para o Kamailio: emulação de CPU, 2 vCPUs compartilhadas com o gerador de carga e com todos os outros serviços. Numa VPS Linux x86 o Kamailio roda nativo (sem o custo da emulação) e o gerador de carga sai da máquina, então o ponto de saturação deve subir bastante. Não há medição para provar isso: o número acima é o piso, não a previsão. Refaça o `scripts/load-test.sh` na VPS (de outra máquina, com o sipp apontando para o IP público) antes de prometer capacidade, medindo também mídia com áudio real, que aqui não foi testada.

`scripts/load-test.sh`, 20 s por chamada, da conta 1001 para a operadora falsa (failover do tronco morto desligado), Kamailio com CPS e pike altos. CPU e memória são do `docker stats` no pico (os containers dividem o mesmo Mac, então servem de comparação entre degraus, não de dimensionamento).

| Chamadas/s | Chamadas | Pico de canais | Completas | CDRs | Kamailio CPU / mem | RTPengine CPU / mem | Postgres CPU |
|---|---|---|---|---|---|---|---|
| 50 | 3000 | 1001 | 3000 | 3000 | 38% / 161 MiB | 7% / 94 MiB | até 2% |
| 100 | 6000 | 2000 | 5997 | 5997 | 44% / 181 MiB | 10% / 169 MiB | até 1% |
| 200 | 8000 | 4003 | 7997 | 7997 | 62% / 197 MiB | 10% / 215 MiB | até 3% |

- Um CDR por chamada aceita em todos os degraus. As poucas falhas do sipp dessa primeira rodada estão explicadas na suíte completa abaixo.
- **Bug achado e corrigido:** no primeiro teste a 100 chamadas/s faltaram 60 CDRs e o Kamailio logou 59 `runaway while (more than 100 loops)`. O padrão do Kamailio é 100 iterações por `while`; o `CDR_DRAIN` drena até 500 por segundo e, acima de ~100 CDRs/s, abortava e perdia o CDR que o `mq_fetch` já tinha tirado da fila. Corrigido com `max_while_loops=1000`; refeito o degrau: 0 erros, CDRs iguais às chamadas.
- **Limite de portas do RTPengine:** no pico de 4000 canais (degrau de 200/s) o RTPengine logou `Ran out of ports` com a faixa do dev (`30000-40000`, 10 mil portas) e o Kamailio `no available proxies`. A faixa de produção (`10000-30000`) dá o dobro, mas cada chamada gasta 2 portas por perna e por fluxo: com ~4 portas por chamada, 20 mil portas seguram cerca de 5000 chamadas ao mesmo tempo. Para mais que isso, alargue `RTP_PORT_MIN/MAX` (e `RTP_MIN/RTP_MAX` do `firewall.nft`). O teste não envia áudio, então a CPU de mídia real de G.711 em volume ainda não foi medida.

### Suíte completa (`scripts/load-suite.sh`)

Mesmo ambiente acima, 18 minutos no total, um CDR conferido por chamada completa. A suíte guarda a saída do sipp, a série de CPU e memória (a cada 4 s) e o resumo. A operadora falsa tinha o log de mensagens zerado antes de cada cenário (ele chegou a 139 MB e pesava no teste anterior).

| Cenário | Chamadas/s | Chamadas | Pico de canais | Completas | Falhas sipp | CDRs | Kamailio CPU pico | Kamailio mem | RTPengine CPU pico | Postgres CPU pico |
|---|---|---|---|---|---|---|---|---|---|---|
| ramp-50 | 50 | 2000 | 1002 | 2000 | 0 | 2000 | 36% | 180 para 181 MiB | 6% | 2% |
| ramp-100 | 100 | 4000 | 2002 | 4000 | 0 | 4000 | 45% | 180 para 182 MiB | 7% | 2% |
| ramp-200 | 200 | 8000 | 4003 | 8000 | 0 | 8000 | 46% | 182 para 196 MiB | 8% | 2% |
| ramp-300 | 300 | 12000 | 4503 | 11995 | 5 | 11995 | 50% | 196 para 224 MiB | 11% | 3% |
| failover-20 (tronco morto ligado) | 20 | 600 | 208 | 600 | 0 | 600 | 17% | 219 para 220 MiB | 5% | 4% |
| media-20 (G.711a real) | 20 | 400 | 246 | 400 | 0 | 400 | 14% | 220 MiB | 32% | 2% |
| rabbit-pausado (25 s no meio) | 50 | 3000 | 1007 | 3000 | 0 | 3000 | 37% | 221 para 223 MiB | 8% | 3% |
| rabbit-parado (25 s no meio) | 50 | 3000 | 1007 | 3000 | 0 | 3000 | 39% | 224 para 227 MiB | 8% | 5% |
| soak-25 (5 min) | 25 | 7500 | 507 | 7500 | 0 | 7500 | 23% | 227 para 228 MiB | 6% | 4% |

O que a suíte mostrou:

- **Sinalização escala bem:** de 50 para 300 chamadas/s (1000 para 4500 canais) o Kamailio passou de 36% para 50% de um núcleo, mesmo emulado. CPU não é o limite aqui.
- **Failover funciona sob carga:** com o tronco morto primeiro no grupo, as 600 chamadas completaram pela operadora viva (cada uma espera ~5 s no tronco morto, por isso 208 canais para 20 chamadas/s).
- **Áudio custa muito mais que sinalização:** com áudio real o RTPengine usou 32% de CPU com só 246 canais, contra 8% com 4000 canais sem áudio. Extrapolando de forma linear (só uma estimativa), uns 0,13% de um núcleo por canal, ou ~1,3 núcleo para mil canais com áudio. É a mídia, não o SIP, que define o tamanho da VPS.
- **RabbitMQ pausado ou parado no meio da carga não perde CDR:** 3000 chamadas, 3000 CDRs nos dois casos. Na parada o Kamailio logou ~1100 erros de reconexão por tipo, a reserva (INSERT direto) e a fila durável seguraram tudo, e depois da parada o worker reconectou sozinho (`cdr-insert` com 0 mensagens e 1 consumidor).
- **Sem vazamento de memória visível:** no soak de 5 minutos o Kamailio ficou em 227 para 228 MiB e o RTPengine estável. A diferença de 180 para 228 MiB ao longo da suíte inteira é o cache e as estruturas enchendo no começo.
- **Falhas do sipp:** só 5 chamadas, no degrau de 300/s, todas `Dead call` com `404 Not here` no BYE final (a chamada já tinha sido atendida e gravada). Coincidem com o esgotamento de portas descrito abaixo, mas não provei a ligação. As 3 falhas da rodada anterior (100 e 200/s) não se repetiram: nesta suíte os dois degraus deram 0. A diferença é o log de 139 MB da operadora falsa, que agora é zerado, mas isso é hipótese.

**Risco achado: sem portas, a chamada segue sem mídia.** A partir de ~3000 canais a faixa de portas do dev (10 mil) esgotou: o RTPengine logou `Ran out of ports` 3050 vezes a 200/s e 4988 vezes a 300/s, e o Kamailio `no available proxies`. As chamadas completaram mesmo assim (200 OK). O `kamailio.cfg` ignora o retorno do `rtpengine_manage`, então quando o RTPengine falha o INSERT segue com o SDP original do cliente, e o resultado em produção seria áudio mudo ou de uma via sem nenhum erro visível. Recomendação: tratar a falha do `rtpengine_manage` no INVITE inicial com 503 e Q.850 34 (como o limite de canais) para o failover e o CDR mostrarem o problema, e alargar a faixa de portas conforme a conta de ~4 portas por chamada.

Reprodução: `P1=... P2=... RESULTS=/caminho scripts/load-suite.sh [ramp failover media rabbit soak]`, com os mesmos pré-requisitos do `load-test.sh`.
