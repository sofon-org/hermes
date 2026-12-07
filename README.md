<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="landing/public/logo-dark.png">
    <img alt="Hermes" src="landing/public/logo-light.png" height="72">
  </picture>
</p>

# Hermes

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000?logo=bun&logoColor=white)
![React](https://img.shields.io/badge/React_19-149ECA?logo=react&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_18-4169E1?logo=postgresql&logoColor=white)
![Kamailio](https://img.shields.io/badge/Kamailio_6-SIP-orange)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

Softswitch SIP para provedores que atendem empresas clientes (SIP trunking), feito com Kamailio, RTPengine, Docker e TypeScript: Kamailio roteia a sinalização, RTPengine repassa a mídia e uma API com painel web cuida de cadastro, rotas, tarifas, CDR e monitoramento.

<p align="center">
  <img alt="Tela de login do Hermes" src="docs/screens/login.jpg">
</p>

## O que faz

- Multiempresa (tenants), cada uma com domínio SIP próprio, contas SIP (usuário e senha ou IP), DIDs em estoque e limite de canais.
- Rotas de saída por prefixo, com grupos de tronco e LCR por custo (`lowest_cost`), tarifa por minuto com mínimo e incremento.
- CDR com fila durável (Kamailio publica no RabbitMQ, o worker grava), exportação em CSV, Excel e PDF, fuso por empresa.
- Monitoramento de troncos, ramais e infraestrutura, com aviso por webhook.
- Backup e restauração cifrados, primeiro acesso guiado (`/setup`), portal da empresa em `/portal`.

## Telas

Capturas com dados de demonstração (as mesmas da landing, em `landing/public/screens/`). O painel tem tema escuro e claro e abre em inglês ou pt-BR.

| | |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/painel-dark.jpg"><img alt="Painel com canais, ASR, ACD e chamadas por hora" src="landing/public/screens/painel-light.jpg"></picture><br>**Painel**: canais agora, ASR, ACD, minutos e chamadas por hora | <picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/chamadas-dark.jpg"><img alt="Chamadas (CDR) com filtros e detalhe" src="landing/public/screens/chamadas-light.jpg"></picture><br>**Chamadas (CDR)**: busca, filtros, exportação e custo estimado |
| <picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/empresas-dark.jpg"><img alt="Lista de empresas (tenants)" src="landing/public/screens/empresas-light.jpg"></picture><br>**Empresas (tenants)**: domínio SIP, plano e limite de canais | <picture><source media="(prefers-color-scheme: dark)" srcset="landing/public/screens/contas-dark.jpg"><img alt="Contas SIP de uma empresa" src="landing/public/screens/contas-light.jpg"></picture><br>**Contas SIP**: ramais por empresa, com senha mostrada uma vez |

## Linguagens e stack

| Camada | Tecnologia |
|---|---|
| API e worker | TypeScript em Bun, Fastify 5, Drizzle, Zod 4, Scalar (OpenAPI) |
| Painel e landing | TypeScript e React 19, Vite, TanStack Router e Query, Tailwind v4, shadcn/ui, i18next (en e pt-BR) |
| Dados | PostgreSQL 18 (SQL de migrations e das views `kam_*`), Redis 8, RabbitMQ 4 |
| SIP e mídia | Kamailio 6 (script `kamailio.cfg`), RTPengine |
| Testes e carga | Bun test, Vitest, Shell e sipp (cenários XML) |
| Entrega | Docker Compose, Dokploy, GitHub Actions |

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

## Versão e releases

O painel mostra a versão instalada no rodapé do menu (só para a equipe) e avisa quando a `main` tem versão maior (`GET /system/version`, repositório definido em `GITHUB_REPO`). A atualização em si é o redeploy do Dokploy.

A release sai sozinha no merge na `main` ([.github/workflows/release.yml](.github/workflows/release.yml)): lê os commits convencionais desde a última tag (`feat` sobe o minor, `fix`, `perf` e `ui` sobem o patch, `!` ou `BREAKING CHANGE` sobe o major), sobe o `version` do backend e do frontend, cria a tag `vX.Y.Z` e a release com as notas agrupadas. Só `docs`, `chore`, `test` ou `ci` não geram versão. Também dá para disparar à mão em Actions, escolhendo o bump.

## Deploy

O deploy é pelo [Dokploy](https://dokploy.com), numa VPS Linux com IP público fixo. Os segredos e variáveis são preenchidos no próprio Dokploy (modelo em [deploy/.env.example](deploy/.env.example)). Passo a passo completo em [deploy/README.md](deploy/README.md) e checklist da VPS em [docs/checklist-vps.md](docs/checklist-vps.md).

1. **VPS e Dokploy:** instale o Dokploy na VPS (ele traz o Docker). Aponte o DNS `*.voip.<seu-dominio>` para o IP público (domínio SIP de cada empresa) e crie um domínio para o painel e outro para a API.
2. **Backend:** no Dokploy, crie um serviço **Compose** apontando para este repositório (branch `main`) e o arquivo `deploy/docker-compose.prod.yml`. Ele sobe Postgres, Redis, RabbitMQ, a API, o worker, o RTPengine e o Kamailio, já na ordem certa (as migrations rodam sozinhas antes da API).
3. **Variáveis:** preencha o `deploy/.env` do serviço pelo Dokploy (a aba de ambiente do Compose), com `PUBLIC_IP`, as senhas e o `JWT_SECRET`, o `KAMAILIO_RPC_TOKEN`, o `BOOTSTRAP_TOKEN` e o `CORS_ORIGIN` com o domínio do painel. O `.env.example` diz como gerar cada segredo.
4. **Painel:** crie no Dokploy uma aplicação a partir da pasta `frontend/` deste repositório (build com `bun run build`, publica a pasta `dist`) e defina `VITE_API_URL` com a URL da API (`https://api.<seu-dominio>/api/v1`).
5. **Primeiro acesso:** abra o painel. Num sistema vazio o login leva à tela `/setup`, que cria o administrador (o dono do sistema), o domínio SIP base e o plano de rotas inicial. Depois disso o `BOOTSTRAP_TOKEN` pode sair do `.env`.
6. **Atualizações:** cada release na `main` aparece no rodapé do painel como "Nova versão disponível", e o Dokploy atualiza o servidor sozinho.

Antes de abrir para clientes, aplique o firewall (`deploy/firewall.nft`) e o `deploy/sysctl-hermes.conf` na VPS. Nunca apague os volumes do Postgres nem rode migration fora do deploy sem decidir antes.
