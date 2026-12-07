# hermes

Softswitch SIP para provedores que atendem empresas clientes (SIP trunking), feito com Kamailio, RTPengine, Docker e TypeScript. Glossário em `CONTEXT.md`, decisões em `docs/adr/`, plano por fases em `docs/plano-implementacao.md`.

| Pasta | O que é | Doc |
|---|---|---|
| `backend/` | API e worker: Bun, Fastify 5, Drizzle, PostgreSQL, Redis, RabbitMQ, Zod 4, Scalar (arquitetura do crm-callcenter) | `backend/CLAUDE.md` |
| `kamailio/` | SIP proxy (imagem oficial 6.0), configurado só por env | `kamailio/kamailio.cfg` |
| `rtpengine/` | Proxy de mídia, userspace ou kernel opcional (Debian trixie) | `rtpengine/entrypoint.sh` |
| `frontend/` | Painel web da equipe: Vite, React 19, TanStack Router e Query, shadcn/ui, Tailwind v4 | `frontend/CLAUDE.md` |
| `landing/` | Landing de apresentação: Vite, React 19, Tailwind v4, shadcn/ui e MagicUI (Dither, bento grid). `cd landing && bun install && bun run dev` abre em `127.0.0.1:5190`. Inglês e pt-BR (`src/content`, seletor "BR" na barra). Documentação em `#/docs` (rota por hash, sem roteador): Markdown em `landing/src/docs/pt-BR` e `/en` (mesmos nomes), lista em `src/docs/pages.ts`; página nova = um `.md` em cada idioma mais uma linha por idioma no `pages.ts`. Só conteúdo real: números vêm de `docs/performance-medicoes.md` | |
| `deploy/` | Produção no Dokploy: compose, `.env.example`, firewall, backup, usuário restrito do Kamailio e Homer | `deploy/README.md` |
| `scripts/` | Testes SIP: `bun scripts/sip-options.ts`, `scripts/test-phase2.sh`, `test-phase4.sh`, `test-phase7.sh` (com `fake-ixc.ts`), `test-lcr.sh` (grupo por custo, cria e apaga o que usa pela API), `test-trunk-auth.sh` (operadora que desafia o INVITE com 401), `test-bina.sh` (BINA aberta: P-Asserted-Identity, Remote-Party-ID e From) e `load-test.sh` (regressão e carga, precisa do perfil `test`; helpers em `scripts/lib/sipp.sh`) e a imagem sipp em `scripts/sipp/` | |

- `docker compose up -d` na raiz sobe Postgres (5455), Redis (6392), RabbitMQ (5693, painel 15693), RTPengine e Kamailio (SIP 5060, JSON-RPC 5071). Tudo em `127.0.0.1`, prefixo `hermes_`.
- Ordem no boot: Postgres, depois `bun run db:migrate` no backend, depois o Kamailio (ele carrega as views `kam_*` no boot).
- `docker compose --profile test up -d` sobe também a operadora falsa (sipp em 172.30.0.50). Rede `hermes_net` com IPs fixos: Kamailio .10, RTPengine .11.
- `docker compose --profile homer up -d` sobe o Homer (painel em `localhost:9080`, admin / sipcapture), que recebe todo SIP do Kamailio.
- No Mac o Kamailio roda emulado (`platform: linux/amd64`, a imagem oficial só tem amd64).
- CDR: o Kamailio publica no RabbitMQ (`cdr-insert`) e o worker grava (ADR-0015); sem o worker de pé, o CDR espera na fila.
- Contrato API e Kamailio: views `kam_*` em `backend/drizzle/0002_kamailio_views.sql`. Mudou uma view? Confira o `kamailio.cfg`, e vice-versa.
- Doc e comentário em pt-BR, código em inglês, sem travessão.
- O `/etc/kamailio` do contêiner é um volume anônimo: mudou o `kamailio.cfg`? Suba com `docker compose up -d --build -V kamailio`, senão o arquivo antigo continua valendo.
- Nunca `docker compose down -v` nem migration fora do banco de dev sem pedido explícito.
