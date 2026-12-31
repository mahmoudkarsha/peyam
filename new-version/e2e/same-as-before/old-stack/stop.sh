#!/usr/bin/env bash
# Stops what start.sh started. The containers and their volumes stay.
set -u
tests="$(cd "$(dirname "$0")/.." && (pwd -W 2>/dev/null || pwd))"
for file in "$tests"/.run/*.pid; do
  [ -f "$file" ] || continue
  kill "$(cat "$file")" 2>/dev/null
  rm -f "$file"
done
docker stop peyam-old-livekit peyam-old-mailpit peyam-old-s3 peyam-old-redis peyam-old-mongo >/dev/null
