#!/usr/bin/env sh
# Deploy order from ADR-0009: get the new image → migrate on it while the old one still serves → swap.
# The image is built by CI and pulled from ghcr.io (ADR-0027): building on the 1 GB server took ~30 min.
# ./scripts/deploy.sh --build builds on the server instead (fallback when the registry is unreachable).
# Any failed step stops the script and leaves the running version untouched.
set -eu
cd "$(dirname "$0")/.."
REPO_IMAGE=ghcr.io/karlovy03/to-do-list
IMAGE=""

if [ "${1:-}" = "--build" ]; then
  docker compose build app
else
  IMAGE="$REPO_IMAGE:$(git rev-parse HEAD)"
  # CI publishes the image a few minutes after the push; wait for it instead of failing
  tries=0
  until docker pull "$IMAGE"; do
    tries=$((tries + 1))
    if [ "$tries" -ge 30 ]; then
      echo "No image $IMAGE after 15 min. Check CI (GitHub → Actions) or run: ./scripts/deploy.sh --build" >&2
      exit 1
    fi
    echo "Waiting for CI to publish the image ($tries/30)..."
    sleep 30
  done
  docker tag "$IMAGE" kontrol-app
fi

docker compose run --rm app npx prisma migrate deploy
docker compose up -d
docker compose ps
# old images pile up on the 30 GB disk otherwise
if [ -n "$IMAGE" ]; then
  docker images "$REPO_IMAGE" --format '{{.Repository}}:{{.Tag}}' | grep -vx "$IMAGE" | xargs -r docker rmi >/dev/null || true
fi
docker image prune -f >/dev/null
