#!/usr/bin/env bash
# Tronco com REGISTER cuja operadora desafia o INVITE com 401 (uac_auth com o HA1), contra o compose local com o perfil test.
# Pré-requisitos (além dos do test-phase2.sh):
#   - operadora falsa hermes_test_carrier_auth (172.30.0.52, usuário authuser, senha authpass, realm carrier.test);
#   - dois troncos auth_type=register em 172.30.0.52: um com a senha certa (HA1 de authuser:carrier.test:authpass) e um com a errada;
#   - cada tronco num grupo próprio; no plano de rotas da conta 1001, rota "5598" para o grupo certo e "5597" para o errado.
# Uso: P1=... P2=... scripts/test-trunk-auth.sh
set -uo pipefail

source "$(dirname "$0")/lib/sipp.sh"

check "REGISTER 1001" 200 "$(register_1001)"

docker exec hermes_test_carrier_auth sh -c ': > /tmp/carrier.log'
check "INVITE desafiado e autenticado com o HA1" 200 "$(call 98987654321 1000 20)"
check "  Authorization com o usuário do tronco" 1 "$(docker exec hermes_test_carrier_auth grep -ac '^Authorization: Digest username="authuser"' /tmp/carrier.log | sed 's/^[1-9][0-9]*$/1/')"
check "credencial recusada pela operadora vira falha do tronco" 503/38 "$(call 97987654321 1000 20)"

finish "autenticação de tronco"
