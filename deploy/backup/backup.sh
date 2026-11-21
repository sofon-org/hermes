#!/bin/sh
# Backup do Postgres do Hermes: pg_dump em formato custom (comprimido, restaura tabela a tabela) uma vez por dia,
# guardando BACKUP_KEEP_DAYS dias. Roda no container postgres:18-alpine do compose de produção.
#   Restaurar: pg_restore --clean --if-exists -d "$DATABASE_URL" /backups/hermes-AAAAMMDD-HHMM.dump
# Copie /backups para fora do servidor (volume do Dokploy para S3, rsync): backup no mesmo disco não é backup.
set -eu

: "${DATABASE_URL:?defina DATABASE_URL}"
KEEP_DAYS=${BACKUP_KEEP_DAYS:-14}
DIR=${BACKUP_DIR:-/backups}
mkdir -p "$DIR"

run_backup() {
    file="$DIR/hermes-$(date -u +%Y%m%d-%H%M).dump"
    # grava num .tmp e só renomeia no fim: backup interrompido nunca parece completo
    pg_dump --format=custom --compress=6 --file="$file.tmp" "$DATABASE_URL"
    mv "$file.tmp" "$file"
    find "$DIR" -name 'hermes-*.dump' -mtime +"$KEEP_DAYS" -delete
    echo "backup ok: $file ($(du -h "$file" | cut -f1))"
}

if [ "${RUN_ONCE:-0}" = "1" ]; then
    run_backup
    exit 0
fi
while true; do
    run_backup || echo "backup falhou" >&2
    sleep 86400
done
