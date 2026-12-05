#!/usr/bin/env bash
# Regressão da BINA aberta (route[CALLERID]): conta com "Permitir caller ID externo" manda o número do cliente em
# P-Asserted-Identity, Remote-Party-ID ou From; conta sem o switch nunca deixa o número externo sair.
# Pré-requisitos: os da fase 2, API e worker de pé (bun run dev). Liga o switch na conta 1001 e devolve ao estado de antes no fim.
# Uso: P1=... P2=... scripts/test-bina.sh
set -uo pipefail

source "$(dirname "$0")/lib/sipp.sh"

API=${API:-http://localhost:3334/api/v1}
JAR=$TMP/jar
H='content-type: application/json'
curl -s -c "$JAR" -H "$H" -X POST "$API/auth/login" \
    -d "{\"email\":\"${ADMIN_EMAIL:-admin@hermes.local}\",\"password\":\"${ADMIN_PASSWORD:-hermes-dev-admin-123}\"}" >/dev/null
TENANT=$(curl -s -b "$JAR" "$API/tenants?search=empresax&limit=1" | python3 -c 'import sys,json;print(json.load(sys.stdin)["records"][0]["id"])')
ACCT=$(curl -s -b "$JAR" "$API/tenants/$TENANT/sip-accounts?limit=100" | python3 -c 'import sys,json;print(next(a["id"] for a in json.load(sys.stdin)["records"] if a["username"]=="1001"))')
ORIGINAL=$(curl -s -b "$JAR" "$API/tenants/$TENANT/sip-accounts/$ACCT" | python3 -c 'import sys,json;print(str(json.load(sys.stdin)["sipAccount"]["allowExternalCallerId"]).lower())')
set_ext() {
    curl -s -b "$JAR" -H "$H" -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCT" -d "{\"allowExternalCallerId\":$1}" >/dev/null
    for _ in $(seq 20); do
        [[ $(rpc htable.get '["acct","'"$ACCT"'::extcid"]' | python3 -c 'import sys,json;print(json.load(sys.stdin).get("result",{}).get("item",{}).get("value",""))' 2>/dev/null) == "$([[ $1 == true ]] && echo 1 || echo 0)" ]] && return
        sleep 1
    done
}
trap 'set_ext "$ORIGINAL"; finish "BINA aberta"' EXIT

# bina <cabeçalho extra>: chamada da 1001 para 11987654321; devolve o número que a operadora recebeu como origem.
# O From é sempre o usuário da conta: no digest o Kamailio exige From = usuário autenticado, então o número do cliente
# só pode vir em P-Asserted-Identity ou Remote-Party-ID (um From externo falha na autenticação e conta para o ban por IP).
bina() {
    docker exec hermes_test_carrier sh -c ': > /tmp/carrier.log'
    CSV="1001;$DOMAIN;-;11987654321;1001;$1" run_sipp -sf bina.xml -au 1001 -ap "$P1" $(uniq) $KAM -m 1 -d 1000 -timeout 30
    [[ $(result) == 200 ]] || { echo "chamada:$(result)"; return; }
    docker exec hermes_test_carrier grep -a -m1 '^P-Asserted-Identity:' /tmp/carrier.log | sed 's/.*sip:+\([0-9]*\)@.*/\1/'
}

set_ext true
check "switch ligado: PAI vira o caller ID" 5511987654321 "$(bina 'P-Asserted-Identity: <sip:5511987654321@'"$DOMAIN"'>')"
check "switch ligado: Remote-Party-ID vira o caller ID" 5511987654321 "$(bina 'Remote-Party-ID: <sip:5511987654321@'"$DOMAIN"'>;party=calling')"
set_ext false
check "switch desligado: PAI externo é ignorado (DID padrão)" 551130001000 "$(bina 'P-Asserted-Identity: <sip:5511912345678@'"$DOMAIN"'>')"
check "switch desligado: Remote-Party-ID externo é ignorado (DID padrão)" 551130001000 "$(bina 'Remote-Party-ID: <sip:5511912345678@'"$DOMAIN"'>;party=calling')"
