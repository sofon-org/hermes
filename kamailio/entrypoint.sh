#!/bin/sh
# Monta a conexão do sqlops (CDR) a partir da mesma URL do banco: o kamailio.cfg não concatena texto em modparam.
set -eu
export KAMAILIO_CDR_SQLCON="cdr=>${KAMAILIO_DB_URL}"
# memória compartilhada e por processo (MB): o padrão de 64 MB não segura 1000 canais com htable e dialog
exec kamailio -DD -E -m "${KAMAILIO_SHM_MB:-256}" -M "${KAMAILIO_PKG_MB:-16}" -f /etc/kamailio/kamailio.cfg
