# Hermes

Plataforma de SIP trunking para empresas clientes de um provedor. Alternativa ao MagnusBilling, sem Asterisk: Kamailio roteia a sinalização, RTPengine repassa a mídia e uma API com painel web cuida de cadastro, rotas, tarifas, CDR e monitoramento.

## O que faz

- Multiempresa (tenants), cada uma com domínio SIP próprio, contas SIP (usuário e senha ou IP), DIDs em estoque e limite de canais.
- Rotas de saída por prefixo, com grupos de tronco e LCR por custo (`lowest_cost`), tarifa por minuto com mínimo e incremento.
- CDR com fila durável (Kamailio publica no RabbitMQ, o worker grava), exportação em CSV, Excel e PDF, fuso por empresa.
- Monitoramento de troncos, ramais e infraestrutura, com aviso por webhook.
- Backup e restauração cifrados, primeiro acesso guiado (`/setup`), portal da empresa em `/portal`.

## Estrutura

| Pasta | O que é |
|---|---|
| `backend/` | API e worker: Bun, Fastify 5, Drizzle, PostgreSQL, Redis, RabbitMQ, Zod 4, Scalar |
| `frontend/` | Painel: Vite, React 19, TanStack Router e Query, shadcn/ui, Tailwind v4 |
| `kamailio/` | SIP proxy 6.0, configurado só por env |
| `rtpengine/` | Proxy de mídia (userspace; modo kernel opcional na VPS, ADR-0022) |
| `deploy/` | Produção no Dokploy: compose, firewall, backup, Homer |
| `scripts/` | Testes SIP e de carga com sipp |
| `docs/` | ADRs (`docs/adr/`), plano por fases, medições e checklist da VPS |

Glossário em [CONTEXT.md](CONTEXT.md). Instruções por pasta em `backend/CLAUDE.md` e `frontend/CLAUDE.md`.

## Rodar em desenvolvimento

Requisitos: Docker, Bun.

```bash
docker compose up -d                  # Postgres, Redis, RabbitMQ, RTPengine e Kamailio (127.0.0.1)
cd backend && bun install
bun run db:migrate                    # antes do Kamailio, que carrega as views kam_* no boot
bun run dev:api                       # API em localhost:3334
bun run worker                        # CDR, reload do Kamailio e monitoramento
cd ../frontend && bun install && bun run dev   # painel em http://127.0.0.1:5180
```

Abra o painel por `127.0.0.1`, não por `localhost`. Num banco vazio, o login leva à tela `/setup` (dois passos: conta do administrador com checagem da senha em tempo real, depois domínio SIP e plano de rotas), que cria o primeiro `super_admin`, o dono do sistema. Mais administradores saem de Usuários, aba Administradores. O painel e a landing abrem em inglês (ou no idioma do navegador) e trocam para pt-BR pelo seletor (ADR-0023).

Perfis opcionais: `--profile test` (operadora falsa com sipp) e `--profile homer` (captura SIP, painel em `localhost:9080`). No Mac o Kamailio roda emulado (`linux/amd64`).

Mudou o `kamailio.cfg`? Suba com `docker compose up -d --build -V kamailio`.

## Testes

```bash
cd backend && bunx tsc --noEmit && bun run test:unit
cd frontend && bun run typecheck && bun run test
scripts/test-phase2.sh                # e test-phase4, test-phase7, test-lcr, test-trunk-auth, test-bina
```

## Carga e performance

Resultados medidos num Mac (Apple M4) com o Docker limitado a 2 vCPUs e 2 GB de RAM, Kamailio emulado (amd64 sobre ARM) e o gerador de carga na mesma VM. É o pior cenário: numa VPS Linux o Kamailio roda nativo e o ponto de saturação deve subir bastante, mas isso ainda não foi medido.

| Teste | Resultado |
|---|---|
| Sinalização 50/s (`scripts/load-test.sh`) | 3000 chamadas, pico de 1001 canais: 0 falhas, 3000 CDRs. Kamailio 38% de CPU e 161 MiB |
| Sinalização 100/s | 6000 chamadas, pico de 2000 canais: 5997 completas, 5997 CDRs. Kamailio 44% e 181 MiB |
| Sinalização 200/s | 8000 chamadas, pico de 4003 canais: 7997 completas, 7997 CDRs. Kamailio 62% e 197 MiB. Faixa de portas do RTPengine no dev (10 mil) esgotou |
| CDR com 2 milhões de linhas | Total da listagem 9 ms (era ~300), busca por trecho de número 2,5 ms (era 656), só falhas 0,2 ms (era 390), resumo do painel 5 ms em cache |
| Views `kam_*` | As 13 respondem em menos de 10 ms |
| Fila de CDR | Worker parado: 13 CDRs esperaram e foram gravados. RabbitMQ parado: o INSERT direto assumiu |

A suíte completa (`scripts/load-suite.sh`) cobre rampa até 300/s (4500 canais), failover, áudio G.711, RabbitMQ pausado e parado no meio da carga e soak de 5 minutos: um CDR por chamada completa em todos, sem vazamento de memória, mídia com áudio custando muito mais CPU que sinalização, e o risco de chamada sem áudio quando o RTPengine fica sem portas. A carga de 100/s achou um bug do `CDR_DRAIN` que perdia CDRs (corrigido com `max_while_loops`). Detalhes, ambiente e método em [docs/performance-medicoes.md](docs/performance-medicoes.md).

Carga com um IP e uma conta exige CPS e pike altos no Kamailio (`KAMAILIO_MAX_CPS`, `KAMAILIO_PIKE_DENSITY`); veja o cabeçalho de `scripts/load-test.sh`. 

## Produção

Passo a passo em [deploy/README.md](deploy/README.md) e checklist em [docs/checklist-vps.md](docs/checklist-vps.md). Em produção o primeiro acesso exige `BOOTSTRAP_TOKEN` no `.env`.

Nunca rode `docker compose down -v` nem migration fora do banco de dev sem decidir antes.
