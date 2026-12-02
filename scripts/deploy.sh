#!/usr/bin/env sh
# Deploy order from ADR-0009: build → backup → migrate on the new image while the old one still serves → swap.
# Any failed step stops the script and leaves the running version untouched: no copy, no migration (ADR-0028).
set -eu
cd "$(dirname "$0")/.."
docker compose build app
# backups/ is shared by the app (user node, uid 1000) and the server's shell user: owner node, group of the shell user, setgid
mkdir -p backups
docker compose run --rm --no-deps --user root app sh -c "chown -R node:$(id -g) /app/backups && chmod -R u+rwX,g+rwX,o-rwx /app/backups && find /app/backups -type d -exec chmod g+s {} +"
docker compose run --rm app node dist/modules/backups/cli.js create pre-deploy
docker compose run --rm app npx prisma migrate deploy
docker compose up -d
docker compose ps
