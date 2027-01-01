#!/usr/bin/env bash
# Stops what start.sh started. The containers and their volumes stay. With --remove they go too, and the settings with
# their passwords.
set -u
export MSYS_NO_PATHCONV=1
here="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
tests="$(dirname "$here")"
root="$(cd "$here/../../.." && (pwd -W 2>/dev/null || pwd))"
for file in "$tests"/.run/new-*.pid; do
  [ -f "$file" ] || continue
  kill "$(cat "$file")" 2>/dev/null
  rm -f "$file"
done
docker stop peyam-new-livekit peyam-new-mailpit peyam-new-s3 peyam-new-redis peyam-new-postgres >/dev/null
if [ "${1:-}" = --remove ]; then
  docker compose -p peyam-new --env-file "$here/.env" -f "$root/infra/docker/compose.same-new.yml" down --volumes
  rm -f "$here/.env"
fi
