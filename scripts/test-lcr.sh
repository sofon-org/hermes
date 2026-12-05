#!/usr/bin/env bash
# Regressão do LCR por custo (grupo `lowest_cost`), contra o compose local com o perfil test e a API de pé (bun run dev).
# Pré-requisitos: os mesmos da fase 2 (tenant empresax, conta 1001 com P1, operadora falsa em 172.30.0.50) e as migrations
# 0010, 0011 e 0012 aplicadas no banco principal. Cria, pela API, dois troncos (um morto em 172.30.0.99 e a operadora falsa), um
# grupo de ordem manual [morto, falsa] e a rota 5599 no plano do tenant; apaga tudo no fim (também se o script falhar).
# O failover é contado pelo log do Kamailio ("failover para o próximo tronco"): 0 = saiu direto pelo primeiro da ordem.
# Cobre também o modo random, a tarifa 30/6 com taxa e o appliedRate do CDR (migration 0012 e sort_order 2 no kamailio.cfg).
# Uso: P1=... P2=... scripts/test-lcr.sh
set -uo pipefail
source "$(dirname "$0")/lib/sipp.sh"

API=${API:-http://localhost:3334/api/v1}
JAR="$TMP/cookies"
NUMBER=99987654321   # E.164 5599987654321: casa a rota 5599 e o prefixo de tarifa 559998
api() { curl -s -b "$JAR" -c "$JAR" -H 'content-type: application/json' "$@"; }
# o Fastify recusa DELETE com content-type json e corpo vazio: sem o header (senão a limpeza falha em silêncio)
del() { curl -s -b "$JAR" -X DELETE "$1" >/dev/null; }
field() { bun -e "const d = JSON.parse(await Bun.stdin.text()); console.log($1)"; }
# o worker agrupa os pedidos de reload (debounce) e o drouting recarrega em seguida
settle() { sleep 5; }

TRUNK_DEAD="" TRUNK_LIVE="" GROUP="" ROUTE="" PLAN=""
cleanup() {
    [[ -n $ROUTE ]] && del "$API/route-plans/$PLAN/routes/$ROUTE"
    [[ -n $GROUP ]] && del "$API/trunk-groups/$GROUP"
    [[ -n $TRUNK_DEAD ]] && del "$API/trunks/$TRUNK_DEAD"
    [[ -n $TRUNK_LIVE ]] && del "$API/trunks/$TRUNK_LIVE"
    settle
}
trap cleanup EXIT

api -X POST "$API/auth/login" -d "{\"email\":\"${ADMIN_EMAIL:-admin@hermes.local}\",\"password\":\"${ADMIN_PASSWORD:-hermes-dev-admin-123}\"}" >/dev/null
PLAN=$(api "$API/tenants?search=empresax" | field 'd.records[0].routePlanId')
TRUNK_DEAD=$(api -X POST "$API/trunks" -d '{"name":"lcr-test-morto","authType":"ip","host":"172.30.0.99"}' | field d.trunk.id)
TRUNK_LIVE=$(api -X POST "$API/trunks" -d '{"name":"lcr-test-viva","authType":"ip","host":"172.30.0.50"}' | field d.trunk.id)
# ordem manual: o morto primeiro. Só a ordenação por custo pode mandar a chamada direto para a viva.
GROUP=$(api -X POST "$API/trunk-groups" -d "{\"name\":\"lcr-test\",\"trunkIds\":[\"$TRUNK_DEAD\",\"$TRUNK_LIVE\"],\"ordering\":\"lowest_cost\"}" | field d.trunkGroup.id)
ROUTE=$(api -X POST "$API/route-plans/$PLAN/routes" -d "{\"name\":\"lcr-test\",\"prefix\":\"5599\",\"trunkGroupId\":\"$GROUP\"}" | field d.route.id)
rate() { api -X POST "$API/trunks/$1/rates" -d "{\"prefix\":\"$2\",\"costPerMinute\":$3}" | field d.rate.id; }
set_cost() { api -X PATCH "$API/trunks/$1/rates/$2" -d "{\"costPerMinute\":$3}" >/dev/null; }
set_ordering() { api -X PATCH "$API/trunk-groups/$GROUP" -d "{\"ordering\":\"$1\"}" >/dev/null; }

# liga e conta quantos failovers o Kamailio fez durante a chamada
failovers_of_call() {
    local since
    since=$(date +%s)
    call "$NUMBER" 1000 25 >"$TMP/result"
    docker logs --since "$since" hermes_kamailio 2>&1 | grep -c 'failover para o próximo tronco'
}
expect_call() { # <nome> <failovers esperados>
    local failovers result
    failovers=$(failovers_of_call)
    result=$(cat "$TMP/result")
    check "$1: chamada completa" 200 "$result"
    check "  failovers" "$2" "$failovers"
}

check "REGISTER 1001" 200 "$(register_1001)"

# viva 0,01 e morta 0,05: a viva é a mais barata
RATE_LIVE=$(rate "$TRUNK_LIVE" 55 0.01)
RATE_DEAD=$(rate "$TRUNK_DEAD" 55 0.05)
settle
expect_call "mais barata (viva) primeiro, apesar da ordem manual" 0

set_cost "$TRUNK_DEAD" "$RATE_DEAD" 0.001
settle
expect_call "mais barata (morta) falha e cai na seguinte" 1

set_cost "$TRUNK_DEAD" "$RATE_DEAD" 0.05
set_ordering manual
settle
expect_call "ordenação manual ignora a tarifa" 1

set_ordering lowest_cost
settle
expect_call "volta para lowest_cost" 0

del "$API/trunks/$TRUNK_DEAD/rates/$RATE_DEAD"
set_cost "$TRUNK_LIVE" "$RATE_LIVE" 0.5
settle
expect_call "tronco sem tarifa vai para o fim (mesmo mais caro que a outra)" 0

# prefixo de tarifa mais longo que o da rota (559998 > 5599): a morta fica mais barata só naquele destino
rate "$TRUNK_DEAD" 559998 0.001 >/dev/null
settle
expect_call "prefixo de tarifa mais longo vence" 1

# random: embaralha por chamada (sort_order 2 do drouting + lista com N grupos). Com [morta, viva] a morta sai primeiro em
# metade das chamadas: o número de failovers por chamada varia entre 0 e 1. 12 chamadas, chance de todas iguais: 0,05%.
set_ordering random
settle
zeros=0 ones=0 bad=0
for _ in $(seq 12); do
    failovers=$(failovers_of_call)
    [[ $(cat "$TMP/result") == 200 ]] || bad=$((bad + 1))
    if ((failovers == 0)); then zeros=$((zeros + 1)); else ones=$((ones + 1)); fi
done
echo "random: ${zeros} chamadas direto na viva, ${ones} com failover (morta sorteada primeiro)"
check "random: todas as chamadas completam (failover cobre a morta)" 0 "$bad"
check "random: houve chamada direto na viva" yes "$([[ $zeros -ge 1 ]] && echo yes || echo no)"
check "random: houve chamada com failover (a ordem muda por chamada)" yes "$([[ $ones -ge 1 ]] && echo yes || echo no)"

# o mesmo grupo de volta para manual: a ordem fixa (morta primeiro) reaparece, sem sorteio
set_ordering manual
settle
expect_call "manual depois de random: morta primeiro, 1 failover" 1

# tarifa com mínimo/incremento 30/6 e taxa de discagem: chamada de 1 s cobra 30 s + taxa = 0,05 + 0,5 min * 0,6 = 0,35
set_ordering lowest_cost
api -X PATCH "$API/trunks/$TRUNK_LIVE/rates/$RATE_LIVE" -d '{"costPerMinute":0.6,"connectionFee":0.05,"minSeconds":30,"incrementSeconds":6}' >/dev/null
settle
expect_call "tarifa 30/6 com taxa (a morta ainda é mais barata em 559998: 1 failover)" 1
FROM=$(date -u -v-1H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '-1 hour' +%Y-%m-%dT%H:%M:%SZ)
TO=$(date -u -v+1H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '+1 hour' +%Y-%m-%dT%H:%M:%SZ)
CDR=$(api "$API/cdrs?from=$FROM&to=$TO&direction=outbound&trunkId=$TRUNK_LIVE&pageSize=1")
check "CDR: custo estimado 30/6 + taxa" 0.35 "$(echo "$CDR" | field 'd.records[0].estimatedCost')"
check "CDR: appliedRate" "55/0.6/0.05/30/6" "$(echo "$CDR" | field 'Object.values(d.records[0].appliedRate).join("/")')"

# apaga o que criou antes do finish (ele remove o cookie da sessão)
cleanup
trap - EXIT
finish "LCR"
