# Deploy em produção (Dokploy, um nó)

Compose: `deploy/docker-compose.prod.yml`. Decisões: ADR-0003 (Docker, host network para Kamailio e RTPengine) e ADR-0007 (CDR).

## Antes do primeiro deploy

1. Servidor Linux com IP público fixo e Docker (o Dokploy instala).
2. DNS: `*.voip.<dominio>` apontando para o IP público (domínio SIP de cada tenant, ADR-0006).
3. Firewall: revise `deploy/firewall.nft` (troque `ADMIN_IPS`) e aplique com acesso de console aberto: `nft -f deploy/firewall.nft`.
4. No Dokploy, crie um serviço Compose apontando para este repositório e o arquivo `deploy/docker-compose.prod.yml`.
5. Crie `deploy/.env` a partir de `deploy/.env.example`, com todos os segredos novos (`openssl rand -base64 32` para o JWT,
   `openssl rand -hex 24` para o token do RPC e senhas fortes para Postgres, RabbitMQ e Homer).

## Primeiro deploy

1. Deploy pelo Dokploy. A ordem é garantida pelo compose: Postgres, `migrate` (aplica as migrations e sai), depois API,
   worker e Kamailio.
2. Usuário restrito do Kamailio (só lê as views `kam_*` e insere no CDR):
   ```
   docker compose exec -T postgres psql -U hermes hermes -v kamailio_password="'SENHA'" < deploy/kamailio-role.sql
   ```
   Depois troque o `KAMAILIO_DB_URL` do serviço kamailio para `postgres://kamailio:SENHA@127.0.0.1:5432/hermes` e faça
   novo deploy.
3. Primeiro super_admin:
   ```
   docker compose exec -e NEW_USER_PASSWORD='...' api bun src/scripts/tools/create-user.ts admin@seudominio "Nome"
   ```
4. Confira: `GET /health` da API com `sip: up`, e `bun scripts/sip-options.ts <IP público>` de fora devolvendo `200 OK`.

## Operação

- **Backup:** serviço `backup`, um `pg_dump` por dia no volume `hermes_backups` (`BACKUP_KEEP_DAYS`). Configure o backup de
  volume do Dokploy para mandar esse volume a um S3: backup no mesmo disco não é backup.
- **Restaurar:** `pg_restore --clean --if-exists -d "$DATABASE_URL" /backups/hermes-AAAAMMDD-HHMM.dump` (testado em dev,
  volta tenants, CDR com as partições e as views do Kamailio).
- **Homer:** painel em `127.0.0.1:9080`, por túnel: `ssh -L 9080:127.0.0.1:9080 servidor` e abrir `http://localhost:9080`.
  Troque a senha padrão (`admin` / `sipcapture`) no primeiro acesso. Guarda `HOMER_KEEP_DAYS` dias.
- **Estatísticas de mídia:** `docker compose exec rtpengine rtpengine-stats`.
- **Capacidade medida em dev** (Mac, Kamailio emulado em amd64): 1000 canais simultâneos, 50 chamadas/s, 0 falhas, Kamailio
  em ~38% de um core. Mídia em volume não foi medida (o teste de carga é só sinalização): medir no servidor com
  `scripts/load-test.sh` antes de abrir para clientes.

## Ainda não testado em servidor

Este compose foi validado (sintaxe, migrate na imagem real, backup e restore, usuário restrito), mas não rodou num
servidor de verdade. Pontos a conferir no primeiro deploy:
- `host.docker.internal` chegando ao JSON-RPC no `172.17.0.1` a partir da rede do Dokploy (se não chegar, ajuste
  `RPC_LISTEN_IP` para o gateway da rede do compose).
- RTPengine anunciando o `PUBLIC_IP` no SDP e as portas 10000 a 30000/udp abertas.
- Firewall aplicado sem bloquear o tráfego entre containers.
