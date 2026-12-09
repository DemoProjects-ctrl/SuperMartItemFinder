#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${DATABASE_URL:?Set DATABASE_URL to the database to back up}"
target="${1:-martitemfinder-$(date -u +%Y%m%dT%H%M%SZ).dump}"
test ! -e "$target" || { echo "Refusing to overwrite existing backup" >&2; exit 1; }
pg_dump --format=custom --no-owner --no-privileges --file="$target.tmp" "$DATABASE_URL"
pg_restore --list "$target.tmp" >/dev/null
mv "$target.tmp" "$target"
echo "Verified archive created: $target"
