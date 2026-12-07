# Subir em desenvolvimento

O repositório é um monorepo com `backend/`, `frontend/`, `kamailio/`, `rtpengine/`, `landing/`, `deploy/` e `scripts/`.

## Infraestrutura

Na raiz do repositório:

```bash
docker compose up -d
```

Sobe Postgres, Redis, RabbitMQ, RTPengine e Kamailio. Tudo escuta em `127.0.0.1` e os contêineres têm o prefixo `hermes_`.

| Serviço           | Porta                  |
| ----------------- | ---------------------- |
| Postgres          | 5455                   |
| Redis             | 6392                   |
| RabbitMQ          | 5693 (painel em 15693) |
| Kamailio SIP      | 5060                   |
| Kamailio JSON-RPC | 5071                   |

## Ordem do boot

1. Postgres.
2. As migrations, com `bun run db:migrate` na pasta `backend/`.
3. O Kamailio, que carrega as views `kam_*` no boot.

## API e painel

```bash
cd backend && bun run dev
cd frontend && bun install && bun run dev
```

A API usa a porta 3334 por padrão e o painel abre em `127.0.0.1:5180`, com o proxy de `/api` já configurado. O worker (`bun run worker`) grava o CDR: sem ele de pé, o CDR espera na fila do RabbitMQ.

## Perfis opcionais do Compose

- `docker compose --profile test up -d` sobe também uma operadora falsa (sipp). A rede `hermes_net` tem IPs fixos: Kamailio em `172.30.0.10` e RTPengine em `172.30.0.11`.
- `docker compose --profile homer up -d` sobe o Homer, em `localhost:9080`, que recebe todo o SIP do Kamailio.

## Cuidados

- No Mac o Kamailio roda emulado (`platform: linux/amd64`), porque a imagem oficial só existe para amd64.
- O `/etc/kamailio` do contêiner é um volume anônimo. Mudou o `kamailio.cfg`? Suba com `docker compose up -d --build -V kamailio`, senão o arquivo antigo continua valendo.
- Nunca use `docker compose down -v` nem rode migration fora do banco de desenvolvimento sem decidir antes.

## Testes SIP

A pasta `scripts/` traz os testes de ponta a ponta. Para checar se o Kamailio responde:

```bash
bun scripts/sip-options.ts 127.0.0.1
```

Os testes de carga ficam em `scripts/load-test.sh`, e as medições em [docs/performance-medicoes.md](https://github.com/sofon-org/hermes/blob/main/docs/performance-medicoes.md).
