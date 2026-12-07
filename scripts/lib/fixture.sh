# Fixture descartável dos testes de limites e restrições (ADR-0025 e 0026): cria pela API um tenant isolado ("zz-test") com
# plano de rotas, grupo e tronco apontando para a operadora falsa (172.30.0.50), uma conta SIP (9901) com DID padrão, e
# desfaz tudo no fim. Não depende do tenant empresax. Use com `source scripts/lib/sipp.sh` antes e `trap fixture_down EXIT`.
# Credenciais: ADMIN_EMAIL e ADMIN_PASSWORD (variáveis de ambiente, nunca em arquivo).
API=${API:-http://localhost:3334/api/v1}
# o jar fica fora do $TMP: o `finish` do sipp.sh apaga o $TMP antes do trap EXIT, e a limpeza precisa da sessão
JAR=$(mktemp)
api() { curl -s -b "$JAR" -c "$JAR" -H 'content-type: application/json' "$@"; }
# o Fastify recusa DELETE com content-type json e corpo vazio: sem o header
del() { curl -s -b "$JAR" -X DELETE "$1" >/dev/null; }
field() { bun -e "const d = JSON.parse(await Bun.stdin.text()); console.log($1)"; }
# o worker agrupa os pedidos de reload (debounce) e o Kamailio recarrega em seguida
settle() { sleep "${1:-7}"; }

ZZ_DOMAIN=zztest.voip.hermes.local
ZZ_DID=551100009901
ZZ_USER=9901
TRUNK="" GROUP="" PLAN="" ROUTE55="" ROUTE19="" TENANT="" ACCOUNT="" DIDID=""

fixture_up() {
    : "${ADMIN_EMAIL:?defina ADMIN_EMAIL}" "${ADMIN_PASSWORD:?defina ADMIN_PASSWORD}"
    api -X POST "$API/auth/login" -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}" >/dev/null
    TRUNK=$(api -X POST "$API/trunks" -d '{"name":"zz-test-tronco","authType":"ip","host":"172.30.0.50"}' | field d.trunk.id)
    GROUP=$(api -X POST "$API/trunk-groups" -d "{\"name\":\"zz-test-grupo\",\"trunkIds\":[\"$TRUNK\"]}" | field d.trunkGroup.id)
    PLAN=$(api -X POST "$API/route-plans" -d '{"name":"zz-test-plano"}' | field d.routePlan.id)
    ROUTE55=$(api -X POST "$API/route-plans/$PLAN/routes" -d "{\"name\":\"zz-55\",\"prefix\":\"55\",\"trunkGroupId\":\"$GROUP\"}" | field d.route.id)
    ROUTE19=$(api -X POST "$API/route-plans/$PLAN/routes" -d "{\"name\":\"zz-19\",\"prefix\":\"19\",\"trunkGroupId\":\"$GROUP\"}" | field d.route.id)
    TENANT=$(api -X POST "$API/tenants" -d "{\"name\":\"zz-test\",\"sipDomain\":\"$ZZ_DOMAIN\",\"routePlanId\":\"$PLAN\",\"maxInbound\":10,\"maxOutbound\":10}" | field d.tenant.id)
    local created
    created=$(api -X POST "$API/tenants/$TENANT/sip-accounts" -d "{\"username\":\"$ZZ_USER\",\"areaCode\":\"11\"}")
    ACCOUNT=$(echo "$created" | field d.sipAccount.id)
    ZZ_PW=$(echo "$created" | field d.generatedPassword)
    DIDID=$(api -X POST "$API/dids" -d "{\"number\":\"$ZZ_DID\",\"tenantId\":\"$TENANT\",\"destinationType\":\"sip_account\",\"destinationSipAccountId\":\"$ACCOUNT\"}" | field d.did.id)
    api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d "{\"callerIdDidId\":\"$DIDID\"}" >/dev/null
    DOMAIN=$ZZ_DOMAIN
    # tentativas anteriores com credencial errada banem o IP do container do sipp (AUTH_FAIL_LIMIT)
    rpc htable.flush '["authfail"]' >/dev/null
    settle 6
}

fixture_down() {
    [[ -n $DIDID ]] && del "$API/dids/$DIDID"
    [[ -n $TENANT ]] && del "$API/tenants/$TENANT"
    [[ -n $ROUTE55 ]] && del "$API/route-plans/$PLAN/routes/$ROUTE55"
    [[ -n $ROUTE19 ]] && del "$API/route-plans/$PLAN/routes/$ROUTE19"
    [[ -n $PLAN ]] && del "$API/route-plans/$PLAN"
    [[ -n $GROUP ]] && del "$API/trunk-groups/$GROUP"
    [[ -n $TRUNK ]] && del "$API/trunks/$TRUNK"
    settle 3
    rm -f "$JAR"
}

# dial <número> [duração ms] [timeout s]: chamada da conta descartável (From 9901)
dial() {
    CSV="$ZZ_USER;$ZZ_DOMAIN;-;$1;$ZZ_USER" run_sipp -sf call.xml -au "$ZZ_USER" -ap "$ZZ_PW" $(uniq) $KAM -m 1 -d "${2:-1000}" -timeout "${3:-15}"
    result
}
tenant_set() { api -X PATCH "$API/tenants/$TENANT" -d "$1" >/dev/null; settle; }
account_set() { api -X PATCH "$API/tenants/$TENANT/sip-accounts/$ACCOUNT" -d "$1" >/dev/null; settle; }
