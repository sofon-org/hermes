#!/usr/bin/env bash
# Regressão do bloqueio de destino por tenant e conta e da chave de internacional (ADR-0025), contra o compose com o perfil
# test e a API de pé (bun run dev). Monta um tenant descartável (lib/fixture.sh) e um destino bloqueado, e desfaz tudo no fim.
# Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... scripts/test-destinations.sh
set -uo pipefail
# a fixture cria a própria conta SIP: P1 e P2 só existem para o sipp.sh não reclamar
P1=${P1:-unused} P2=${P2:-unused}
source "$(dirname "$0")/lib/sipp.sh"
source "$(dirname "$0")/lib/fixture.sh"
# o destino bloqueado de teste é apagado por prefixo (também sobra de uma rodada que morreu no meio)
unblock() {
    local id
    id=$(api "$API/blocked-destinations" | field "d.blockedDestinations.find((b) => b.prefix === '441234')?.id ?? ''")
    [[ -n $id ]] && del "$API/blocked-destinations/$id"
}
cleanup() {
    unblock
    fixture_down
}
trap cleanup EXIT
fixture_up
unblock

check "internacional bloqueado por padrão" 403/21 "$(dial 00441234567890)"

tenant_set '{"allowInternational":true}'
check "com a chave ligada passa pelo filtro (sem rota: 503/38)" 503/38 "$(dial 00441234567890)"

unblock
api -X POST "$API/blocked-destinations" -d '{"prefix":"441234","description":"teste"}' >/dev/null
settle
check "prefixo cadastrado vale com a chave ligada" 403/21 "$(dial 00441234567890)"
unblock
settle

tenant_set '{"allowInternational":false,"blockedPrefixes":["5511987"]}'
check "prefixo extra do tenant bloqueia" 403/21 "$(dial 11987654321)"
check "  outro número do mesmo DDD passa pelo filtro" 200 "$(dial 11977654321 20)"
tenant_set '{"blockedPrefixes":["19"]}'
check "emergência (190) nunca bloqueada" 200 "$(dial 190 20)"

tenant_set '{"blockedPrefixes":[]}'
account_set '{"blockedPrefixes":["5511987"]}'
check "prefixo extra da conta bloqueia" 403/21 "$(dial 11987654321)"
account_set '{"blockedPrefixes":[]}'
check "sem prefixo a chamada completa" 200 "$(dial 11987654321 20)"

check "API recusa prefixo inválido" 400 "$(api -o /dev/null -w '%{http_code}' -X PATCH "$API/tenants/$TENANT" -d '{"blockedPrefixes":["+55"]}')"
check "API recusa prefixo repetido" 400 "$(api -o /dev/null -w '%{http_code}' -X PATCH "$API/tenants/$TENANT" -d '{"blockedPrefixes":["55","55"]}')"

finish "destinos"
