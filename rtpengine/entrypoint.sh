#!/bin/sh
# Sobe o RTPengine em foreground, configurado só por env (mesma imagem em dev e no Dokploy).
#   RTP_INTERFACE   interface de rede da mídia (padrão: a da rota default)
#   RTP_ADVERTISE   IP público anunciado no SDP (vazio = o IP da interface)
#   RTP_PORT_MIN/MAX faixa de portas RTP
#   RTP_KERNEL      1 = encaminha a mídia no kernel (módulo xt_RTPENGINE no host, ADR-0022). Sem o módulo carregado, avisa e
#                   segue em userspace: nunca deixa de subir por causa disso
#   NG_LISTEN       onde ouve o protocolo ng do Kamailio
set -eu

iface="${RTP_INTERFACE:-$(ip route show default | awk '{print $5; exit}')}"
addr="$(ip -4 -o addr show dev "$iface" | awk '{split($4, a, "/"); print a[1]; exit}')"
interface="$addr"
if [ -n "${RTP_ADVERTISE:-}" ]; then interface="$addr!$RTP_ADVERTISE"; fi

# Modo kernel só com o módulo carregado no host (/proc/rtpengine/control). A tabela 0 e a regra nftables (cadeia própria,
# o RTPENGINE target) são criadas pelo próprio rtpengine; exige cap NET_ADMIN e host network.
table="-1"
nft_args=""
if [ "${RTP_KERNEL:-0}" = "1" ]; then
    if [ -e /proc/rtpengine/control ]; then
        table="0"
        nft_args="--nftables-chain=rtpengine --nftables-base-chain=input --nftables-family=ip"
        echo "rtpengine: modo kernel (tabela 0)" >&2
    else
        echo "rtpengine: RTP_KERNEL=1, mas o módulo xt_RTPENGINE não está carregado no host; seguindo em userspace" >&2
    fi
fi

# shellcheck disable=SC2086
exec rtpengine \
    --foreground \
    --log-stderr \
    --log-level="${RTP_LOG_LEVEL:-6}" \
    --table="$table" \
    $nft_args \
    --interface="$interface" \
    --listen-ng="${NG_LISTEN:-0.0.0.0:22222}" \
    --listen-cli=127.0.0.1:9900 \
    --port-min="${RTP_PORT_MIN:-30000}" \
    --port-max="${RTP_PORT_MAX:-40000}" \
    --delete-delay=0 \
    --timeout=60 \
    --silent-timeout=3600
