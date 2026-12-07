# hermes backend

API e worker do Hermes. Arquitetura copiada do `crm-callcenter/backend` (mesmos `lib/`, `withErrorHandling`, `AppError`, cache Redis, RabbitMQ com publisher confirms, sessão JWT em cookie com jti no Redis). A diferença principal: aqui é multi-tenant.

## Comandos

| Comando | O que faz |
|---|---|
| `bun run dev` | API (`localhost:3334`, docs em `/docs` fora de produção) e worker juntos, o worker reinicia sozinho |
| `bun run typecheck` / `lint` / `test:unit` | Validação padrão (Biome no repo todo, só testes unitários) |
| `bun run db:generate` | Gera migration a partir do schema Drizzle |
| `bun run db:migrate` | Aplica as pendentes (mostra aplicadas, pendentes e o erro completo do Postgres) |
| `NEW_USER_PASSWORD='...' bun run user:create <email> "<nome>"` | Bootstrap do primeiro super_admin |
| `bun run worker` | Só o worker: consome `kamailio-reload` e faz o reload completo a cada 5 min |

## Regras

- Rotas sob `/api/v1` (`API_PREFIX`), exceto `/health` e `/docs`.
- **Nunca rodar `db:migrate`, `DROP`, `DELETE` amplo ou `docker compose down -v` sem o usuário pedir**, exceto no banco de dev recém-criado.
- IDs CUID2 (`text`), timestamps `timestamptz(3)` (`db/schema/columns.ts`). Enum sempre `pgEnum`, o Zod deriva de `.enumValues`.
- Toda env passa por `lib/env.ts` (lida na hora do acesso; `assertEnv()` no boot lista todas as inválidas). Variável vazia vale como ausente.
- Código em inglês, comentários em pt-BR, sem travessão. Erro da API é `AppError(code, status, { params })` com `code` do catálogo `lib/error-codes.ts`: a resposta leva `code`, `params` e `message` em **inglês**, e o painel traduz pelo `code` (`frontend/src/locales/*/errors.json`). Código novo no catálogo exige a chave nas duas línguas. Mensagem de schema Zod também é código do catálogo (parâmetros via `{ message, params }`); as padrão do Zod viram `zod.<code>`.
- Ciclo de import intencional, exceção à regra do crm: `dids.schema.ts` e `sip-accounts.schema.ts` importam um ao outro porque a FK é circular no banco (destino do DID e DID padrão de CallerID). As referências são preguiçosas (`(): AnyPgColumn =>`). Não quebrar: tirar o `.references` faz o `db:generate` apagar a FK, e o Drizzle não declara FK fora da tabela.

## Multi-tenant e papéis

- `super_admin`: equipe interna, sem tenant (CHECK no banco). `admin` e `user`: sempre com tenant.
- **Dono e administradores do sistema (ADR-0024):** `users.is_owner` (índice único parcial, CHECK exige `super_admin`) marca o dono, criado só pelo bootstrap. Os outros `super_admin` têm as mesmas permissões, menos mexer no dono: `assertCanManage` em `users.service.ts` lança `user.owner_protected`. `AuthUser.isOwner` vem do cache de sessão (`users:auth:<id>`): migration nova de campo da sessão pede limpar essas chaves no Redis.
- **Senha gerada:** `generatePassword` (`lib/security/password.ts`) dá 16 caracteres com minúscula, maiúscula, número e um de `!@#*-_=+?`, sem 0/O/1/l/I. Mude o alfabeto e o teste `password.test.ts` confere. Reset e criação (usuário, conta SIP) usam ela.
- **Migration:** as 0018 em diante são escritas à mão (snapshots do drizzle defasados): não use `db:generate`; crie o `.sql` e a entrada no `_journal.json` com `when` maior que a anterior.
- `lib/domain/roles.ts`: `assertTenantAccess` (outro tenant responde **404**, nunca 403) e `assertTenantManage` (escrita: super_admin ou admin do próprio tenant).
- Infra global (troncos, grupos, planos de rota, destinos bloqueados, tenants, escrita de DIDs): `superAdminOnly`.
- Contas SIP: aninhadas em `/tenants/:tenantId/sip-accounts`, admin do tenant escreve.
- Tenant bloqueado perde o painel (login e sessão) e as chamadas novas.
- **Escopo do `user` (ADR-0016):** `lib/domain/scope.ts` (`loadScope`, `inList`) devolve `null` para admin e super_admin e a lista de DIDs e contas SIP atribuídas para `user`. Todo caminho de leitura aberto a `user` aplica o escopo (DIDs, contas SIP, CDR); lista vazia vira `false`, nunca remove a condição. `/metrics/*` e `/users` são `tenantAdminOnly`. Novo recurso do tenant lido por `user`? Aplique o escopo ou feche a rota. DID que sai do tenant apaga `user_dids` à mão. CDR de quem não é super_admin sai sem tronco, IP, tarifa e custo.

- **Observação interna** (`internalNote`, migration 0020) em tenants, users, dids e sip_accounts: `lib/domain/internal-note.ts` (`internalNoteSchema`, `noteFor` devolve null para quem não é super_admin, `assertCanWriteNote` dá 403). Todo `toPublic*` dessas quatro tabelas recebe o ator. Campo novo só da equipe? Siga o mesmo caminho.

- **Primeiro acesso (ADR-0021):** `modules/bootstrap` (`GET /bootstrap/status`, `POST /bootstrap`, públicos e com rate limit) cria super_admin, plano de rotas vazio e `system_settings` (`sip_base_domain`, `default_route_plan_id`) numa transação com `pg_advisory_xact_lock`; com algum usuário responde 404. Em produção exige o header `x-bootstrap-token` (`BOOTSTRAP_TOKEN`). `GET` e `PATCH /system/settings` (super_admin) leem e alteram.

- **Versão (`GET /system/version`, super_admin):** `system.version.ts` devolve o `version` do `package.json` da imagem e o da `main` no GitHub (`GITHUB_REPO`, repo público, sem token; cache Redis 1 h, falha 5 min). `updateAvailable` quando a da main é maior. Para sinalizar versão nova: suba o `version` do `backend/package.json` no commit da release.

- **Modelo de tarifas do Brasil:** `bun scripts/gen-brazil-rates.ts` (em `backend/`, usa `exceljs`) escreve `frontend/public/modelos/tarifas-brasil.xlsx` e `.csv` no padrão do importador (`prefixo;custo;incremento;minimo;taxa`): 67 DDDs, fixo `55DDD` e móvel `55DDD9`. Os valores (0,045 fixo, 0,089 móvel, 30/6) são exemplo, não de operadora; mude as constantes do script e rode de novo.

## Segredos

- Senha de usuário: argon2id. Gerada pela API e devolvida **uma vez** (criar e reset), nunca escolhida por quem administra.
- Senha SIP: gerada pela API, devolvida uma vez; só o HA1 `md5(usuário:domínio:senha)` fica no banco. Por isso o domínio do tenant não muda depois que ele tem contas (409).
- Senha de REGISTER em operadora: só o HA1 `md5(usuário:realm:senha)`. Mudar usuário ou realm exige a senha de novo.

## Kamailio (ADR-0002)

- O Kamailio lê só as views `kam_*` (`drizzle/0002_kamailio_views.sql`), em memória. Escrita que afeta chamada chama `requestReload(...alvos)` (`modules/kamailio/kamailio.publisher.ts`), que publica em `kamailio-reload`.
- O worker agrupa os pedidos (debounce `KAMAILIO_RELOAD_DEBOUNCE_MS`), roda um lote por vez e chama o JSON-RPC (`KAMAILIO_RPC_URL`, header `X-Hermes-Token`). Falha devolve a mensagem à fila.
- Publicar é melhor esforço: a escrita já está no Postgres; o reload completo a cada 5 min corrige pedido perdido.
- `uac.reg_reload` só aceita uma chamada a cada 30 s: o reloader espera (`minIntervalMs`).
- **Migration que mexe em coluna lida por view `kam_*`:** o Postgres recusa `ALTER COLUMN ... TYPE` e rename em coluna usada por view. A migration precisa dar `DROP VIEW` nas views afetadas, alterar e recriar as views no mesmo arquivo (o `db:generate` não faz isso sozinho).
- **drouting descarta a rota inteira se um tronco do grupo tem host que não resolve.** Prefira IP no `host`.
- Os `attrs` do gateway (`kam_dr_gateways`) levam `trunk`, `fmt` e, nos troncos com REGISTER, `au`, `re` e `ha1`: é de lá que o `uac_auth` tira a credencial para responder o 401/407 da operadora. A coluna tem 255 caracteres e o parse é por `;` e `=`: usuário e realm longos ou com esses caracteres quebram.
- **Grupo `lowest_cost` (migration 0011):** `kam_dr_rules` expande cada rota do grupo: a regra base (prefixo da rota) leva `gwlist` inline ordenada pela tarifa que cobre o prefixo, e há uma regra extra por prefixo de tarifa mais longo que o da rota (lista de todos os troncos ativos ordenada por custo, tronco sem tarifa no fim na ordem manual). Grupo `manual` segue `#list_id`. **Migration 0012 (`random`):** o drouting roda com `sort_order 2` (global), então toda lista usa `;` entre grupos: manual e lowest_cost com um tronco por grupo, `random` com N grupos iguais com todos os troncos (sorteio por chamada); `gwlist` da view tem 1024 caracteres. `ADD VALUE` de enum e uso do valor na mesma transação não casam: compare o enum novo por `::text`. Mudou o `kamailio.cfg`? `docker compose up -d --build -V kamailio` (o `-V` renova o volume anônimo de `/etc/kamailio`, senão o cfg antigo segue valendo). Rota mais específica do mesmo plano não é sombreada. Mexeu na view? Rode `scripts/test-lcr.sh`. Tarifa e `ordering` recarregam só o `drouting`.
- Alvos e o que dispara cada um: tenants (domain, htable), contas (htable, permissions), DIDs (htable), troncos (drouting, permissions, dialplan, uac), grupos, rotas e tarifas (drouting), bloqueios (dialplan).

## Alerta de fraude (fase 4)

- O Kamailio conta chamadas para operadora por conta por minuto (htable `callrate`). O worker lê via RPC a cada `FRAUD_POLL_SECONDS` e, acima de `FRAUD_CALLS_PER_MINUTE`, grava em `fraud_alerts` (um por conta por minuto, unique) e publica `fraud.alert` no exchange `hermes`. Lista em `GET /fraud-alerts` (super_admin).
- Sem limite definido o alerta de volume só avisa. **Limites por tenant e conta (ADR-0025 e 0026):** destino bloqueado em três níveis (global, `tenants.blocked_prefixes`, `sip_accounts.blocked_prefixes`) e chave `tenants.allow_international` (desligada, o internacional é bloqueado; ligada, o tenant disca para o exterior; os prefixos de `blocked_destinations` sempre valem); CPS (`tenants.max_cps`, padrão 10, soma das contas; `sip_accounts.max_cps` é sublimite) e limite por minuto (`max_calls_per_minute`, vazio = só alerta). Tudo vai para as htables `tenant` e `acct` (chaves `::intl`, `::blk` regex pronto, `::cps`, `::cpm`) e é checado no `route[OUTBOUND]` do Kamailio. A API só deixa o `super_admin` editar (admin do tenant recebe 403 em conta SIP). Sublimite nunca passa do teto do tenant. Pike, ban por falha de autenticação (`AUTH_FAIL_LIMIT`) e limite de canais (ADR-0017) seguem no Kamailio.
- **Motivo de recusa (`cdrs.block_reason`):** `destination`, `cps`, `rate_limit` (e `minutes_cap`) ficam no CDR da tentativa. Mudou o INSERT? São três caminhos: JSON do `CDR_WRITE`, INSERT direto do `CDR_WRITE` e INSERT do `CDR_DRAIN`, mais `cdrMessageSchema`/`toCdrRow`. Os alertas `rate_limit` e `destination` (mais de 5 num minuto) saem do worker lendo o CDR (`scanRefusals`); `fraud_alerts.kind` separa os tipos e o unique é `(conta, tipo, janela)`. CPS não gera alerta.
- **Teto de minutos por dia (ADR-0026, migration 0025):** `tenants.max_daily_minutes` e `sip_accounts.max_daily_minutes` (vazio = sem teto; sublimite da conta nunca passa do tenant, só `super_admin` edita). O consumo vive na htable `usage` do Kamailio (segundos, chaves `t<tenant>::<dia>` e `a<conta>::<dia>`, dia local pelo `::tzoff` do tenant). Ela carrega da view `kam_ht_usage` (CDR de hoje) só no boot e **fica fora de `HTABLES`** de propósito: um `htable.reload` apagaria as reservas das chamadas em curso. `route[CAP_RESERVE]` reserva 60 s no INVITE (sempre contabiliza, mesmo sem teto) e `route[CAP_SETTLE]` troca pela duração real no fim do diálogo. Recusa: 403, Q.850 21, `block_reason = 'minutes_cap'`. Emergência não passa por aqui. `GET /tenants/:tenantId/usage` lê a htable; `POST /tenants/:tenantId/usage/release` (`sipAccountId` opcional) zera o dia por `htable.seti`. Alerta `minutes_cap`: um por conta por dia local, via `scanMinutesCap`. Reiniciar o Kamailio perde só reservas de chamadas em curso (o resto volta do CDR).
- **Teste ao vivo:** `scripts/test-destinations.sh`, `scripts/test-limits.sh` e `scripts/test-cap.sh` montam um tenant descartável (`scripts/lib/fixture.sh`) e desfazem tudo; `ADMIN_EMAIL` e `ADMIN_PASSWORD` por variável de ambiente.

## CDR e métricas (fase 5)

- Tabela `cdrs` particionada por mês (`drizzle/0006_cdrs.sql`), fora do schema Drizzle; o tipo para consulta é `src/db/external/cdrs.ts`. Quem grava é o Kamailio (route `CDR_WRITE`). Partição default nunca perde registro.
- Worker, por dia e no boot: cria as partições do mês atual e dos dois seguintes e apaga as mais velhas que `CDR_RETENTION_MONTHS` (padrão 24).
- `GET /cdrs` e `/cdrs/export` (com `estimatedCost` e `appliedRate`, calculados na leitura pela tarifa atual do tronco, fórmula `taxa + max(duração, mínimo) subido ao incremento / 60 * custo`: não é coluna, o INSERT é do Kamailio; só saída atendida; `format=csv|xlsx|pdf` (ADR-0020): CSV com `;`, BOM e proteção contra fórmula; CSV e XLSX saem em streaming por lotes keyset de 2000 (`cdrBatches`), sem teto de linhas (XLSX até o limite do Excel, 1.048.571 chamadas); PDF vem do `cdrs.report.ts` em memória, até 5000 linhas; datas no fuso do tenant): período obrigatório de até 31 dias. Membro de tenant vê só o próprio; pedir outro tenant é 404.
- `GET /metrics/channels` (canais ativos via RPC `dlg.profile_get_size`; sem tenant, `dlg.stats_active`) e `/metrics/summary` (tentativas, ASR, ACD e minutos por direção, operadora e código SIP).

## Fila de CDR (ADR-0015)

- O Kamailio publica cada CDR em `cdr.insert` (exchange `hermes`, fila durável `cdr-insert`); `modules/cdrs/cdrs.consumer.ts` valida (`cdrs.ingest.ts`), junta em lote (`cdrs.batcher.ts`, 200 itens ou 100 ms) e grava com `ON CONFLICT DO NOTHING` (índice único da migration 0017). Ack só depois do INSERT.
- O Kamailio não usa publisher confirms: a topologia (`cdrs.queue.ts`) é declarada pelo `db:migrate` (quando há `RABBITMQ_URL`) e pelo worker no boot. Sem a fila ligada ao exchange, a mensagem publicada some.
- No Kamailio o CDR vai para um `mqueue` (`mq_add`) e um `rtimer` de 1 s (`CDR_DRAIN`) publica; o processo SIP não toca no RabbitMQ. `rabbitmq_publish` devolve "true" até na falha: o fallback olha `$rc == 1` e então o timer remonta o INSERT do JSON e grava direto. Mexeu nas colunas? Há dois INSERTs no `kamailio.cfg` (fila cheia no `CDR_WRITE`, reserva no `CDR_DRAIN`), o `cdrMessageSchema` e o `toCdrRow`. Reiniciar o Kamailio perde até ~1 s de CDR que ainda não saiu do `mqueue`.
- A duração é calculada aqui (`round(fim - atendimento)`), não no Kamailio (`$TV(Sn)` é decimal). Mudou a coluna do `cdrs`? Mude o INSERT direto do `kamailio.cfg`, o `cdrMessageSchema` e o `toCdrRow` juntos.
- Worker sai quando o canal do RabbitMQ fecha: em produção o orquestrador reinicia; em dev, suba de novo (`bun src/worker.ts`).

## Performance (medições em `docs/performance-medicoes.md`)

- CDR: o total da listagem para de contar em `COUNT_CAP` (10.000, resposta com `totalCapped`); busca por número usa índices trigram (`pg_trgm`, migration 0016); "só falhas" tem índice parcial. Contar o período inteiro a cada página custava centenas de ms com 2 milhões de linhas.
- `GET /metrics/summary` fica 30 s no Redis (`hermes:metrics:summary:<tenant|all>:<janela from>:<janela to>`, janelas de 30 s para as requisições dividirem a chave) com uma consulta só por janela por processo.
- Kamailio não precisa de cache: o caminho da chamada é todo em memória. O custo está no reload; `KAMAILIO_FULL_RELOAD_SECONDS` (padrão 300) ajusta o reload completo de segurança.

## Monitoramento (ADR-0014)

- Tronco: sonda OPTIONS do módulo `dispatcher` (view `kam_dispatcher`, só mede, não roteia); ramal: registros do `usrloc` (`ul.dump`). O worker roda `runMonitoringCycle` a cada `MONITOR_POLL_SECONDS`, compara com `monitor_state` e grava `monitor_events` (`monitoring.plan.ts` é puro e testado; `monitoring.parse.ts` lê o JSON dos RPCs).
- A view `kam_dispatcher` entrega `flags = 1` para tronco caído em `monitor_state`: sem isso o `dispatcher.reload` (a cada edição de tronco e no reload completo) zeraria a queda. Ela precisa de `GRANT SELECT ON monitor_state` para o usuário do Kamailio (`deploy/kamailio-role.sql`).
- `ds_ping_reply_codes` não inclui o 408 (timeout gerado pelo próprio Kamailio): incluir esconderia a queda. Sipp de dev precisa de `-aa` para responder OPTIONS.
- Alerta: `MONITOR_WEBHOOK_URL` (Discord/Slack). `GET /monitoring/prometheus` com `Authorization: Bearer $METRICS_TOKEN` (404 sem token). Rotas `/monitoring/overview|extensions|events|tenants` são super_admin. O overview traz por tronco `detail`, `uptime` (48 blocos de 30 min, `monitoring.uptime.ts`, derivado de `monitor_events`), `failedCalls24h` e `recentChanges`; `/monitoring/tenants` agrupa ramais por empresa (`search`, `problems=true`).
- Saúde da infraestrutura (ADR-0018): `GET /monitoring/infra` e `POST /monitoring/infra/unban` (super_admin) em `monitoring.infra.ts` (leitura na hora, sem tabela) e `monitoring.infra.parse.ts` (parsers puros, testados). `stats.get_statistics` quer o nome sem grupo (`rcv_requests`). `AUTH_FAIL_LIMIT` aqui só marca no painel quem passou do limite: mantenha igual ao do Kamailio.
- Migration manual no journal: o `when` precisa ser maior que o da anterior, senão o Drizzle ignora a migration sem erro.

## Backup do sistema (ADR-0019)

- `/system/export` (pg_dump custom cifrado em AES-256-GCM com a senha do corpo) e `/system/import` (corpo `application/octet-stream` em stream, senha no header `x-backup-password`) são só `super_admin`. `/system/status` diz se o sistema está vazio.
- Import: só sem empresas (409), decifra para arquivo temporário e confere a tag antes de tocar no banco, converte o dump em SQL (`pg_restore --file`) e roda no `psql --single-transaction` depois de recriar os schemas `public` e `drizzle`. `pg_restore --clean` não serve: falha em `cdrs` particionada. Depois roda `src/db/migrate.ts`, apaga `auth:*`, `users:auth:*` e `hermes:*` do Redis e pede reload completo ao Kamailio.
- Precisa de `pg_dump`, `pg_restore` e `psql` (a imagem instala `postgresql18-client`; em dev, `PG_BIN_DIR`). A senha do banco vai por `PG*` no ambiente, nunca em argumento.

## IXC (fase 7, ADR-0009)

- `modules/ixc`: com `IXC_BASE_URL` e `IXC_TOKEN` ("id:token"), o worker lê o contrato de cada tenant com `ixc_contract_id` a cada `IXC_SYNC_SECONDS` (trava no Redis) e bloqueia ou desbloqueia. `POST /ixc/sync` (super_admin) roda na hora.
- Regra em `ixc.status.ts` (pura, testada): bloqueia se o contrato não é A ou a internet está em D, CM, CA ou FA.
- `tenants.blocked_by`: `manual` (PATCH do painel) nunca é desfeito pela sincronização; `ixc` é. Contrato não lido não muda nada; rodada que bloquearia mais de `IXC_MAX_BLOCK_RATIO` aborta.
- Schema de edição nunca reaproveita campo com `.default()` do de criação: no Zod 4 o default vale dentro de `.partial()` e o PATCH apagaria o valor.

## Testes

- Só unitários (`test:unit`). Cobrem o reloader (debounce, fila de lotes, uac adiado), as regras SIP (E.164, HA1, domínio), o escopo de tenant, a leitura dos contadores de fraude, o CSV do CDR e a retenção das partições.
- Chamadas de verdade: `scripts/test-phase2.sh`, `scripts/test-phase4.sh` e `scripts/test-phase7.sh` (com `scripts/fake-ixc.ts`) na raiz (sipp contra o compose com o perfil `test`).
- Fluxo HTTP e as views foram validados à mão contra o Docker local (ver `docs/plano-implementacao.md`, fase 1).
