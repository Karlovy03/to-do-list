#!/usr/bin/env sh
# Emergency restore from the server's shell, for when the app itself does not start.
# Normally restore from «Адміністрування → Резервні копії» (ADR-0028): it makes a safety copy first.
# Restores the database (in one transaction: on error nothing changes), then the files of «Шаблони» from backups/files/.
# The app is stopped while the database is replaced. Unlike the admin console, any file is accepted here — whoever has this shell owns the server anyway.
# Usage: ./scripts/restore.sh backups/kontrol-2026-11-26_0317.sql.gz
set -eu
cd "$(dirname "$0")/.."
file="${1:?usage: ./scripts/restore.sh <backup.sql.gz>}"
gzip -t "$file"
printf 'All current data will be replaced by %s. Type YES to continue: ' "$file"
read -r answer
[ "$answer" = "YES" ] || { echo "cancelled"; exit 1; }
docker compose stop app
# before the dump: the action journal is set aside (it outlives a restore, ADR-0030) and the schema is dropped —
# --clean in the dump removes only the objects the copy itself has, so tables of newer migrations would survive
prelude="$(docker compose run --rm -T app node dist/modules/backups/cli.js restore-prelude)"
{ printf '%s\n' "$prelude"; gzip -dc "$file"; } | docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 --single-transaction -U kontrol kontrol
# the copy may be older than the code: catch the schema up, exactly as a deploy does
docker compose run --rm app npx prisma migrate deploy
docker compose run --rm app node dist/modules/backups/cli.js merge-journal
docker compose start app
# files go in through the app container, so they belong to its user (node), as uploads do
if [ -d backups/files ] && [ -n "$(ls -A backups/files)" ]; then
  tar -C backups/files -cf - . | docker compose exec -T app tar -C /app/files -xf -
  echo "template files restored: $(ls -1 backups/files | wc -l)"
fi
echo "restored from $file"
