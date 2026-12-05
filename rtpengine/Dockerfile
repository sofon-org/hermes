# RTPengine (ADR-0003 e ADR-0022): userspace por padrão, modo kernel opcional se o host tiver o módulo xt_RTPENGINE. Debian trixie traz a 12.5 multi-arch.
FROM debian:trixie-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends rtpengine-daemon iproute2 netcat-openbsd \
    && rm -rf /var/lib/apt/lists/*

COPY entrypoint.sh /entrypoint.sh
COPY rtpengine-stats /usr/local/bin/rtpengine-stats
RUN chmod +x /entrypoint.sh /usr/local/bin/rtpengine-stats

# 22222/udp: protocolo ng (controle pelo Kamailio). A faixa RTP vem do env.
EXPOSE 22222/udp
ENTRYPOINT ["/entrypoint.sh"]
