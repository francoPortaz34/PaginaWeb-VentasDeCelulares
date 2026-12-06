#!/usr/bin/env bash
# Backup diario de la base: pg_dump → gzip → cifrado con age → Google Drive.
#
# Lo corre gestion-backup.timer todas las noches. La configuración está en
# /etc/gestion/backup.env (ver README.md). El servidor solo tiene la clave
# pública de age: puede cifrar los backups pero no leerlos.
#
# Avisa a Healthchecks.io al empezar, al terminar bien y si falla. Si un día no
# llega el aviso (el servidor se cayó, el timer no corrió), Healthchecks manda
# un mail.
set -euo pipefail

: "${BACKUP_DATABASE_URL:?falta BACKUP_DATABASE_URL}"
: "${AGE_RECIPIENT:?falta AGE_RECIPIENT}"
: "${RCLONE_REMOTE:?falta RCLONE_REMOTE}"
: "${HEALTHCHECK_URL:?falta HEALTHCHECK_URL}"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/gestion}"
PG_DUMP="${PG_DUMP:-/usr/lib/postgresql/17/bin/pg_dump}"
KEEP_DAILY=14
KEEP_WEEKLY=8

notify() {
    curl -fsS -m 10 --retry 3 --data-raw "${2:-}" "$HEALTHCHECK_URL$1" >/dev/null || true
}

partial=""
trap 'rm -f -- "$partial"; notify /fail "falló en la línea $LINENO"' ERR
notify /start

today="$(TZ=America/Argentina/Buenos_Aires date +%F)"
# El domingo la copia es semanal y se guarda más tiempo.
if [ "$(TZ=America/Argentina/Buenos_Aires date +%u)" = 7 ]; then kind=semanal; else kind=diario; fi

mkdir -p "$BACKUP_DIR/diario" "$BACKUP_DIR/semanal"
file="$BACKUP_DIR/$kind/gestion-$today.sql.gz.age"
partial="$file.partial"

# --enable-row-security: el rol de backup no saltea RLS, lee con su política
# backup_read (migración 0013). Sin dueños ni permisos: se restauran a mano.
# --clean: al restaurar reemplaza el esquema public de la base de destino.
"$PG_DUMP" --dbname="$BACKUP_DATABASE_URL" --schema=public --enable-row-security \
    --no-owner --no-privileges --clean --if-exists \
    | gzip -9 \
    | age --encrypt --recipient "$AGE_RECIPIENT" >"$partial"
mv "$partial" "$file"

# Retención local: las últimas 14 diarias y 8 semanales.
prune() {
    find "$BACKUP_DIR/$1" -maxdepth 1 -name 'gestion-*.sql.gz.age' -printf '%f\n' \
        | sort -r | tail -n +"$(($2 + 1))" \
        | while read -r old; do rm -f -- "$BACKUP_DIR/$1/$old"; done
}
prune diario "$KEEP_DAILY"
prune semanal "$KEEP_WEEKLY"

# Copia fuera del servidor. "copy" nunca borra en Drive lo que falta acá; las
# copias viejas se borran por antigüedad (van a la papelera de Drive).
rclone copy "$BACKUP_DIR" "$RCLONE_REMOTE" --include 'gestion-*.sql.gz.age'
# Las dos carpetas tienen que existir en Drive aunque todavía no haya copias de un tipo.
rclone mkdir "$RCLONE_REMOTE/diario"
rclone mkdir "$RCLONE_REMOTE/semanal"
rclone delete "$RCLONE_REMOTE/diario" --min-age "$((KEEP_DAILY + 1))d"
rclone delete "$RCLONE_REMOTE/semanal" --min-age "$((KEEP_WEEKLY * 7 + 1))d"

notify "" "$kind: $(basename "$file") ($(du -h "$file" | cut -f1))"
