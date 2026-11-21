#!/usr/bin/env bash
# Regressão da fase 7 (sincronização com o IXC) com o IXC falso (scripts/fake-ixc.ts) e chamadas de verdade.
# Pré-requisitos: os da fase 2, a API de pé com IXC_BASE_URL=http://127.0.0.1:8765 e IXC_TOKEN=1:abc, e o IXC falso:
#   IXC_TOKEN=1:abc bun scripts/fake-ixc.ts 8765
# Usa o contrato 1001 para a Empresa X (grava pela API) e devolve tudo ativo no fim.
# Uso: P1=... P2=... scripts/test-phase7.sh
set -uo pipefail
source "$(dirname "$0")/lib/sipp.sh"

API=${API:-http://localhost:3334/api/v1}
IXC=${IXC:-http://127.0.0.1:8765}
JAR="$TMP/cookies"
api() { curl -s -b "$JAR" -c "$JAR" -H 'content-type: application/json' "$@"; }
field() { bun -e "const d = JSON.parse(await Bun.stdin.text()); console.log($1)"; }
contract() { curl -s -X PUT "$IXC/__contracts" -d "{\"1001\":$1}" >/dev/null; }
sync() { curl -s -b "$JAR" -X POST "$API/ixc/sync" >/dev/null; sleep 3; }
tenant_state() { api "$API/tenants/$TENANT" | field 'd.tenant.status + (d.tenant.blockedBy ? "/" + d.tenant.blockedBy : "")'; }

api -X POST "$API/auth/login" -d "{\"email\":\"${ADMIN_EMAIL:-admin@hermes.local}\",\"password\":\"${ADMIN_PASSWORD:-hermes-dev-admin-123}\"}" >/dev/null
TENANT=$(api "$API/tenants?search=empresax" | field 'd.records[0].id')
api -X PATCH "$API/tenants/$TENANT" -d '{"ixcContractId":1001,"status":"active"}' >/dev/null

contract '{"status":"A","status_internet":"A"}'
sync
check "contrato em dia: tenant ativo" active "$(tenant_state)"
check "  REGISTER" 200 "$(register_1001)"
check "  chamada roteada (ramal inexistente)" 404/1 "$(call 1003)"

contract '{"status":"A","status_internet":"FA"}'
sync
check "financeiro em atraso: bloqueado pelo IXC" blocked/ixc "$(tenant_state)"
check "  chamada recusada" 403/21 "$(call 1003)"
check "  REGISTER recusado" 403/21 "$(register_1001)"

contract '{"status":"A","status_internet":"A"}'
sync
check "pagou: desbloqueado" active "$(tenant_state)"
check "  chamada roteada de novo" 404/1 "$(call 1003)"

contract '{"status":"N","status_internet":"A"}'
sync
check "contrato negativado: bloqueado" blocked/ixc "$(tenant_state)"

api -X PATCH "$API/tenants/$TENANT" -d '{"status":"blocked"}' >/dev/null
contract '{"status":"A","status_internet":"A"}'
sync
check "bloqueio manual não é desfeito pelo IXC" blocked/manual "$(tenant_state)"

api -X PATCH "$API/tenants/$TENANT" -d '{"status":"active"}' >/dev/null
contract null
sync
check "contrato sumiu do IXC: nada muda" active "$(tenant_state)"

contract '{"status":"A","status_internet":"A"}'
finish "fase 7"
