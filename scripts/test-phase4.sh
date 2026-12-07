#!/usr/bin/env bash
# Regressão da fase 4 (limite de canais e antifraude), com os mesmos pré-requisitos da fase 2 e a API de pé (bun run dev).
# Mexe nos limites do tenant e da conta 1001 pela API e devolve os valores no fim. O alerta de fraude depende do limite do
# worker (FRAUD_CALLS_PER_MINUTE) e é conferido à mão (ver docs/plano-implementacao.md, fase 4).
# Uso: P1=... P2=... scripts/test-phase4.sh
set -uo pipefail
source "$(dirname "$0")/lib/sipp.sh"

API=${API:-http://localhost:3334/api/v1}
JAR="$TMP/cookies"
api() { curl -s -b "$JAR" -c "$JAR" -H 'content-type: application/json' "$@"; }
field() { bun -e "const d = JSON.parse(await Bun.stdin.text()); console.log($1)"; }

api -X POST "$API/auth/login" -d "{\"email\":\"${ADMIN_EMAIL:-admin@hermes.local}\",\"password\":\"${ADMIN_PASSWORD:-hermes-dev-admin-123}\"}" >/dev/null
TENANT=$(api "$API/tenants?search=empresax" | field 'd.records[0].id')
ACCOUNT=$(api "$API/tenants/$TENANT/sip-accounts?search=1001" | field 'd.records[0].id')
limits() { api -X PATCH "$API/tenants/$TENANT" -d "{\"maxInbound\":$1,\"maxOutbound\":$2}" >/dev/null; }
account_out() { api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d "{\"maxOutbound\":$1}" >/dev/null; sleep 3; }

check "REGISTER 1001" 200 "$(register_1001)"
register_phone

# canal ocupado por uma chamada longa (failover de 5 s + 8 s falando); a segunda bate no limite na hora
busy_line() {
    OUT=bg call 11987654321 8000 30 >/dev/null &
    sleep 7
    check "$1" 503/34 "$(call 11987654321)"
    wait
    check "  chamada que segurava o canal completou" 200 "$(OUT=bg result)"
}

limits 5 1
account_out null
busy_line "limite de saída do tenant"

limits 5 5
account_out 1
busy_line "sublimite de saída da conta"
account_out 2

limits 1 5
sleep 3
check "limite de entrada do tenant: uma completa" 1 "$(inbound 551130001000 4000 2 >/dev/null; successes)"
check "  a outra recebe 503/34" 1 "$(grep -ac 'Reason: Q.850;cause=34' "$(out_file)" | sed 's/^[1-9][0-9]*$/1/')"
limits 5 5
sleep 3

# CPS: 8 chamadas de saída em menos de 1 s, com o CPS do tenant em 5 (o padrão é 10, ADR-0026; chamada interna não conta)
api -X PATCH "$API/tenants/$TENANT" -d '{"maxCps":5}' >/dev/null
sleep 4
since=$(date +%s)
IP=172.30.0.72 CSV="1001;$DOMAIN;-;11987654321;1001" run_sipp -sf call.xml -au 1001 -ap "$P1" $(uniq) $KAM -m 8 -l 8 -r 50 -timeout 10
check "CPS do tenant derruba o excedente" 1 "$(docker logs --since "$since" hermes_kamailio 2>&1 | grep -c 'cps excedido' | sed 's/^[1-9][0-9]*$/1/')"

api -X PATCH "$API/tenants/$TENANT" -d '{"maxCps":10}' >/dev/null

# pike: flood de OPTIONS de um IP (40 em 2 s bane por 5 min)
IP=172.30.0.70 run_sipp -sf options.xml $(uniq) $KAM -m 300 -r 300 -timeout 5
check "flood bane o IP (pike)" 1 "$(rpc htable.get '["ipban","172.30.0.70"]' | grep -c '"value"')"

# 31 REGISTER com senha errada de um IP (AUTH_FAIL_LIMIT=30), devagar para o pike não pegar antes
IP=172.30.0.71 CSV="1001;$DOMAIN" run_sipp -sf register.xml -au 1001 -ap senha-errada $(uniq) $KAM -m 31 -r 5 -timeout 15
check "falhas de autenticação banem o IP" timeout "$(IP=172.30.0.71 register_1001)"
check "  outros IPs seguem normais" 200 "$(register_1001)"

rpc htable.flush '["ipban"]' >/dev/null
rpc htable.flush '["authfail"]' >/dev/null
finish "fase 4"
