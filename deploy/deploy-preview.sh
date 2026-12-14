#!/usr/bin/env bash
set -euo pipefail
umask 077

release_id=${1:?Release identifier required}
image=${2:?Image digest required}
state="$HOME/.voxinnova-preview"
release="$state/releases/$release_id"

test -s "$state/.env"
test -s "$release/compose.yml"
test -s "$release/database.sql"
exec 9>"$state/deploy.lock"
flock 9

if [[ ! -s "$state/database.sql" ]]; then
    install -m 644 "$release/database.sql" "$state/database.sql"
fi
printf '%s\n' "$image" > "$release/image"

start_release() {
    local directory=$1
    VOXINNOVA_IMAGE=$(<"$directory/image") \
    VOXINNOVA_SCHEMA_FILE="$state/database.sql" \
        docker compose --env-file "$state/.env" -f "$directory/compose.yml" up -d --wait --wait-timeout 180
}

docker pull "$image"
if start_release "$release"; then
    printf '%s\n' "$release_id" > "$state/current.next"
    mv "$state/current.next" "$state/current"
else
    if [[ -s "$state/current" ]]; then
        previous=$(<"$state/current")
        if ! start_release "$state/releases/$previous"; then
            echo "Previous preview release also failed to start." >&2
        fi
    fi
    exit 1
fi
