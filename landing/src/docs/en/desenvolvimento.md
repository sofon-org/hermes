# Run in development

The repository is a monorepo with `backend/`, `frontend/`, `kamailio/`, `rtpengine/`, `landing/`, `deploy/` and `scripts/`.

## Infrastructure

At the repository root:

```bash
docker compose up -d
```

It starts Postgres, Redis, RabbitMQ, RTPengine and Kamailio. Everything listens on `127.0.0.1` and the containers are prefixed `hermes_`.

| Service           | Port                  |
| ----------------- | --------------------- |
| Postgres          | 5455                  |
| Redis             | 6392                  |
| RabbitMQ          | 5693 (panel on 15693) |
| Kamailio SIP      | 5060                  |
| Kamailio JSON-RPC | 5071                  |

## Boot order

1. Postgres.
2. The migrations, with `bun run db:migrate` in the `backend/` folder.
3. Kamailio, which loads the `kam_*` views at boot.

## API and panel

```bash
cd backend && bun run dev
cd frontend && bun install && bun run dev
```

The API uses port 3334 by default and the panel opens at `127.0.0.1:5180`, with the `/api` proxy already set up. The worker (`bun run worker`) writes the CDR: while it is down, the CDR waits in the RabbitMQ queue.

## Optional Compose profiles

- `docker compose --profile test up -d` also starts a fake carrier (sipp). The `hermes_net` network has fixed IPs: Kamailio at `172.30.0.10` and RTPengine at `172.30.0.11`.
- `docker compose --profile homer up -d` starts Homer, at `localhost:9080`, which receives all of Kamailio's SIP.

## Cautions

- On a Mac, Kamailio runs emulated (`platform: linux/amd64`), because the official image only exists for amd64.
- The container's `/etc/kamailio` is an anonymous volume. Changed `kamailio.cfg`? Start with `docker compose up -d --build -V kamailio`, otherwise the old file keeps being used.
- Never use `docker compose down -v` and never run a migration outside the development database without deciding first.

## SIP tests

The `scripts/` folder has the end-to-end tests. To check that Kamailio answers:

```bash
bun scripts/sip-options.ts 127.0.0.1
```

Load tests are in `scripts/load-test.sh`, and the measurements are in [docs/performance-medicoes.md](https://github.com/sofon-org/hermes/blob/main/docs/performance-medicoes.md) (in Portuguese).
