#!/usr/bin/env bash
# Teste de carga de sinalização (fase 6): N chamadas por segundo, cada uma com D ms, da conta 1001 para a operadora falsa.
# Concorrência em regime ~ CPS x duração (50 cps x 20 s = 1000 canais). Sem áudio: mídia em volume se mede no servidor.
# Pré-requisitos: os da fase 2, API de pé (bun run dev) e o Kamailio subido com CPS e pike altos:
#   KAMAILIO_PIKE_DENSITY=100000 docker compose --profile test up -d kamailio
# O CPS agora é do tenant (padrão 10, ADR-0026): o script sobe o do tenant para 10000 durante a carga e o devolve no fim.
# Uso: P1=... P2=... CPS=50 DURATION_MS=20000 TOTAL=3000 scripts/load-test.sh
set -uo pipefail
source "$(dirname "$0")/lib/sipp.sh"

CPS=${CPS:-50}
DURATION_MS=${DURATION_MS:-20000}
TOTAL=${TOTAL:-3000}
API=${API:-http://localhost:3334/api/v1}
JAR="$TMP/cookies"
api() { curl -s -b "$JAR" -c "$JAR" -H 'content-type: application/json' "$@"; }
field() { bun -e "const d = JSON.parse(await Bun.stdin.text()); console.log($1)"; }

api -X POST "$API/auth/login" -d "{\"email\":\"${ADMIN_EMAIL:-admin@hermes.local}\",\"password\":\"${ADMIN_PASSWORD:-hermes-dev-admin-123}\"}" >/dev/null
TENANT=$(api "$API/tenants?search=empresax" | field 'd.records[0].id')
ACCOUNT=$(api "$API/tenants/$TENANT/sip-accounts?search=1001" | field 'd.records[0].id')
DEAD=$(api "$API/trunks?search=Operadora%20A" | field 'd.records[0].id')

# sem o tronco morto no caminho (senão cada chamada espera 5 s de failover) e com limites acima da carga
api -X PATCH "$API/trunks/$DEAD" -d '{"status":"inactive"}' >/dev/null
api -X PATCH "$API/tenants/$TENANT" -d '{"maxInbound":5,"maxOutbound":5000,"maxCps":10000}' >/dev/null
api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxOutbound":null}' >/dev/null
sleep 4
restore() {
    api -X PATCH "$API/trunks/$DEAD" -d '{"status":"active"}' >/dev/null
    api -X PATCH "$API/tenants/$TENANT" -d '{"maxInbound":5,"maxOutbound":5,"maxCps":10}' >/dev/null
    api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d '{"maxOutbound":2}' >/dev/null
}
trap restore EXIT

check "REGISTER 1001" 200 "$(register_1001)"
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
echo "carga: $CPS cps, $DURATION_MS ms por chamada, $TOTAL chamadas (pico esperado ~$((CPS * DURATION_MS / 1000)) canais)"

CSV="1001;$DOMAIN;-;11987654321;1001" OUT=load run_sipp -sf call.xml -au 1001 -ap "$P1" $(uniq) $KAM \
    -r "$CPS" -l $((CPS * DURATION_MS / 1000 + 200)) -m "$TOTAL" -d "$DURATION_MS" -timeout 600 -max_socket 5000 &
sipp_pid=$!

peak=0
while kill -0 "$sipp_pid" 2>/dev/null; do
    sleep 10
    active=$(rpc dlg.stats_active | field 'd.result.ongoing')
    ((active > peak)) && peak=$active
    stats=$(docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' hermes_kamailio hermes_rtpengine hermes_postgres | awk '{printf "%s cpu %s mem %s | ", $1, $2, $3}')
    echo "  canais ativos $active | $stats"
done
wait "$sipp_pid"

ok=$(OUT=load successes)
failed=$(grep -a 'Failed call' "$(OUT=load out_file)" | tail -1 | awk -F'|' '{gsub(/ /, "", $3); print $3}')
sleep 5
ended=$(date -u -v+1M +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '+1 min' +%Y-%m-%dT%H:%M:%SZ)
cdrs=$(api "$API/cdrs?from=$started&to=$ended&direction=outbound&limit=1" | field 'd.total')
echo "resultado: $ok completas, $failed falhas, pico de $peak canais, $cdrs CDRs de saída gravados"
check "todas as chamadas completaram" "$TOTAL" "$ok"
check "um CDR por chamada" "$TOTAL" "$cdrs"
# restaura antes do finish: ele apaga o diretório temporário com o cookie da API
restore
trap - EXIT
finish "carga"
