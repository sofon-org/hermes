# Deploy em produção (Dokploy, um nó)

Compose: `deploy/docker-compose.prod.yml`. Decisões: ADR-0003 (Docker, host network para Kamailio e RTPengine) e ADR-0007 e ADR-0015 (CDR e a fila durável).

## Antes do primeiro deploy

1. Servidor Linux com IP público fixo e Docker (o Dokploy instala).
2. DNS: `*.voip.<dominio>` apontando para o IP público (domínio SIP de cada tenant, ADR-0006).
3. Firewall: revise `deploy/firewall.nft` (troque `ADMIN_IPS`) e aplique com acesso de console aberto: `nft -f deploy/firewall.nft`.
4. No Dokploy, crie um serviço Compose apontando para este repositório e o arquivo `deploy/docker-compose.prod.yml`.
5. Crie `deploy/.env` a partir de `deploy/.env.example`, com todos os segredos novos (`openssl rand -base64 32` para o JWT,
   `openssl rand -hex 24` para o token do RPC e senhas fortes para Postgres, RabbitMQ e Homer).

## DNS e domínios dos tenants

Cada tenant tem o próprio domínio SIP (`empresax.voip.<dominio>`, ADR-0006). É ele que separa os tenants no Kamailio: o mesmo ramal `1001` existe em duas empresas como `1001@empresax...` e `1001@empresay...`.

- **Um registro só:** crie um registro `A` wildcard `*.voip.<dominio>` com o IP público fixo da VPS. Daí cada tenant novo funciona sem mexer no DNS. Confira com `dig +short qualquer.voip.<dominio>`.
- **O Hermes não consulta o DNS.** O domínio é só um texto cadastrado no tenant (pelo painel ou `POST /tenants`), e o cadastro aceita qualquer domínio válido, resolva ou não.
- **Cliente com domínio próprio** (`voz.cliente.com.br`): precisa de um registro `A` próprio para o IP da VPS.
- **Sem DNS (testes):** no telefone, use o domínio do tenant e preencha o "outbound proxy" com `IP-da-VPS:5060`. Não precisa esperar propagação.
- **O domínio não muda depois que o tenant tem contas SIP** (a API responde 409): o HA1 da senha SIP é `md5(usuário:domínio:senha)`. Escolha antes de criar contas.
- **TLS (fora da v1):** quando entrar, exige certificado wildcard `*.voip.<dominio>`.

## Primeiro deploy

1. Deploy pelo Dokploy. A ordem é garantida pelo compose: Postgres, `migrate` (aplica as migrations e sai), depois API,
   worker e Kamailio.
2. Usuário restrito do Kamailio (só lê as views `kam_*` e insere no CDR):
   ```
   docker compose exec -T postgres psql -U hermes hermes -v kamailio_password="'SENHA'" < deploy/kamailio-role.sql
   ```
   Depois troque o `KAMAILIO_DB_URL` do serviço kamailio para `postgres://kamailio:SENHA@127.0.0.1:5432/hermes` e faça
   novo deploy.
   O Kamailio publica o CDR no RabbitMQ (`127.0.0.1:5672`, `RABBITMQ_URL` no compose) e o worker grava: confira que o
   worker está de pé (`cdr-insert` com 1 consumidor no painel do RabbitMQ). As filas são declaradas pelo passo `migrate`, então a ordem entre worker e Kamailio não importa. Senha do RabbitMQ com caractere especial
   precisa de URL-encode na `RABBITMQ_URL` do Kamailio.
3. Primeiro acesso (ADR-0021): com `BOOTSTRAP_TOKEN` definido no `.env` (ex: `openssl rand -hex 24`), abra o painel; o login leva à tela
   `/setup`. Ela cria o `super_admin`, o domínio SIP base (ex: `voip.seudominio.com.br`) e o plano de rotas inicial, e já entra logado. Depois
   disso a tela some e o token pode sair do `.env`. Alternativa sem painel:
   ```
   docker compose exec -e NEW_USER_PASSWORD='...' api bun src/scripts/tools/create-user.ts admin@seudominio "Nome"
   ```
4. Confira: `GET /health` da API com `sip: up`, e `bun scripts/sip-options.ts <IP público>` de fora devolvendo `200 OK`.

## Operação

- **Backup:** serviço `backup`, um `pg_dump` por dia no volume `hermes_backups` (`BACKUP_KEEP_DAYS`). Configure o backup de
  volume do Dokploy para mandar esse volume a um S3: backup no mesmo disco não é backup.
- **Restaurar:** `pg_restore --clean --if-exists -d "$DATABASE_URL" /backups/hermes-AAAAMMDD-HHMM.dump` (testado em dev,
  volta tenants, CDR com as partições e as views do Kamailio).
- **Exportar e importar pelo painel (migrar de servidor):** menu Sistema, Backup (só `super_admin`, ADR-0019). Exportar baixa o
  banco inteiro (inclusive CDR) num arquivo `.hbk` cifrado com a senha que você digita; sem a senha ele não abre. No servidor
  novo: suba Postgres, rode as migrations e o Kamailio, faça o primeiro acesso (passo 3), entre e importe o arquivo.
  A importação só roda em sistema sem empresas, restaura numa transação só (falhou, o banco fica como estava) e derruba as
  sessões. Depois: reinicie `api` e `worker`, rode `kamailio-role.sql` no banco (o backup não leva permissões) e confira o
  monitoramento. O arquivo passa pelo disco temporário do `api` (`/tmp`): precisa de espaço livre do tamanho do backup, duas
  vezes.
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
- RTPengine anunciando o `PUBLIC_IP` no SDP e as portas 10000 a 60000/udp abertas (aplique `deploy/sysctl-hermes.conf` antes: ele move as portas efêmeras do host para 60001-65535).
- Firewall aplicado sem bloquear o tráfego entre containers.
