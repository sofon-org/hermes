# Plano de implementação

Termos seguem o [CONTEXT.md](../CONTEXT.md). Decisões de arquitetura estão em [docs/adr/](./adr/).

## Visão geral

```
                 ┌──────────── host network ────────────┐
Operadoras ◄────►│ Kamailio (SIP)  ◄──ng──►  RTPengine  │◄────► Contas SIP / PABX dos tenants
                 └──────┬───────────────────────────────┘
                        │ lê views (cache em memória) + grava CDR
                        ▼
API (Fastify) ──► Postgres ◄── workers ──► RabbitMQ / Redis
     │                                          │
     └── evento routing.changed ──► worker reload ──► Kamailio RPC (jsonrpcs)
Homer ◄── HEPv3 ── Kamailio
```

## Estrutura do repositório

```
hermes/
├── backend/              # Bun + Fastify 5 + Drizzle + Zod 4 + Scalar (arquitetura do crm-callcenter)
│   ├── src/modules/...   # auth, users, tenants, sip-accounts, dids, trunks, trunk-groups, route-plans, kamailio...
│   ├── src/worker.ts     # reload do Kamailio (depois: retenção, antifraude, IXC)
│   └── drizzle/          # migrations, incluindo as views kam_* do Kamailio
├── kamailio/             # Dockerfile + kamailio.cfg
├── rtpengine/            # Dockerfile + entrypoint
├── deploy/               # docker-compose de produção para o Dokploy
└── docs/
```

## Como o Kamailio enxerga o banco

A API (Drizzle) é dona das tabelas de domínio. O Kamailio nunca lê as tabelas de domínio direto: lê **views SQL** no formato que cada módulo espera, carregadas em memória e recarregadas via RPC ([ADR-0002](./adr/0002-kamailio-cache-em-memoria-reload-rpc.md)).

| Necessidade | Módulo Kamailio | Fonte (view) | Reload RPC |
|---|---|---|---|
| Senhas das contas SIP (HA1) | `htable` + `pv_auth_check` (flag HA1) | `kam_ht_acct` | `htable.reload` |
| Autenticação por IP | `permissions` | `kam_address` | `permissions.addressReload` |
| Domínios SIP dos tenants | `domain` | `kam_domain` | `domain.reload` |
| DIDs e destino do DID | `htable` | `kam_ht_did` | `htable.reload` |
| Status e limites do tenant e da conta | `htable` | `kam_ht_tenant`, `kam_ht_acct` | `htable.reload` |
| Destinos bloqueados (internacional e prefixos) | `dialplan` (dpid 2) | `kam_dialplan` | `dialplan.reload` |
| Reescrita por tronco (strip do 55, prefixo técnico, +) | `drouting` (strip, pri_prefix) | `kam_dr_gateways` | `drouting.reload` |
| Rotas, grupos de tronco e failover | `drouting` | `kam_dr_rules`, `kam_dr_gw_lists`, `kam_dr_gateways` | `drouting.reload` |
| Registro em operadoras | `uac` | `kam_uacreg` | `uac.reg_reload` |
| Limite de canais | `dialog` profiles | em memória | n/a |
| Contas registradas | `usrloc` (memória + write-back) | `location` | n/a |
| CDR | `acc` (CDR por dialog) | `cdrs` (particionada) | n/a |

A única tabela que o Kamailio escreve é `cdrs` (e `location` para sobreviver a restart). As views escondem os IDs CUID2 da API e expõem só o que cada módulo precisa.

## Andamento

| Fase | Status |
|---|---|
| 0. Fundação | Feita e validada no Docker local: OPTIONS responde `200 OK`, RTPengine `active` via RPC |
| 1. API dos cadastros | Feita e validada: todos os módulos, views `kam_*`, reload via RabbitMQ; caches conferidos no Kamailio por RPC; isolamento de tenant testado (404, 403, 400, 401) |
| 2. Chamadas de saída | Feita e validada: `scripts/test-phase2.sh` (16 cenários) contra o compose com o perfil `test` |
| 3. Chamadas de entrada | Feita e validada em dev: DID para conta ou IP, DID inexistente (404/1), tenant bloqueado (403/21), conta offline (480/20), ocupado (486/17, `test-phase2.sh`), limite de canais (503/34, `test-phase4.sh`) e operadoras fora (503/38). Falta anotar quais das 5 operadoras reais tocam a mensagem de cada motivo |
| 4. Limites e antifraude | Feita e validada: `scripts/test-phase4.sh` (11 cenários); alerta de fraude conferido à mão com `FRAUD_CALLS_PER_MINUTE=2` |
| 5. CDR e métricas | Feita e validada: CDR de toda chamada (atendida, recusada pelo Hermes ou pela operadora) gravado pelo Kamailio; `GET /cdrs`, `/cdrs/export`, `/metrics/channels`, `/metrics/summary`; partições mensais e retenção no worker |
| 6. Observabilidade e carga | Feita em dev: Homer capturando todo SIP (HEPv3); áudio G.711a passando pelo RTPengine; 1000 canais simultâneos (50 cps, 3000 chamadas) sem falha e com um CDR por chamada; backup e restore testados; usuário restrito do Kamailio testado; compose de produção, firewall e passo a passo em `deploy/`. Falta rodar num servidor de verdade |
| 7. IXC | Feita e validada com IXC falso (`scripts/fake-ixc.ts`, mesmo protocolo do crm-callcenter): bloqueio e desbloqueio refletem nas chamadas; bloqueio manual tem prioridade; IXC fora não muda nada. Falta validar contra o IXC de verdade |
| LCR, cobrança e BINA aberta | Feito e validado em dev: grupo de tronco `manual`, `lowest_cost` e `random`; tarifa por tronco com custo por minuto, taxa de discagem, mínimo e incremento (30/6); custo estimado e tarifa aplicada no CDR (ADR 0011); BINA aberta por conta (ADR 0012). `scripts/test-lcr.sh` e `scripts/test-bina.sh`. Fora: preço de venda, tarifa por horário, perfil de discagem por tenant |
| Destinos, plano de venda e margem | Planejado (`docs/plano-destinos-e-plano-de-venda.md`, ADR 0013): catálogo de destinos com pacote do Brasil, plano de venda por empresa com margem e edição em lote, custo e venda congelados no CDR. Fora: saldo, fatura, bloqueio por saldo |
| Restrições e limites por tenant e conta | Feito em dev (ADR 0025 e 0026), em três fatias, cada uma com migration, view `kam_*`, `kamailio.cfg`, API, tela e `scripts/test-*.sh` (`test-destinations.sh`, `test-limits.sh`, `test-cap.sh`); falta só a ação de liberar o teto no painel (a API `POST /tenants/:id/usage/release` existe): 1) destino bloqueado por tenant e conta e chave de internacional por tenant; 2) CPS (padrão 10) e limite por minuto configuráveis, com recusa e coluna `block_reason` no CDR; 3) teto de minutos por dia com reserva e recarga do CDR. Antes, o `User-Agent` de scanner conhecido já bane o IP na primeira mensagem (feito em dev, falta teste com tráfego). Fora: TLS e SRTP, IPs permitidos por conta, IPs banidos no nft, `Expires` e `Contact` do REGISTER, 404 igual para DID inexistente e bloqueado, higiene do host |
| Fila de CDR | Feito (ADR 0015): Kamailio publica o CDR no RabbitMQ (durável), worker grava em lote e idempotente; INSERT direto se o broker falhar. Validado em dev: worker parado (13 CDRs esperaram e foram gravados) e RabbitMQ parado (reserva gravou). Carga de 3000 chamadas, 50/s, 1000 canais: 0 falhas e 3000 CDRs. Publicação por `mqueue` e `rtimer`, sem bloquear o SIP. Falta medir o broker pendurado com carga |
| Backup do sistema | Feito (ADR 0019): exportar o banco inteiro cifrado e importar em sistema vazio pelo painel (menu Sistema, Backup). Validado em dev contra banco separado |
| Monitoramento | Feito (ADR 0014 e 0018, aba Infraestrutura com serviços, fila de CDR, tráfego SIP e IPs banidos): sonda OPTIONS dos troncos, ramais registrados, histórico de quedas, tela `/monitoring`, alerta por webhook e `/monitoring/prometheus`. Validado em dev: queda e volta de tronco com alerta no webhook. Falta medir no servidor com operadora real |
| Painel web | Feito para a equipe (super_admin), validado à mão contra o Docker local: login, tenants com contas SIP, DIDs, troncos, grupos, planos de rota com as rotas, destinos bloqueados, CDR com exportação CSV e painel de métricas. Fora: alertas de fraude, IXC, usuários e o portal do tenant. Falta o deploy (hoje só roda em dev) |

Aprendido na fase 1:
- A normalização para E.164 fica no script do Kamailio (regras do Brasil, com o DDD da conta); a reescrita por tronco saiu do dialplan e foi para o drouting (`strip` e `pri_prefix`).
- drouting descarta a rota inteira se um tronco do grupo tem host que não resolve: preferir IP no host do tronco.
- `uac.reg_reload` aceita uma chamada a cada 30 s; o reloader espera.
- Registro das contas (`usrloc`) fica só em memória na v1: num restart do Kamailio os telefones registram de novo.
- Falta um usuário Postgres próprio do Kamailio (só SELECT nas views e INSERT no CDR); em dev ele usa o `postgres`.

Aprendido na fase 2:
- Atribuir `$null` a um `$var` no Kamailio grava `0`: checar o `$sht(...) == $null` antes de copiar.
- `do_routing` quer inteiro: o grupo vem do htable como texto e passa por `{s.int}`.
- Telefone registrado que não responde (408 ou timeout) também vira 480 + Q.850 20.
- `uac.reg_reload` cedo demais é adiado em vez de segurar a fila de reloads (senão um PATCH de tronco travava todos os reloads por 30 s).
- Teste com sipp em container: cada execução precisa de porta e Call-ID próprios (o sipp é sempre o PID 1), e o CSV vai num arquivo novo a cada chamada (o volume do Docker no macOS lê arquivo reescrito com o tamanho antigo).
- Operadora que desafia o INVITE com 401/407 (tronco com REGISTER): o Kamailio responde uma vez com `uac_auth` usando o HA1, que vem nos `attrs` do gateway (`au`, `re`, `ha1`, migration 0008). Credencial recusada, ou tronco sem credencial, vira falha do tronco (failover e, no fim, 503/38): o desafio nunca chega a quem ligou. Testado em `scripts/test-trunk-auth.sh`.
- Emergência (190 a 199, 3 dígitos): vai como discado, sem E.164, `+`, `strip` nem `pri_prefix` do tronco (o `branch_route` devolve o número em todo branch, inclusive no failover), nunca é destino bloqueado e não conta no limite de canais. Precisa de uma rota de prefixo `19` no plano de rotas, apontando para o grupo da operadora que atende emergência. Tenant bloqueado continua sem chamar (inclusive emergência): decisão em aberto. Testado em `scripts/test-phase2.sh`.

Aprendido na fase 4:
- Limite de canais só conta chamada com operadora (saída para operadora, entrada vinda dela); chamada interna não consome.
- Limite de canais em dois níveis: teto do tenant e sublimite opcional da conta SIP, os dois valem juntos (ADR-0017).
- O perfil do dialog é marcado só depois do `do_routing` dar certo, logo antes do relay, para não sobrar diálogo órfão.
- CPS e contador por minuto usam chave com o segundo ou o minuto no htable (`<conta>::<tempo>`), que expira sozinha.
- Teste de banimento por IP precisa de IP fixo no container: o Docker reaproveita IPs, e um IP banido derrubaria os testes seguintes.
- Firewall do host (fase 6): liberar 5060 udp/tcp e a faixa RTP, bloquear 5071 e as portas de dados.

Aprendido na fase 5:
- O CDR sai dos eventos do dialog (`dialog:start`, `dialog:end`, `dialog:failed`) com insert assíncrono do `sqlops`. Para a recusa do próprio Hermes (bloqueio, limite, sem rota) virar CDR, o INVITE com CDR aberto é recusado com estado (`t_newtran` + `t_reply`).
- Todo valor vindo do SIP entra no INSERT por `{sql.val}` (escape) e `NULLIF(..., '')`; os tempos são gerados pelo Kamailio e vão direto.
- `$dlg_var` só guarda texto: número entra como `"" + valor`. `$var` não zera entre mensagens: `$var(cdr)` é zerado no início do roteamento.
- O tronco do CDR é o do último branch: chamada que passou por failover conta só para a operadora final no resumo por operadora.
- Teste com sipp: o CSV vai por variável de ambiente e é escrito dentro do container (arquivo por volume no macOS às vezes chega vazio). Isso explicava a instabilidade da fase 4.

Aprendido na fase 6:
- O padrão de 64 MB de memória compartilhada do Kamailio não basta para 1000 canais: `KAMAILIO_SHM_MB` (256 em dev, 512 em produção).
- Carga partindo de um IP e uma conta precisa de CPS e pike altos (`KAMAILIO_MAX_CPS`, `KAMAILIO_PIKE_DENSITY`); em produção os limites normais ficam.
- O heplify conecta primeiro num banco com o nome do usuário (`root`): `deploy/homer/init.sql` cria.
- `INSERT ... RETURNING` exige SELECT: o usuário do Kamailio só tem INSERT no CDR, e o Kamailio não usa RETURNING.
- A imagem do backend agora leva `drizzle/`, e o serviço `migrate` aplica as migrations a cada deploy.

Aprendido na fase 7:
- No Zod 4, campo com `.default()` dentro de `.partial()` volta preenchido: todo PATCH de tenant zerava o `ixcContractId`, e um PATCH de DID poderia apagar a conta de destino. Default só no schema de criação.
- Teste com sipp: `$RANDOM` repete os valores em cada `$(...)` (herda a semente), e Call-ID repetido vira retransmissão no Kamailio, que devolve a resposta antiga. Porta e Call-ID agora vêm de `/dev/urandom`.
- Regra de bloqueio e prioridade do bloqueio manual na ADR-0009.

## Fases

### Fase 0: Fundação (infra)

- Repositório com `api/`, `kamailio/`, `rtpengine/`, `deploy/`.
- Compose para o Dokploy: Postgres, Redis, RabbitMQ (rede interna); Kamailio e RTPengine com `network_mode: host` ([ADR-0003](./adr/0003-docker-host-network-rtpengine-userspace.md)).
- Imagem Kamailio (versão estável 6.x) com módulos Postgres; RTPengine userspace.
- Kamailio sobe, responde `OPTIONS` e fala com o RTPengine.

**Pronto quando:** `sipsak`/`sipp` recebe `200` em `OPTIONS` e o Kamailio aparece conectado ao RTPengine.

### Fase 1: API dos cadastros

- Base: auth JWT, RBAC (`super_admin`, `admin`, `user`), Scalar, Biome, testes.
- Módulos: tenants, sip-accounts (senha só armazenada como HA1), dids, trunks, trunk-groups, routes, blocked-destinations.
- Regras de validação: CallerID padrão precisa ser DID do tenant; sublimite da conta não passa do limite do tenant; domínio SIP único.
- Views `kam_*` como migration SQL.
- Evento `routing.changed` no RabbitMQ a cada escrita; worker `reload` agrupa eventos (debounce ~1s) e chama o RPC certo no Kamailio, com retry e alerta se falhar.

**Pronto quando:** criar, alterar e apagar tenant, conta, DID e tronco pela API reflete no Kamailio (`htable.dump`, `permissions.addressDump`, `domain.dump`, `uac.reg_dump`, e `drouting.reload` sem linhas `skipping` no log) sem restart.

### Fase 2: Chamadas de saída

- REGISTER com digest (HA1 via htable) e autenticação por IP; resolução do tenant pelo domínio SIP ou pelo IP.
- Normalização para E.164 com DDD padrão da conta.
- CallerID: só DID do tenant, senão troca pelo DID padrão.
- Bloqueio de destinos (internacional, 0300, 0900) antes de rotear.
- Chamada interna: destino é DID ou conta do mesmo tenant, entrega sem operadora.
- Rota por prefixo no `drouting`, grupo de tronco com failover em 5xx/timeout, reescrita por tronco.
- Troncos por IP e por REGISTER (`uac`).
- RTPengine em toda chamada, codecs G.711u/G.711a/G.729/GSM em repasse, `488` sem codec comum ([ADR-0004](./adr/0004-codec-so-repasse.md)).

**Pronto quando:** uma conta de teste liga para fixo e móvel por duas operadoras distintas, e o failover funciona derrubando a primeira.

### Fase 3: Chamadas de entrada

- Entrada aceita só de IPs de troncos cadastrados.
- DID resolve o destino (conta SIP via `lookup` ou IP).
- Respostas por motivo de falha com SIP + Q.850 ([ADR-0005](./adr/0005-anuncios-q850-e-servidor-so-audio.md)):

| Motivo de falha | SIP | Q.850 |
|---|---|---|
| Conta ou IP offline | `480` | 20 |
| Ocupado | `486` | 17 |
| DID inexistente | `404` | 1 |
| Tenant bloqueado | `403` | 21 |
| Limite de canais | `503` | 34 |
| Destino bloqueado | `403` | 21 |
| Operadoras falharam | `503` | 38 |

- `failure_route` com ponto de desvio para o futuro servidor de anúncios.

**Pronto quando:** cada motivo de falha é reproduzido em teste e a operadora de teste toca a mensagem certa (anotar quais das 5 operadoras tocam).

### Fase 4: Limites e antifraude

- `dialog` profiles: tenant entrada, tenant saída, conta entrada, conta saída.
- `pike` + `ratelimit` por IP e por conta; limite de CPS por conta.
- Bloqueio de IP após N falhas de autenticação (htable com expiração).
- Worker `fraud-alert`: evento quando uma conta passa de X chamadas por minuto.
- Firewall do host: SIP/RTP liberados, API só por VPN.

**Pronto quando:** `sipp` estoura limite e recebe `503`; SIPVicious contra o servidor é bloqueado.

### Fase 5: CDR e métricas

- `acc` com CDR por dialog gravando em `cdrs` particionada por mês ([ADR-0007](./adr/0007-cdr-direto-no-postgres.md)): tenant, conta, tronco, DID, origem, destino, início, atendimento, fim, duração, motivo de falha.
- Worker `retention`: cria partições futuras e remove/arquiva as com mais de 2 anos.
- API: listagem e filtros de CDR, exportação CSV, métricas (canais ativos via RPC `dlg.profile_get_size`, chamadas e ASR por operadora, falhas por motivo).

**Pronto quando:** 1000 chamadas `sipp` geram 1000 CDRs corretos e as métricas batem.

### Fase 6: Observabilidade e carga

- Homer (HEPv3 via `siptrace`).
- Teste de carga com `sipp`: 1000 canais simultâneos, medir CPU do RTPengine userspace.
- Backup do Postgres.

**Pronto quando:** 1000 canais sustentados por 1h sem perda de CDR e com CPU abaixo de 70%.

### Fase 7: Integração IXC

- Worker `ixc-sync` (polling a cada 5 min via RabbitMQ): atualiza o status do tenant pelo `ixc_contract_id`.
- Bloqueio barra só chamadas novas.

**Pronto quando:** inadimplir um contrato de teste no IXC bloqueia o tenant em até 5 minutos.

## Fora da v1

TLS/SRTP, transcoding, servidor de anúncios, HA ativo/passivo, Grafana, portal do tenant (o painel web da equipe existe, ver `frontend/`).
