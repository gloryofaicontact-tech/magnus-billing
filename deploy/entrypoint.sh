#!/bin/sh
set -eu

if [ "${1:-}" = apache2-foreground ]; then
    : "${VOXINNOVA_DB_PASSWORD:?VOXINNOVA_DB_PASSWORD is required}"
    case "$VOXINNOVA_DB_PASSWORD" in
        *[!0-9a-fA-F]*) echo "Generate the database password with openssl rand -hex 32." >&2; exit 1 ;;
    esac
    config=/etc/asterisk/res_config_mysql.conf
    umask 027
    printf '[general]\ndbhost = db\ndbname = mbilling\ndbuser = mbilling\ndbpass = "%s"\n' \
        "$VOXINNOVA_DB_PASSWORD" > "$config"
    chgrp www-data "$config"
    chmod 640 "$config"
    umask 022
    unset VOXINNOVA_DB_PASSWORD
fi

exec docker-php-entrypoint "$@"
