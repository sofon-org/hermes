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
- Código em inglês, comentários e mensagens HTTP em pt-BR, sem travessão.
- Ciclo de import intencional, exceção à regra do crm: `dids.schema.ts` e `sip-accounts.schema.ts` importam um ao outro porque a FK é circular no banco (destino do DID e DID padrão de CallerID). As referências são preguiçosas (`(): AnyPgColumn =>`). Não quebrar: tirar o `.references` faz o `db:generate` apagar a FK, e o Drizzle não declara FK fora da tabela.

## Multi-tenant e papéis

- `super_admin`: equipe interna, sem tenant (CHECK no banco). `admin` e `user`: sempre com tenant.
- `lib/domain/roles.ts`: `assertTenantAccess` (outro tenant responde **404**, nunca 403) e `assertTenantManage` (escrita: super_admin ou admin do próprio tenant).
- Infra global (troncos, grupos, planos de rota, destinos bloqueados, tenants, escrita de DIDs): `superAdminOnly`.
- Contas SIP: aninhadas em `/tenants/:tenantId/sip-accounts`, admin do tenant escreve.
- Tenant bloqueado perde o painel (login e sessão) e as chamadas novas.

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
- Alvos e o que dispara cada um: tenants (domain, htable), contas (htable, permissions), DIDs (htable), troncos (drouting, permissions, dialplan, uac), grupos e rotas (drouting), bloqueios (dialplan).

## Alerta de fraude (fase 4)

- O Kamailio conta chamadas para operadora por conta por minuto (htable `callrate`). O worker lê via RPC a cada `FRAUD_POLL_SECONDS` e, acima de `FRAUD_CALLS_PER_MINUTE`, grava em `fraud_alerts` (um por conta por minuto, unique) e publica `fraud.alert` no exchange `hermes`. Lista em `GET /fraud-alerts` (super_admin).
- Só avisa, não bloqueia. Limite de canais, CPS (`MAX_CPS`), pike e banimento por falha de autenticação (`AUTH_FAIL_LIMIT`) ficam no Kamailio, configurados por env no compose.

## CDR e métricas (fase 5)

- Tabela `cdrs` particionada por mês (`drizzle/0006_cdrs.sql`), fora do schema Drizzle; o tipo para consulta é `src/db/external/cdrs.ts`. Quem grava é o Kamailio (route `CDR_WRITE`). Partição default nunca perde registro.
- Worker, por dia e no boot: cria as partições do mês atual e dos dois seguintes e apaga as mais velhas que `CDR_RETENTION_MONTHS` (padrão 24).
- `GET /cdrs` e `/cdrs/export` (CSV com `;`, BOM e proteção contra fórmula, até 50 mil linhas): período obrigatório de até 31 dias. Membro de tenant vê só o próprio; pedir outro tenant é 404.
- `GET /metrics/channels` (canais ativos via RPC `dlg.profile_get_size`; sem tenant, `dlg.stats_active`) e `/metrics/summary` (tentativas, ASR, ACD e minutos por direção, operadora e código SIP).

## IXC (fase 7, ADR-0009)

- `modules/ixc`: com `IXC_BASE_URL` e `IXC_TOKEN` ("id:token"), o worker lê o contrato de cada tenant com `ixc_contract_id` a cada `IXC_SYNC_SECONDS` (trava no Redis) e bloqueia ou desbloqueia. `POST /ixc/sync` (super_admin) roda na hora.
- Regra em `ixc.status.ts` (pura, testada): bloqueia se o contrato não é A ou a internet está em D, CM, CA ou FA.
- `tenants.blocked_by`: `manual` (PATCH do painel) nunca é desfeito pela sincronização; `ixc` é. Contrato não lido não muda nada; rodada que bloquearia mais de `IXC_MAX_BLOCK_RATIO` aborta.
- Schema de edição nunca reaproveita campo com `.default()` do de criação: no Zod 4 o default vale dentro de `.partial()` e o PATCH apagaria o valor.

## Testes

- Só unitários (`test:unit`). Cobrem o reloader (debounce, fila de lotes, uac adiado), as regras SIP (E.164, HA1, domínio), o escopo de tenant, a leitura dos contadores de fraude, o CSV do CDR e a retenção das partições.
- Chamadas de verdade: `scripts/test-phase2.sh`, `scripts/test-phase4.sh` e `scripts/test-phase7.sh` (com `scripts/fake-ixc.ts`) na raiz (sipp contra o compose com o perfil `test`).
- Fluxo HTTP e as views foram validados à mão contra o Docker local (ver `docs/plano-implementacao.md`, fase 1).
