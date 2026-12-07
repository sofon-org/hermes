# Production deploy

The deploy goes through [Dokploy](https://dokploy.com), on a Linux VPS with a fixed public IP and a single node. The production compose file is `deploy/docker-compose.prod.yml`.

## Before the first deploy

1. A Linux server with a fixed public IP and Docker (Dokploy installs it).
2. DNS: `*.voip.<domain>` pointing to the public IP. See [DNS and SIP domain](#/docs/dominios-sip).
3. Firewall: review `deploy/firewall.nft` (change `ADMIN_IPS`) and apply it with console access open: `nft -f deploy/firewall.nft`. Also apply `deploy/sysctl-hermes.conf`.
4. In Dokploy, create a **Compose** service pointing at the repository (branch `main`) and the file `deploy/docker-compose.prod.yml`.
5. Fill in the variables in the Compose environment tab, starting from `deploy/.env.example`.

## Variables and secrets

All secrets are new. The `.env.example` says how to generate each one:

```bash
openssl rand -base64 32   # JWT_SECRET
openssl rand -hex 24      # KAMAILIO_RPC_TOKEN and BOOTSTRAP_TOKEN
```

Also fill in `PUBLIC_IP`, the Postgres, RabbitMQ and Homer passwords, and `CORS_ORIGIN` with the panel's domain.

## First deploy

1. Deploy through Dokploy. The order is guaranteed by the compose file: Postgres, `migrate` (applies the migrations and exits), then API, worker and Kamailio.
2. Create Kamailio's restricted user, which only reads the `kam_*` views and inserts into the CDR:

    ```bash
    docker compose exec -T postgres psql -U hermes hermes \
      -v kamailio_password="'PASSWORD'" < deploy/kamailio-role.sql
    ```

    Then change the Kamailio service's `KAMAILIO_DB_URL` to `postgres://kamailio:PASSWORD@127.0.0.1:5432/hermes` and deploy again.
3. Check that the worker is up: the `cdr-insert` queue must have 1 consumer in the RabbitMQ panel.
4. Publish the panel: in Dokploy, create an application from the `frontend/` folder (build with `bun run build`, publish the `dist` folder) and set `VITE_API_URL` to the API URL (`https://api.<your-domain>/api/v1`).

## First access

With `BOOTSTRAP_TOKEN` set, open the panel. On an empty system the login leads to the `/setup` screen, which creates the administrator (the system owner), the base SIP domain and the initial route plan, and signs you in. After that the screen goes away and the token can leave the `.env`.

## Checks

- `GET /health` on the API with `sip: up`.
- `bun scripts/sip-options.ts <public IP>`, from outside the server, returning `200 OK`.

## Updates

Each release on `main` shows up in the panel footer as "New version available", and Dokploy updates the server on its own.

## Not yet tested on a server

The compose file was validated (syntax, migrate on the real image, backup and restore, restricted user), but it has not run on a real server yet. Check on the first deploy:

- `host.docker.internal` reaching the JSON-RPC from the Dokploy network. If it does not, set `RPC_LISTEN_IP` to the compose network's gateway.
- RTPengine announcing `PUBLIC_IP` in the SDP and ports 10000 to 60000/udp open.
- The firewall applied without blocking traffic between containers.

The full checklist is in [docs/checklist-vps.md](https://github.com/sofon-org/hermes/blob/main/docs/checklist-vps.md) (in Portuguese).
