#!/usr/bin/env bash
# Suíte de carga completa: rampa de CPS, failover, áudio G.711 pelo RTPengine, RabbitMQ pausado e parado no meio da carga
# e soak de memória. Guarda a saída do sipp, a série de CPU/memória e um resumo em markdown em $RESULTS.
# Pré-requisitos: os do load-test.sh (fase 2 montada, API de pé, worker de pé, perfil test) e o Kamailio com CPS e pike altos:
#   KAMAILIO_PIKE_DENSITY=100000 docker compose --profile test up -d kamailio
# O CPS agora é do tenant (padrão 10, ADR-0026): o script sobe o do tenant para 10000 durante a carga e o devolve no fim.
# Uso: P1=... P2=... RESULTS=/caminho scripts/load-suite.sh [cenários]   (padrão: ramp failover media rabbit soak)
# O cenário rabbit pausa e para o RabbitMQ do compose local: só rode contra o banco de dev.
set -uo pipefail
source "$(dirname "$0")/lib/sipp.sh"

API=${API:-http://localhost:3334/api/v1}
PGUSER=${PGUSER:-postgres}
RES=${RESULTS:-$PWD/load-results}
SCENARIOS=${*:-ramp failover media rabbit soak}
mkdir -p "$RES"
SUMMARY="$RES/summary.md"
JAR="$TMP/cookies"
api() { curl -s -b "$JAR" -c "$JAR" -H 'content-type: application/json' "$@"; }
field() { bun -e "const d = JSON.parse(await Bun.stdin.text()); console.log($1)"; }
psql_q() { docker exec hermes_postgres psql -U "$PGUSER" hermes -tAc "$1"; }

api -X POST "$API/auth/login" -d "{\"email\":\"${ADMIN_EMAIL:-admin@hermes.local}\",\"password\":\"${ADMIN_PASSWORD:-hermes-dev-admin-123}\"}" >/dev/null
TENANT=$(api "$API/tenants?search=empresax" | field 'd.records[0].id')
ACCOUNT=$(api "$API/tenants/$TENANT/sip-accounts?search=1001" | field 'd.records[0].id')
DEAD=$(api "$API/trunks?search=Operadora%20A" | field 'd.records[0].id')

dead_trunk() { api -X PATCH "$API/trunks/$DEAD" -d "{\"status\":\"$1\"}" >/dev/null; sleep 5; }
restore() {
    docker unpause hermes_rabbitmq >/dev/null 2>&1
    docker start hermes_rabbitmq >/dev/null 2>&1
    api -X PATCH "$API/trunks/$DEAD" -d '{"status":"active"}' >/dev/null
    api -X PATCH "$API/tenants/$TENANT" -d '{"maxInbound":5,"maxOutbound":5,"maxCps":10}' >/dev/null
    api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxOutbound":2}' >/dev/null
}
trap restore EXIT
api -X PATCH "$API/tenants/$TENANT" -d '{"maxInbound":5,"maxOutbound":5000,"maxCps":10000}' >/dev/null
api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxOutbound":null}' >/dev/null
sleep 12   # o worker agrupa o reload (debounce); sem esperar, os limites antigos (5 canais) ainda valem no Kamailio

sample() { # t canais, depois "nome cpu mem / limite" de cada container
    local active line
    active=$(rpc dlg.stats_active | field 'd.result.ongoing')
    line=$(docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' hermes_kamailio hermes_rtpengine hermes_postgres | tr '\n' ' ')
    printf '%s %s %s\n' "$1" "$active" "$line" >>"$RES/$NAME.stats"
}

# peak <coluna do awk> sobre o arquivo de série: usa o formato "t canais nome cpu mem/limite ..." por container
series_peak() { # <container> <cpu|mem>
    awk -v c="$1" -v what="$2" '
        { for (i = 3; i <= NF; i++) if ($i == c) { cpu = $(i + 1); mem = $(i + 2); gsub(/%/, "", cpu)
            if (mem ~ /GiB/) { sub(/GiB/, "", mem); mem *= 1024 } else { sub(/MiB/, "", mem) }
            v = (what == "cpu") ? cpu : mem; if (v + 0 > max) max = v + 0 } }
        END { printf "%.0f", max }' "$RES/$NAME.stats"
}
series_last_mem() { # <container>
    awk -v c="$1" '{ for (i = 3; i <= NF; i++) if ($i == c) { mem = $(i + 2); if (mem ~ /GiB/) { sub(/GiB/, "", mem); mem *= 1024 } else { sub(/MiB/, "", mem) } last = mem } } END { printf "%.0f", last }' "$RES/$NAME.stats"
}
series_first_mem() {
    awk -v c="$1" '{ for (i = 3; i <= NF; i++) if ($i == c) { mem = $(i + 2); if (mem ~ /GiB/) { sub(/GiB/, "", mem); mem *= 1024 } else { sub(/MiB/, "", mem) } print mem; exit } }' "$RES/$NAME.stats" | awk '{ printf "%.0f", $1 }'
}
series_peak_channels() { awk '{ if ($2 + 0 > max) max = $2 + 0 } END { print max + 0 }' "$RES/$NAME.stats"; }

# run_load <nome> <cps> <total> <duração ms> [cenário xml] [hook]
run_load() {
    local name=$1 cps=$2 total=$3 dur=$4 scen=${5:-call.xml} hook=${6:-}
    NAME=$name
    : >"$RES/$name.stats"
    docker exec hermes_test_carrier sh -c ': > /tmp/carrier.log'
    check "REGISTER 1001 ($name)" 200 "$(register_1001)"
    local start; start=$(date +%s)
    echo "== $name: $cps cps, $dur ms, $total chamadas, cenário $scen"

    CSV="1001;$DOMAIN;-;11987654321;1001" OUT=$name run_sipp -sf "$scen" -au 1001 -ap "$P1" $(uniq) $KAM \
        -r "$cps" -l $((cps * dur / 1000 + 300)) -m "$total" -d "$dur" -timeout 900 -max_socket 9000 -trace_err -error_file /dev/stderr &
    local sipp_pid=$!
    local hook_pid=""
    if [[ -n $hook ]]; then ( sleep 15; $hook ) & hook_pid=$!; fi

    while kill -0 "$sipp_pid" 2>/dev/null; do
        sleep 4
        sample "$(($(date +%s) - start))"
    done
    wait "$sipp_pid"
    [[ -n $hook_pid ]] && wait "$hook_pid" 2>/dev/null
    local elapsed=$(($(date +%s) - start + 5))
    sleep 25   # worker esvazia a fila de CDR

    local ok failed cdrs answered codes kam_err rtp_err
    ok=$(OUT=$name successes)
    failed=$(grep -a 'Failed call' "$(OUT=$name out_file)" | tail -1 | awk -F'|' '{gsub(/ /, "", $3); print $3}')
    read -r cdrs answered <<<"$(psql_q "select count(*), count(*) filter (where answered_at is not null) from cdrs where tenant_id='$TENANT' and direction='outbound' and started_at >= to_timestamp($start)" | tr '|' ' ')"
    codes=$(psql_q "select string_agg(sip_code || ':' || n, ' ') from (select sip_code, count(*) n from cdrs where tenant_id='$TENANT' and direction='outbound' and started_at >= to_timestamp($start) group by 1 order by 2 desc) t")
    kam_err=$(docker logs --since "${elapsed}s" hermes_kamailio 2>&1 | grep -E 'ERROR|CRITICAL' | grep -v 'AMQP\|uac_reg' | sed -E 's/^[0-9()]+ //; s/callid=[^ ]+//; s/calllen=[0-9]+//; s/\([0-9]+, [0-9]+\)//' | sort | command uniq -c | sort -rn | head -3 | tr '\n' ';' | sed 's/  */ /g')
    rtp_err=$(docker logs --since "${elapsed}s" hermes_rtpengine 2>&1 | grep -c 'Ran out of ports')
    cp "$(OUT=$name out_file)" "$RES/$name.sipp.txt"
    local row
    row="| $name | $cps | $total | $(series_peak_channels) | ${ok:-0} | ${failed:-0} | ${cdrs:-0} | ${codes:-} | $(series_peak hermes_kamailio cpu)% | $(series_first_mem hermes_kamailio) para $(series_last_mem hermes_kamailio) MiB | $(series_peak hermes_rtpengine cpu)% | $(series_peak hermes_rtpengine mem) MiB | $(series_peak hermes_postgres cpu)% | ${rtp_err} | ${kam_err:-} |"
    echo "$row" | tee -a "$RES/rows.md"
    check "$name: um CDR por chamada completa" "${ok:-0}" "${cdrs:-0}"
}

header() {
    {
        echo "| Cenário | Chamadas/s | Chamadas | Pico de canais | Completas | Falhas sipp | CDRs | Códigos SIP | Kamailio CPU pico | Kamailio mem (início para fim) | RTPengine CPU pico | RTPengine mem pico | Postgres CPU pico | RTPengine sem porta | Erros do Kamailio |"
        echo "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"
    } | tee "$RES/rows.md"
}

# ---- hooks que rodam no meio da carga ----
hook_rabbit_pause() { docker pause hermes_rabbitmq >/dev/null; sleep 25; docker unpause hermes_rabbitmq >/dev/null; }
hook_rabbit_stop() { docker stop hermes_rabbitmq >/dev/null; sleep 25; docker start hermes_rabbitmq >/dev/null; }

queue_state() { docker exec hermes_rabbitmq rabbitmqctl list_queues name messages consumers 2>/dev/null | grep cdr-insert; }

header
dead_trunk inactive
for scenario in $SCENARIOS; do
    case $scenario in
    ramp)
        run_load ramp-50 50 2000 20000
        run_load ramp-100 100 4000 20000
        run_load ramp-200 200 8000 20000
        run_load ramp-300 300 12000 15000
        ;;
    failover)
        dead_trunk active
        run_load failover-20 20 600 10000
        dead_trunk inactive
        ;;
    media)
        run_load media-20 20 400 12000 call-media.xml
        ;;
    rabbit)
        run_load rabbit-pausado 50 3000 20000 call.xml hook_rabbit_pause
        echo "fila após pausa: $(queue_state)" | tee -a "$RES/rows.md"
        run_load rabbit-parado 50 3000 20000 call.xml hook_rabbit_stop
        sleep 15
        echo "fila após parada: $(queue_state)" | tee -a "$RES/rows.md"
        ;;
    soak)
        run_load soak-25 25 7500 20000
        ;;
    esac
done

restore
trap - EXIT
cp "$RES/rows.md" "$SUMMARY"
finish "suíte de carga"
