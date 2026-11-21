#!/usr/bin/env bash
# Regressão da fase 2 (chamadas de saída) e do básico da entrada, contra o docker-compose local com o perfil test.
# Pré-requisitos (ver docs/plano-implementacao.md, fase 2):
#   - tenant com domínio empresax.voip.hermes.local, contas 1001 (DID padrão = 551130001000) e 1002;
#   - DID 551130001000 apontando para a conta 1002;
#   - grupo de tronco [tronco morto 172.30.0.99, operadora falsa 172.30.0.50 (e164)], rota "55" no plano do tenant;
#   - rota de prefixo "19" (emergência) no mesmo grupo;
#   - IP de entrada 172.30.0.51 no tronco da operadora falsa; senha das contas em P1 (1001) e P2 (1002).
# Uso: P1=... P2=... scripts/test-phase2.sh
set -uo pipefail

source "$(dirname "$0")/lib/sipp.sh"

check "REGISTER 1001" 200 "$(register_1001)"
check "REGISTER senha errada recusado" 401 "$(register_1001 senha-errada)"

docker rm -f hermes_test_phone >/dev/null 2>&1
check "conta offline (1002)" 480/20 "$(call 1002)"
register_phone
check "interna por ramal (1002)" 200 "$(call 1002)"
check "interna por DID do tenant" 200 "$(call 1130001000)"
check "ramal inexistente" 404/1 "$(call 1003)"
check "internacional bloqueado" 403/21 "$(call 00441234567890)"
check "0900 bloqueado" 403/21 "$(call 09001234567)"

docker exec hermes_test_carrier sh -c ': > /tmp/carrier.log'
check "saída com failover" 200 "$(call 11987654321 1000 20)"
check "  número no formato do tronco" 1 "$(docker exec hermes_test_carrier grep -ac '^INVITE sip:+5511987654321@' /tmp/carrier.log)"
check "  CallerID trocado pelo DID padrão" 1 "$(docker exec hermes_test_carrier grep -ac '^P-Asserted-Identity: <sip:+551130001000@' /tmp/carrier.log)"
check "  mídia pelo RTPengine" 1 "$(docker exec hermes_test_carrier grep -ac '^c=IN IP4 172.30.0.11' /tmp/carrier.log | head -1 | sed 's/^[1-9][0-9]*$/1/')"

docker exec hermes_test_carrier sh -c ': > /tmp/carrier.log'
check "emergência (190) completa" 200 "$(call 190)"
check "  vai como discado, sem + nem corte de prefixo" 1 "$(docker exec hermes_test_carrier grep -ac '^INVITE sip:190@' /tmp/carrier.log)"

check "entrada no DID (E.164)" 200 "$(inbound 551130001000)"
check "entrada no DID (nacional)" 200 "$(inbound 1130001000)"
check "entrada em DID inexistente" 404/1 "$(inbound 551199999999)"

register_phone "-sf busy.xml"
check "entrada com telefone ocupado" 486/17 "$(inbound 551130001000)"

docker stop hermes_test_carrier >/dev/null
check "todas as operadoras fora" 503/38 "$(call 11987654321 1000 25)"
docker start hermes_test_carrier >/dev/null

finish "fase 2"
