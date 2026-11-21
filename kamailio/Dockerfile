# Kamailio oficial (6.0, Debian bookworm) já traz db_postgres, drouting, dialplan, htable, uac, sqlops e rtpengine.
FROM ghcr.io/kamailio/kamailio:6.0.4-bookworm

COPY kamailio.cfg /etc/kamailio/kamailio.cfg
COPY entrypoint.sh /entrypoint.sh
RUN mkdir -p /run/kamailio && chmod +x /entrypoint.sh

EXPOSE 5060/udp 5060/tcp
ENTRYPOINT ["/entrypoint.sh"]
