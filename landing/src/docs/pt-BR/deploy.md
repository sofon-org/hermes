# Deploy em produção

O deploy é pelo [Dokploy](https://dokploy.com), numa VPS Linux com IP público fixo e um nó só. O compose de produção é `deploy/docker-compose.prod.yml`.

## Antes do primeiro deploy

1. Servidor Linux com IP público fixo e Docker (o Dokploy instala).
2. DNS: `*.voip.<dominio>` apontando para o IP público. Veja [DNS e domínio SIP](#/docs/dominios-sip).
3. Firewall: revise `deploy/firewall.nft` (troque `ADMIN_IPS`) e aplique com o acesso de console aberto: `nft -f deploy/firewall.nft`. Aplique também o `deploy/sysctl-hermes.conf`.
4. No Dokploy, crie um serviço **Compose** apontando para o repositório (branch `main`) e o arquivo `deploy/docker-compose.prod.yml`.
5. Preencha as variáveis na aba de ambiente do Compose, a partir do `deploy/.env.example`.

## Variáveis e segredos

Todos os segredos são novos. O `.env.example` diz como gerar cada um:

```bash
openssl rand -base64 32   # JWT_SECRET
openssl rand -hex 24      # KAMAILIO_RPC_TOKEN e BOOTSTRAP_TOKEN
```

Preencha também `PUBLIC_IP`, as senhas de Postgres, RabbitMQ e Homer, e o `CORS_ORIGIN` com o domínio do painel.

## Primeiro deploy

1. Faça o deploy pelo Dokploy. A ordem é garantida pelo compose: Postgres, `migrate` (aplica as migrations e sai), depois API, worker e Kamailio.
2. Crie o usuário restrito do Kamailio, que só lê as views `kam_*` e insere no CDR:

    ```bash
    docker compose exec -T postgres psql -U hermes hermes \
      -v kamailio_password="'SENHA'" < deploy/kamailio-role.sql
    ```

    Depois troque o `KAMAILIO_DB_URL` do serviço do Kamailio para `postgres://kamailio:SENHA@127.0.0.1:5432/hermes` e faça novo deploy.
3. Confira que o worker está de pé: a fila `cdr-insert` precisa ter 1 consumidor no painel do RabbitMQ.
4. Publique o painel: crie no Dokploy uma aplicação a partir da pasta `frontend/` (build com `bun run build`, publica a pasta `dist`) e defina `VITE_API_URL` com a URL da API (`https://api.<seu-dominio>/api/v1`).

## Primeiro acesso

Com o `BOOTSTRAP_TOKEN` definido, abra o painel. Num sistema vazio o login leva à tela `/setup`, que cria o administrador (o dono do sistema), o domínio SIP base e o plano de rotas inicial, e já entra logado. Depois disso a tela some e o token pode sair do `.env`.

## Conferência

- `GET /health` da API com `sip: up`.
- `bun scripts/sip-options.ts <IP público>`, de fora do servidor, devolvendo `200 OK`.

## Atualizações

Cada release na `main` aparece no rodapé do painel como "Nova versão disponível", e o Dokploy atualiza o servidor sozinho.

## Ainda não testado em servidor

O compose foi validado (sintaxe, migrate na imagem real, backup e restore, usuário restrito), mas ainda não rodou num servidor de verdade. Confira no primeiro deploy:

- `host.docker.internal` chegando ao JSON-RPC a partir da rede do Dokploy. Se não chegar, ajuste `RPC_LISTEN_IP` para o gateway da rede do compose.
- O RTPengine anunciando o `PUBLIC_IP` no SDP e as portas 10000 a 60000/udp abertas.
- O firewall aplicado sem bloquear o tráfego entre os contêineres.

O checklist completo está em [docs/checklist-vps.md](https://github.com/sofon-org/hermes/blob/main/docs/checklist-vps.md).
