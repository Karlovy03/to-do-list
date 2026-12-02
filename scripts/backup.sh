#!/usr/bin/env sh
# Daily backup (cron from server-setup.sh) — made by the app itself, the same way as «Зробити копію зараз» in the admin console (ADR-0028):
# pg_dump → backups/kontrol-<date>_<time>-daily.sql.gz, signed, plus new files of «Шаблони» → backups/files/.
# Copies older than BACKUP_KEEP_DAYS (14) are removed by the app; the newest one always stays.
# If BACKUP_BUCKET is set in .env (e.g. gs://my-bucket/kontrol), both are also copied off the VM —
# a backup on the same disk does not survive the loss of that disk.
set -eu
cd "$(dirname "$0")/.."
BUCKET="$(grep -E '^BACKUP_BUCKET=' .env 2>/dev/null | cut -d= -f2- || true)"
name="$(docker compose exec -T app node dist/modules/backups/cli.js create daily | tail -n 1)"
echo "copy made: backups/$name"

if [ -n "$BUCKET" ]; then
  gsutil -q cp "backups/$name" "$BUCKET/"
  gsutil -q -m rsync -r backups/files "$BUCKET/files"
fi

# only now — the copy (and its off-site copy, if any) fully succeeded — «Моніторинг → Сервер» may say so (ADR-0024)
docker compose exec -T app node dist/modules/backups/cli.js mark-ok || echo "warning: could not record the backup time"
echo "backup ok: backups/$name"
