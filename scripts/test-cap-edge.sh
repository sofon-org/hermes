#!/usr/bin/env bash
# Casos de borda do teto de minutos (ADR-0026): chamada acima de 60 s (acerto positivo), chamada em curso que segura a
# reserva e nunca é derrubada, corrida de chamadas simultâneas no limite (a trava do htable) e dia local por fuso.
# Tenant descartável (lib/fixture.sh). Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... scripts/test-cap-edge.sh
set -uo pipefail
P1=${P1:-unused} P2=${P2:-unused}
source "$(dirname "$0")/lib/sipp.sh"
source "$(dirname "$0")/lib/fixture.sh"
PGUSER=${PGUSER:-postgres}
psql_q() { docker exec hermes_postgres psql -U "$PGUSER" hermes -tAc "$1"; }
trap fixture_down EXIT
fixture_up

OK_NUMBER=11987654321
day_idx() { psql_q "SELECT ((extract(epoch FROM now())::bigint + extract(epoch FROM (now() AT TIME ZONE timezone) - (now() AT TIME ZONE 'UTC'))::bigint) / 86400) FROM tenants WHERE id = '$TENANT'"; }
seed() { rpc htable.seti "[\"usage\",\"$1\",$2]" >/dev/null; }
used() { api "$API/tenants/$TENANT/usage" | field "d.$1.usedSeconds"; }
refused_cdrs() { psql_q "SELECT count(*) FROM cdrs WHERE sip_account_id = '$ACCOUNT' AND block_reason = 'minutes_cap'"; }
# chamada de $2 ms de um IP próprio, saída em arquivo próprio ($1), para rodar em paralelo
long_call() { OUT=$1 IP=$3 CSV="$ZZ_USER;$ZZ_DOMAIN;-;$OK_NUMBER;$ZZ_USER" run_sipp -sf call.xml -au "$ZZ_USER" -ap "$ZZ_PW" $(uniq) $KAM -m 1 -d "$2" -timeout "${4:-100}"; }
burst() { OUT=burst IP=172.30.0.72 CSV="$ZZ_USER;$ZZ_DOMAIN;-;$OK_NUMBER;$ZZ_USER" run_sipp -sf call.xml -au "$ZZ_USER" -ap "$ZZ_PW" $(uniq) $KAM -m "$1" -l "$1" -r 50 -d 4000 -timeout 20; }
answered_cdrs() { psql_q "SELECT count(*) FROM cdrs WHERE sip_account_id = '$ACCOUNT' AND answered_at IS NOT NULL"; }
DAY=$(day_idx)
AKEY="a$ACCOUNT::$DAY"
TKEY="t$TENANT::$DAY"

# 1) chamada de 65 s: o acerto positivo troca a reserva de 60 s pelo consumo real (~65 s)
tenant_set '{"maxDailyMinutes":10}'
seed "$TKEY" 0; seed "$AKEY" 0
OUT=l65 long_call l65 65000 172.30.0.73 90
check "chamada de 65 s completa" 200 "$(OUT=l65 result)"
sleep 3
u=$(used tenant)
check "consumo real acima de 60 s foi contabilizado (65 a 70)" 1 "$((u >= 65 && u <= 70 ? 1 : 0))"

# 2) chamada em curso segura a reserva: com teto de 1 min, uma segunda é recusada e a primeira nunca é derrubada
tenant_set '{"maxDailyMinutes":1}'
seed "$TKEY" 0; seed "$AKEY" 0
OUT=hold long_call hold 20000 172.30.0.74 40 &
HOLD=$!
sleep 6
check "teto de 1 min: segunda chamada em paralelo é recusada" 403/21 "$(OUT=second IP=172.30.0.75 dial $OK_NUMBER)"
wait $HOLD
check "chamada em curso não foi derrubada" 200 "$(OUT=hold result)"
sleep 3
check "depois que a primeira termina o consumo cai para o real (menos de 60 s)" 1 "$(( $(used tenant) < 60 ? 1 : 0 ))"

# 3) corrida: teto de 3 min, 5 chamadas de uma vez: a trava deixa passar exatamente 3
tenant_set '{"maxDailyMinutes":3}'
seed "$TKEY" 0; seed "$AKEY" 0
before=$(refused_cdrs)
before_ans=$(answered_cdrs)
burst 5
sleep 6
check "5 chamadas simultâneas no teto de 3 min: 3 atendidas" 3 "$(($(answered_cdrs) - before_ans))"
check "  e 2 são recusadas com minutes_cap" 2 "$(($(refused_cdrs) - before))"

# 4) dia local por fuso: com o tenant em Kiritimati (+14) o dia vale outro, e o consumo semeado no dia do UTC-3 não conta
tenant_set '{"maxDailyMinutes":1,"timezone":"Pacific/Kiritimati"}'
NEWDAY=$(day_idx)
seed "$TKEY" 0; seed "$AKEY" 0
seed "t$TENANT::$DAY" 9999
seed "a$ACCOUNT::$DAY" 9999
if [[ $NEWDAY != "$DAY" ]]; then
    check "consumo de outro dia local não conta" 200 "$(dial $OK_NUMBER)"
    seed "t$TENANT::$NEWDAY" 60
    check "consumo do dia local do fuso novo conta" 403/21 "$(dial $OK_NUMBER)"
else
    echo "pulado: o fuso novo caiu no mesmo dia local"
fi
tenant_set '{"timezone":"America/Sao_Paulo","maxDailyMinutes":null}'
finish "teto de minutos (borda)"
