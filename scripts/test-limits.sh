#!/usr/bin/env bash
# Regressão do CPS e do limite por minuto por tenant e conta, do motivo de recusa no CDR (block_reason) e dos alertas de
# fraude derivados (ADR-0026), contra o compose com o perfil test, a API e o worker de pé (bun run dev). Monta um tenant
# descartável (lib/fixture.sh) e desfaz tudo no fim. O alerta depende do ciclo do worker (FRAUD_POLL_SECONDS, 30 s).
# Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... scripts/test-limits.sh
set -uo pipefail
# a fixture cria a própria conta SIP: P1 e P2 só existem para o sipp.sh não reclamar
P1=${P1:-unused} P2=${P2:-unused}
source "$(dirname "$0")/lib/sipp.sh"
source "$(dirname "$0")/lib/fixture.sh"
PGUSER=${PGUSER:-postgres}
psql_q() { docker exec hermes_postgres psql -U "$PGUSER" hermes -tAc "$1"; }
trap fixture_down EXIT
fixture_up

OK_NUMBER=11987654321
reasons() { psql_q "SELECT count(*) FROM cdrs WHERE sip_account_id = '$ACCOUNT' AND block_reason = '$1'"; }
# várias chamadas de uma vez, de um IP fixo (o ban por falha de autenticação e o pike são por IP)
burst() { IP=172.30.0.72 CSV="$ZZ_USER;$ZZ_DOMAIN;-;$OK_NUMBER;$ZZ_USER" run_sipp -sf call.xml -au "$ZZ_USER" -ap "$ZZ_PW" $(uniq) $KAM -m "$1" -l "$1" -r 50 -timeout 12; }
# começa no início de um minuto (o limite por minuto conta por minuto do relógio)
minute_start() { local s; s=$((10#$(date +%S))); ((s > 35)) && sleep $((62 - s)); return 0; }
# alerta do worker: espera até 80 s
alert_count() {
    local n=0
    for _ in $(seq 1 16); do
        n=$(api "$API/fraud-alerts?sipAccountId=$ACCOUNT&kind=$1" | field 'd.records.length')
        ((n > 0)) && break
        sleep 5
    done
    echo "$n"
}

# CPS do tenant: teto de 2 por segundo para a soma das contas
tenant_set '{"maxCps":2}'
since=$(date +%s)
burst 8
check "CPS do tenant recusa o excedente" 1 "$(docker logs --since "$since" hermes_kamailio 2>&1 | grep -c 'cps excedido' | sed 's/^[1-9][0-9]*$/1/')"
sleep 4
check "  CDR da recusa marcado como cps" 1 "$(reasons cps | sed 's/^[1-9][0-9]*$/1/')"

# sublimite da conta (tenant folgado): vale o menor
tenant_set '{"maxCps":100}'
account_set '{"maxCps":1}'
since=$(date +%s)
burst 8
check "sublimite de CPS da conta recusa o excedente" 1 "$(docker logs --since "$since" hermes_kamailio 2>&1 | grep -c 'cps excedido' | sed 's/^[1-9][0-9]*$/1/')"
check "API recusa sublimite de CPS maior que o do tenant" 400 "$(api -o /dev/null -w '%{http_code}' -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxCps":101}')"
account_set '{"maxCps":null}'
rpc htable.flush '["cps"]' >/dev/null

# limite por minuto da conta: 2 chamadas passam, a terceira é recusada; emergência nunca conta
account_set '{"maxCallsPerMinute":2}'
minute_start
check "1a chamada do minuto" 200 "$(dial $OK_NUMBER)"
check "2a chamada do minuto" 200 "$(dial $OK_NUMBER)"
check "3a chamada do minuto é recusada" 503/34 "$(dial $OK_NUMBER)"
check "  CDR da recusa marcado como rate_limit" 1 "$(sleep 3; reasons rate_limit | sed 's/^[1-9][0-9]*$/1/')"
check "  emergência (190) passa mesmo no limite" 200 "$(dial 190)"
check "API recusa sublimite por minuto maior que o do tenant" 400 "$(tenant_set '{"maxCallsPerMinute":5}'; api -o /dev/null -w '%{http_code}' -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxCallsPerMinute":6}')"
check "  alerta de fraude do tipo rate_limit" 1 "$(alert_count rate_limit | sed 's/^[1-9][0-9]*$/1/')"

# sem limite definido a conta volta a passar (o valor do servidor só gera alerta)
account_set '{"maxCallsPerMinute":null}'
tenant_set '{"maxCallsPerMinute":null}'
rpc htable.flush '["callrate"]' >/dev/null
check "sem limite por minuto a chamada passa" 200 "$(dial $OK_NUMBER)"

# varredura de destinos: mais de 5 tentativas bloqueadas no mesmo minuto geram alerta
minute_start
IP=172.30.0.72 CSV="$ZZ_USER;$ZZ_DOMAIN;-;00441234567890;$ZZ_USER" run_sipp -sf call.xml -au "$ZZ_USER" -ap "$ZZ_PW" $(uniq) $KAM -m 7 -l 7 -r 10 -timeout 12
check "tentativas em destino bloqueado ficam marcadas" 1 "$(sleep 3; reasons destination | sed 's/^[1-9][0-9]*$/1/')"
check "  alerta de fraude do tipo destination" 1 "$(alert_count destination | sed 's/^[1-9][0-9]*$/1/')"

tenant_set '{"maxCps":10}'
finish "limites"
