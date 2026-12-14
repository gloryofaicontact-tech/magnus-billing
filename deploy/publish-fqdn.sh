#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ "$EUID" -ne 0 ]]; then
    echo "Run this on the VPS as root." >&2
    exit 1
fi

hostname=bp.voxinnova.com
site="$hostname.conf"
legacy=/etc/apache2/sites-available/000-default-le-ssl.conf
destination="/etc/apache2/sites-available/$site"
source="$(dirname -- "$0")/$site"
alias_pattern='^[[:space:]]*ServerAlias[[:space:]]+bp\.voxinnova\.com[[:space:]]*$'

test -s "$source"
test ! -e "$destination"
grep -Eq "$alias_pattern" "$legacy"
docker exec voxinnova-preview-web-1 test -s /etc/apache2/conf-enabled/voxinnova-web-proxy.conf

backup=$(mktemp -d /root/voxinnova-fqdn.XXXXXX)
cp -p -- "$legacy" "$backup/"

restore() {
    status=$?
    trap - EXIT
    if (( status != 0 )); then
        set +e
        echo "Public dashboard check failed. Restoring the previous site." >&2
        a2dissite "$site"
        cp -p -- "$backup/$(basename -- "$legacy")" "$legacy"
        rm -f -- "$destination"
        apache2ctl configtest && systemctl reload apache2
    fi
    exit "$status"
}
trap restore EXIT

a2enmod proxy_http headers
install -m 0644 -- "$source" "$destination"
sed -Ei "/$alias_pattern/d" "$legacy"
a2ensite "$site"
apache2ctl configtest
systemctl reload apache2

check() {
    local response
    response=$(curl -fsS --max-time 5 --noproxy "$hostname" \
        --resolve "$hostname:443:127.0.0.1" "https://$hostname/$1") || return
    grep -Fq -- "$2" <<< "$response"
}

healthy=0
for attempt in {1..5}; do
    if check "" voxinnova-favicon.png && check mbilling/index.php 'window.logged = '; then
        healthy=1
        break
    fi
    sleep 1
done
test "$healthy" -eq 1
trap - EXIT
printf 'Public dashboard is ready at https://%s/\nApache backup: %s\n' "$hostname" "$backup"
