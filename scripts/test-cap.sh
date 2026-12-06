#!/usr/bin/env bash
# Regressão do teto de minutos por dia (ADR-0026) contra o compose com o perfil test, a API e o worker de pé. Monta um
# tenant descartável (lib/fixture.sh) e desfaz tudo no fim. Semeia o consumo pelo RPC (htable.seti) em vez de esperar
# minutos de chamada. Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... scripts/test-cap.sh
set -uo pipefail
P1=${P1:-unused} P2=${P2:-unused}
source "$(dirname "$0")/lib/sipp.sh"
source "$(dirname "$0")/lib/fixture.sh"
PGUSER=${PGUSER:-postgres}
psql_q() { docker exec hermes_postgres psql -U "$PGUSER" hermes -tAc "$1"; }
trap fixture_down EXIT
fixture_up

OK_NUMBER=11987654321
# índice do dia local do tenant (igual ao do Kamailio)
day_idx() { psql_q "SELECT ((extract(epoch FROM now())::bigint + extract(epoch FROM (now() AT TIME ZONE timezone) - (now() AT TIME ZONE 'UTC'))::bigint) / 86400) FROM tenants WHERE id = '$TENANT'"; }
usage_of() { rpc htable.get "[\"usage\",\"$1\"]" | field 'd.result?.item?.value ?? d.result?.value ?? 0' 2>/dev/null; }
seed() { rpc htable.seti "[\"usage\",\"$1\",$2]" >/dev/null; }
refused() { psql_q "SELECT count(*) FROM cdrs WHERE sip_account_id = '$ACCOUNT' AND block_reason = 'minutes_cap'"; }
DAY=$(day_idx)
TKEY="t$TENANT::$DAY"
AKEY="a$ACCOUNT::$DAY"

# sem teto a chamada passa e o consumo já é contabilizado
check "sem teto a chamada passa" 200 "$(dial $OK_NUMBER 3000)"

# teto de 1 minuto no tenant, consumo semeado em 60 s: a próxima é recusada
tenant_set '{"maxDailyMinutes":1}'
seed "$TKEY" 60
check "tenant no teto recusa 403/21" 403/21 "$(dial $OK_NUMBER)"
check "  CDR da recusa marcado como minutes_cap" 1 "$(sleep 3; refused | sed 's/^[1-9][0-9]*$/1/')"
check "  emergência (190) passa mesmo no teto" 200 "$(dial 190)"
check "  o reload do tenant não apaga o consumo" 403/21 "$( tenant_set '{"maxDailyMinutes":1}'; dial $OK_NUMBER)"

# sublimite da conta
check "API recusa sublimite maior que o teto do tenant" 400 "$(api -o /dev/null -w '%{http_code}' -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxDailyMinutes":2}')"
tenant_set '{"maxDailyMinutes":10}'
account_set '{"maxDailyMinutes":1}'
seed "$TKEY" 0
seed "$AKEY" 60
check "conta no sublimite recusa" 403/21 "$(dial $OK_NUMBER)"

# liberação pela API
check "API de consumo lê o dia" 60 "$(api "$API/tenants/$TENANT/usage" | field 'd.accounts[0].usedSeconds')"
check "liberação da conta responde 200" 200 "$(api -o /dev/null -w '%{http_code}' -X POST "$API/tenants/$TENANT/usage/release" -d "{\"sipAccountId\":\"$ACCOUNT\"}")"
check "  depois de liberar a chamada passa" 200 "$(dial $OK_NUMBER 2000)"
check "  alerta de fraude do tipo minutes_cap" 1 "$(for _ in $(seq 1 16); do n=$(api "$API/fraud-alerts?sipAccountId=$ACCOUNT&kind=minutes_cap" | field 'd.records.length'); ((n > 0)) && break; sleep 5; done; echo "$n" | sed 's/^[1-9][0-9]*$/1/')"

# o consumo volta do CDR depois de reiniciar o Kamailio
sleep 4
docker restart hermes_kamailio >/dev/null
sleep 20
check "consumo do dia recarregado do CDR no boot" 1 "$(usage_of "$TKEY" | awk '{print ($1 > 0) ? 1 : 0}')"

account_set '{"maxDailyMinutes":null}'
tenant_set '{"maxDailyMinutes":null}'
finish "teto de minutos"
