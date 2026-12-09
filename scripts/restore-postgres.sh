#!/usr/bin/env bash
set -euo pipefail
: "${RESTORE_DATABASE_URL:?Set a separate, empty recovery database URL}"
: "${1:?Provide the backup archive path}"
[ "${RESTORE_DATABASE_URL}" != "${DATABASE_URL:-}" ] || { echo "Refusing to restore over the source database" >&2; exit 1; }
pg_restore --list "$1" >/dev/null
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" "$1"
echo "Recovery restored. Verify data and application health before switching production."
