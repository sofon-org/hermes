# Helpers dos testes de chamada (sipp em container na rede hermes_net). Use com `source scripts/lib/sipp.sh`.
# Exige P1 (senha SIP da 1001) e P2 (senha SIP da 1002). OUT=<nome> separa a saída de chamadas em paralelo.
: "${P1:?defina P1 (senha SIP da 1001)}"
: "${P2:?defina P2 (senha SIP da 1002)}"
DOMAIN=${DOMAIN:-empresax.voip.hermes.local}
KAM=172.30.0.10:5060
TMP=$(mktemp -d)
FAILS=0

out_file() { echo "$TMP/${OUT:-out}.txt"; }
# IP=<endereço> fixa o IP de origem (testes de banimento por IP). CSV=<linha> vira o -inf, escrito dentro do container:
# arquivo compartilhado por volume no macOS às vezes chega vazio ao container e o sipp manda campo em branco.
run_sipp() {
    docker run --rm --network hermes_net ${IP:+--ip $IP} -e CSV="${CSV:-}" --entrypoint sh hermes-carrier -c \
        'if [ -n "$CSV" ]; then printf "SEQUENTIAL\n%s\n" "$CSV" >/tmp/in.csv; set -- "$@" -inf /tmp/in.csv; fi; exec sipp "$@"' \
        sipp "$@" ${IP:+-i $IP} -nostdin >"$(out_file)" 2>&1
}
# porta e Call-ID únicos: no container o sipp é sempre o PID 1, e Call-ID/branch repetidos viram retransmissão no Kamailio.
# /dev/urandom e não $RANDOM: cada $(...) herda a semente do $RANDOM e repetiria os mesmos valores.
rnd() { od -An -N4 -tu4 /dev/urandom | tr -d ' '; }
uniq() { echo "-p $(($(rnd) % 20000 + 20000)) -cid_str %u-$(rnd)@%s"; }
# 200, ou código/causa Q.850 da primeira resposta inesperada, ou timeout
result() {
    local file code reason
    file=$(out_file)
    if grep -aq 'Successful call.*| *1 *$' "$file"; then echo "200"; return; fi
    code=$(grep -ao "received 'SIP/2.0 [0-9]*" "$file" | head -1 | grep -o '[0-9]*$')
    reason=$(grep -ao 'Reason: Q.850;cause=[0-9]*' "$file" | head -1 | grep -o '[0-9]*$')
    echo "${code:-timeout}${reason:+/$reason}"
}
check() {
    local name=$1 expected=$2 got=$3
    if [[ $got == "$expected" ]]; then echo "ok    $name ($got)"; return; fi
    echo "FALHA $name: esperado $expected, veio $got"
    FAILS=$((FAILS + 1))
    [[ -n ${DEBUG:-} ]] && grep -a -A8 "received 'SIP" "$(out_file)" | head -12
}
register_1001() {
    CSV="1001;$DOMAIN" run_sipp -sf register.xml -au 1001 -ap "${1:-$P1}" $(uniq) $KAM -m 1 -timeout 6
    result
}
# call <número> [duração ms] [timeout s]: chamada da 1001 com From 1001
call() {
    CSV="1001;$DOMAIN;-;$1;1001" run_sipp -sf call.xml -au 1001 -ap "$P1" $(uniq) $KAM -m 1 -d "${2:-1000}" -timeout "${3:-15}"
    result
}
# inbound <DID> [duração ms] [chamadas simultâneas]: vinda da operadora falsa (IP de entrada 172.30.0.51, um sipp só)
inbound() {
    local calls=${3:-1}
    IP=172.30.0.51 CSV=5521988887777 run_sipp -sf inbound.xml -s "$1" $(uniq) $KAM \
        -m "$calls" -l "$calls" -r 50 -d "${2:-1000}" -timeout 20
    result
}
# quantas chamadas do último sipp terminaram com sucesso
successes() { grep -a 'Successful call' "$(out_file)" | tail -1 | awk -F'|' '{gsub(/ /, "", $3); print $3}'; }
# 1002 registrada num "telefone" em 172.30.0.60: atende tudo, ou use `register_phone "-sf busy.xml"` para responder 486
register_phone() {
    docker rm -f hermes_test_phone >/dev/null 2>&1
    docker run -d --name hermes_test_phone --network hermes_net --ip 172.30.0.60 --entrypoint sh \
        hermes-carrier -c "printf 'SEQUENTIAL\n1002;$DOMAIN\n' >/tmp/in.csv; sipp -sf register.xml -inf /tmp/in.csv -au 1002 -ap '$P2' -i 172.30.0.60 -p 5060 $KAM -m 1 -nostdin >/dev/null 2>&1; sipp ${1:--sn uas} -i 172.30.0.60 -p 5060 -nostdin >/dev/null 2>&1" >/dev/null
    sleep 3
}
# JSON-RPC do Kamailio (htable.get, htable.flush...)
rpc() {
    curl -s -H "X-Hermes-Token: ${KAMAILIO_RPC_TOKEN:-hermes-dev-rpc-token}" \
        -d "{\"jsonrpc\":\"2.0\",\"method\":\"$1\",\"params\":${2:-[]},\"id\":1}" http://127.0.0.1:5071/RPC
}
finish() {
    docker rm -f hermes_test_phone >/dev/null 2>&1
    rm -rf "$TMP"
    echo
    if ((FAILS)); then echo "$FAILS falha(s)"; exit 1; fi
    echo "$1: tudo ok"
}
