#!/bin/sh
# Sobe o RTPengine em foreground, configurado só por env (mesma imagem em dev e no Dokploy).
#   RTP_INTERFACE   interface de rede da mídia (padrão: a da rota default)
#   RTP_ADVERTISE   IP público anunciado no SDP (vazio = o IP da interface)
#   RTP_PORT_MIN/MAX faixa de portas RTP
#   NG_LISTEN       onde ouve o protocolo ng do Kamailio
set -eu

iface="${RTP_INTERFACE:-$(ip route show default | awk '{print $5; exit}')}"
addr="$(ip -4 -o addr show dev "$iface" | awk '{split($4, a, "/"); print a[1]; exit}')"
interface="$addr"
if [ -n "${RTP_ADVERTISE:-}" ]; then interface="$addr!$RTP_ADVERTISE"; fi

exec rtpengine \
    --foreground \
    --log-stderr \
    --log-level="${RTP_LOG_LEVEL:-6}" \
    --table=-1 \
    --interface="$interface" \
    --listen-ng="${NG_LISTEN:-0.0.0.0:22222}" \
    --listen-cli=127.0.0.1:9900 \
    --port-min="${RTP_PORT_MIN:-30000}" \
    --port-max="${RTP_PORT_MAX:-40000}" \
    --delete-delay=0 \
    --timeout=60 \
    --silent-timeout=3600
