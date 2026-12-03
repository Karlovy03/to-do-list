#!/usr/bin/env sh
# Deploy order from ADR-0009: build → backup → migrate on the new image while the old one still serves → swap.
# Any failed step stops the script and leaves the running version untouched: no copy, no migration (ADR-0028).
set -eu
cd "$(dirname "$0")/.."

# The build takes tens of minutes on the small VM, longer than a browser SSH session lives.
# So the deploy runs detached (nohup + setsid), writes everything to deploy.log, and this terminal only follows that log:
# a dropped connection stops the following, not the deploy. Reconnect and run: tail -f deploy.log
LOG=deploy.log
if [ -z "${DEPLOY_DETACHED:-}" ]; then
  if ! (exec 9>.deploy.lock; flock -n 9); then
    echo "DEPLOY FAILED: another deploy is still running (see $(pwd)/$LOG)" >&2
    exit 1
  fi
  : >"$LOG"
  DEPLOY_DETACHED=1 nohup setsid -w "$0" "$@" >"$LOG" 2>&1 </dev/null &
  pid=$!
  echo "Deploy started in the background; log: $(pwd)/$LOG"
  echo "Closing this terminal will not stop it. To follow it again: cd $(pwd) && tail -f $LOG"
  tail -n +1 -f --pid="$pid" "$LOG"
  wait "$pid"
  exit $?
fi

# one deploy at a time: the lock is held until this script ends
exec 9>.deploy.lock
flock -n 9 || { echo "DEPLOY FAILED: another deploy is still running" >&2; exit 1; }

step() { echo; echo "==> $(date +%H:%M:%S) $1"; }
fail() {
  echo >&2
  echo "DEPLOY FAILED: $1" >&2
  echo "The previous version is still running; nothing was switched. Fix the cause and run ./scripts/deploy.sh again." >&2
  exit 1
}

# A one-off container can start before its network sees db, even when db is healthy (Prisma P1001):
# wait for db, then retry a few times. migrate deploy is idempotent, so a retry never applies a migration twice.
ATTEMPTS=5
PAUSE=5
retry() {
  n=1
  while ! "$@"; do
    [ "$n" -ge "$ATTEMPTS" ] && return 1
    echo "attempt $n of $ATTEMPTS failed, retrying in ${PAUSE}s…"
    n=$((n + 1))
    sleep "$PAUSE"
  done
}

step "build the new image"
docker compose build app || fail "image build"

# backups/ is shared by the app (user node, uid 1000) and the server's shell user: owner node, group of the shell user, setgid
mkdir -p backups
docker compose run --rm --no-deps --user root app sh -c "chown -R node:$(id -g) /app/backups && chmod -R u+rwX,g+rwX,o-rwx /app/backups && find /app/backups -type d -exec chmod g+s {} +" \
  || fail "backups folder permissions"

step "wait for the database"
docker compose up -d db || fail "database start"
retry docker compose exec -T db pg_isready -U kontrol -d kontrol || fail "database is not ready"

step "back up the database"
retry docker compose run --rm app node dist/modules/backups/cli.js create pre-deploy || fail "pre-deploy backup (no migration was run)"

step "migrate the database"
retry docker compose run --rm app npx prisma migrate deploy || fail "database migration"

step "switch to the new version"
docker compose up -d || fail "starting the new version"
docker compose ps
echo
echo "DEPLOY OK"
