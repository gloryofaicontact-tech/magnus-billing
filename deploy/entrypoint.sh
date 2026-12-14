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

    if [ -n "${VOXINNOVA_AMI_HOST:-}${VOXINNOVA_AMI_USERNAME:-}${VOXINNOVA_AMI_SECRET:-}" ]; then
        case "${VOXINNOVA_AMI_HOST:-}" in
            ''|*[!a-zA-Z0-9.-]*) echo "Set VOXINNOVA_AMI_HOST to the Asterisk host name or IPv4 address." >&2; exit 1 ;;
        esac
        case "${VOXINNOVA_AMI_USERNAME:-}" in
            ''|*[!a-zA-Z0-9_.-]*) echo "Set VOXINNOVA_AMI_USERNAME to the Asterisk Manager username." >&2; exit 1 ;;
        esac
        case "${VOXINNOVA_AMI_SECRET:-}" in
            ''|*[!0-9a-fA-F]*) echo "Set VOXINNOVA_AMI_SECRET to the hexadecimal Asterisk Manager password." >&2; exit 1 ;;
        esac

        config=/etc/asterisk/asterisk2.conf
        printf 'host = "%s"\nusername = "%s"\nsecret = "%s"\n' \
            "$VOXINNOVA_AMI_HOST" "$VOXINNOVA_AMI_USERNAME" "$VOXINNOVA_AMI_SECRET" > "$config"
        chgrp www-data "$config"
        chmod 640 "$config"
    fi

    umask 022

    if [ -n "${VOXINNOVA_TRUSTED_WEB_PROXY:-}" ]; then
        if ! php -r 'exit(filter_var($argv[1], FILTER_VALIDATE_IP) === false ? 1 : 0);' \
            "$VOXINNOVA_TRUSTED_WEB_PROXY"; then
            echo "Set VOXINNOVA_TRUSTED_WEB_PROXY to the host proxy's IP address." >&2
            exit 1
        fi

        cat > /etc/apache2/conf-enabled/voxinnova-web-proxy.conf <<EOF
RemoteIPHeader X-Voxinnova-Client-IP
RemoteIPInternalProxy $VOXINNOVA_TRUSTED_WEB_PROXY
SetEnvIfExpr "%{CONN_REMOTE_ADDR} == '$VOXINNOVA_TRUSTED_WEB_PROXY' && req('X-Voxinnova-HTTPS') == 'on'" HTTPS=on
EOF
    fi
    unset VOXINNOVA_TRUSTED_WEB_PROXY
    unset VOXINNOVA_DB_PASSWORD VOXINNOVA_AMI_HOST VOXINNOVA_AMI_USERNAME VOXINNOVA_AMI_SECRET
fi

exec docker-php-entrypoint "$@"
