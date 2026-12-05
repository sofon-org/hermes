# Checklist do primeiro deploy na VPS

Base: `deploy/README.md` (passo a passo), `deploy/firewall.nft` e `deploy/docker-compose.prod.yml`. Aqui está a ordem em que as coisas costumam falhar e como saber que cada passo deu certo.

## Antes de sair de casa

- [ ] **Commitar e dar push.** O Dokploy puxa do repositório, e hoje quase tudo está sem commit (`git status` mostra `backend/`, `kamailio/`, `deploy/`, `docs/` e `scripts/` como não rastreados). Coloque `graphify-out/` no `.gitignore` antes.
- [ ] Ter em mãos: IP público fixo da VPS, domínio com DNS `*.voip.<dominio>` apontando para o IP, e acesso de console (painel do provedor) para o caso de o firewall travar o SSH.
- [ ] Ter uma operadora de verdade: IP ou usuário e senha de REGISTER, o número (DID) de teste e o formato de número que ela espera (E.164, sem `+` ou nacional). Se for autenticação por IP, a operadora precisa liberar o IP da VPS.
- [ ] Ter um softphone ou telefone SIP para registrar na conta de teste.
- [ ] Decidir: emergência para tenant bloqueado (hoje bloqueia) e o formato do número de emergência que a operadora aceita.

## 1. Servidor

- [ ] Docker e Dokploy instalados.
- [ ] `deploy/firewall.nft`: trocar `ADMIN_IPS` pelo seu IP, aplicar com o console aberto (`nft -f deploy/firewall.nft`) e abrir uma segunda sessão SSH para confirmar que ainda entra.
- [ ] `dig +short teste.voip.<dominio>` devolve o IP da VPS (registro `A` wildcard `*.voip.<dominio>`, ver "DNS e domínios dos tenants" no `deploy/README.md`). Sem DNS ainda, o telefone pode usar o domínio do tenant com o outbound proxy `IP-da-VPS:5060`.

## 2. Deploy

- [ ] Criar `deploy/.env` a partir do `.env.example`: `PUBLIC_IP`, senhas novas, `KAMAILIO_RPC_TOKEN` (`openssl rand -hex 24`), `JWT_SECRET` (`openssl rand -base64 32`). Deixar `IXC_TOKEN` vazio (desliga o IXC).
- [ ] Deploy pelo Dokploy. Conferir: `migrate` terminou com sucesso (aplica as migrations até a 0008) e os serviços `api`, `worker`, `kamailio` e `rtpengine` estão de pé.
- [ ] `docker logs` do Kamailio sem `ERROR` ou `CRITICAL` e com as views `kam_*` carregadas.
- [ ] `GET /health` da API com `sip: up`.
- [ ] `bun scripts/sip-options.ts <IP público>` de fora (do seu Mac) devolve `200 OK`.

## 3. Pontos de risco que nunca rodaram num servidor

- [ ] API chega ao JSON-RPC do Kamailio: `host.docker.internal:5071`. Se o health ou o reload falhar, ajustar `RPC_LISTEN_IP` para o gateway da rede do compose.
- [ ] Firewall não bloqueia o tráfego entre containers (`docker0` e `br-*` estão liberados na regra).
- [ ] RTPengine anuncia o `PUBLIC_IP` no SDP e as portas 10000 a 60000/udp estão abertas, com `deploy/sysctl-hermes.conf` aplicado (portas efêmeras do host em 60001-65535).

## 4. Usuário restrito e primeiro admin

- [ ] Rodar `deploy/kamailio-role.sql` (comando no README), trocar o `KAMAILIO_DB_URL` do Kamailio para o usuário `kamailio` e fazer novo deploy. Conferir que o CDR continua sendo gravado depois.
- [ ] Criar o primeiro super_admin (`create-user.ts`, comando no README) e fazer login.

## 5. Cadastro mínimo pela API

Rotas sob `/api/v1`, com o cookie do login. Em produção o `/docs` (Scalar) fica desligado: use estes corpos.

1. `POST /route-plans` `{"name":"Padrao"}`
2. `POST /trunks`: operadora real. Por IP: `{"name":"op1","authType":"ip","host":"<ip>","inboundAddress":"<ip de onde ela envia>","numberFormat":"e164"}`. Por REGISTER: `authType:"register"` com `username`, `authRealm` e `password`.
3. `POST /trunk-groups` `{"name":"Fixo BR","trunkIds":["<id do tronco>"]}`
4. `POST /route-plans/<plano>/routes`: uma rota `55` e uma `19` (emergência), as duas para o grupo: `{"name":"Brasil","prefix":"55","trunkGroupId":"<id>","priority":0}`
5. `POST /tenants` `{"name":"Teste","sipDomain":"teste.voip.<dominio>","maxInbound":5,"maxOutbound":5,"routePlanId":"<plano>"}`
6. `POST /tenants/<id>/sip-accounts` `{"username":"1001","areaCode":"11"}`. Anotar a senha: ela só aparece uma vez.
7. `POST /dids` `{"number":"55...","tenantId":"<id>","destinationType":"sip_account","destinationSipAccountId":"<conta>"}`
8. `PATCH /tenants/<id>/sip-accounts/<conta>` com `{"callerIdDidId":"<id do DID>"}` (a conta precisa de DID padrão de CallerID para ligar para fora).

Depois de cada escrita, o worker recarrega o Kamailio (debounce curto). Se algo não pegar, espere uns segundos antes de culpar a config.

## 6. Testes de chamada, nesta ordem

- [ ] **REGISTER** do softphone (usuário `1001`, domínio do tenant, porta 5060). No Homer ou no log do Kamailio deve aparecer `200`.
- [ ] **Saída:** ligar do softphone para um celular seu. Conferir as chamadas e o CDR (`GET /cdrs`).
- [ ] **Áudio nos dois sentidos.** Áudio só de um lado ou mudo quase sempre é `PUBLIC_IP` errado, faixa RTP fechada ou NAT do softphone. Ver `docker compose exec rtpengine rtpengine-stats`.
- [ ] **Entrada:** ligar do celular para o DID e ver o softphone tocar.
- [ ] **Ocupado:** deixar o softphone ocupado e ligar para o DID. Esperado `486`, Q.850 17.
- [ ] **Operadora com REGISTER que desafia o INVITE** (se for o caso): a saída completa, sem `401` ou `407` chegando ao softphone.
- [ ] **Emergência: NÃO ligue para 190, 192 ou 193 de verdade.** Teste só com o Kamailio apontando a rota `19` para um destino seu, ou confira no log o número que sai para a operadora. Uma chamada real aciona a polícia, o SAMU ou os bombeiros.

## 7. Depois que funcionou

- [ ] Trocar a senha do Homer (`admin` / `sipcapture`). Acesso por túnel: `ssh -L 9080:127.0.0.1:9080 servidor`.
- [ ] Persistir o firewall (copiar para `/etc/nftables.conf`).
- [ ] Backup de volume do Dokploy mandando `hermes_backups` para um S3.
- [ ] Medir a mídia: o `scripts/load-test.sh` só roda no compose de dev (usa a operadora falsa em `hermes_net`) e testa só sinalização. Para carga real na VPS falta um teste que gere RTP.

## Se der errado

- Firewall travou o SSH: pelo console do provedor, `nft flush ruleset`.
- Kamailio não sobe: `docker logs` costuma apontar a linha do cfg ou a variável de ambiente que falta.
- Nunca `docker compose down -v`: apaga os volumes (banco e backups).

## Mídia em modo kernel (opcional, ADR-0022)

Só depois da mídia funcionando em userspace. Ganho esperado: bem menos CPU do RTPengine com muitos canais; medir com `scripts/load-suite.sh media`.

- [ ] `cp deploy/sysctl-hermes.conf /etc/sysctl.d/90-hermes.conf && sysctl --system`; `sysctl net.ipv4.ip_local_port_range` mostra `60001 65535`.
- [ ] No host: `apt install linux-headers-$(uname -r) rtpengine-kernel-dkms` e `modprobe xt_RTPENGINE`. Persistir: `echo xt_RTPENGINE > /etc/modules-load.d/rtpengine.conf`. Conferir que a versão do módulo é a do daemon do container (12.5); `ls /proc/rtpengine` existe.
- [ ] `RTP_KERNEL=1` no `deploy/.env` e novo deploy. O log do rtpengine mostra `modo kernel (tabela 0)`; se mostrar o aviso de userspace, o módulo não está carregado ou a versão não bate.
- [ ] Com uma chamada em andamento, `cat /proc/rtpengine/0/list` lista fluxos e `docker compose exec rtpengine rtpengine-stats` não acusa erro.
- [ ] Áudio nos dois sentidos continua funcionando (o kernel só assume depois dos primeiros pacotes) e a CPU do container cai em relação ao userspace.
- [ ] Depois de atualizar o kernel do host, o DKMS precisa recompilar: conferir o `modprobe` antes de reiniciar.
