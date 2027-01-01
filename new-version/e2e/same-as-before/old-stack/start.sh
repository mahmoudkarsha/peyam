#!/usr/bin/env bash
# Starts the old version for the tests: its services in Docker (project peyam-old), two copies of the API and one
# worker on this computer. Safe to run again. Stop with stop.sh.
set -euo pipefail
export MSYS_NO_PATHCONV=1

here="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
tests="$(dirname "$here")"
root="$(cd "$here/../../../.." && (pwd -W 2>/dev/null || pwd))"
services="mongo redis s3 mailpit livekit"

[ -d "$root/node_modules" ] || (cd "$root" && npm ci --ignore-scripts --no-audit --no-fund)
[ -f "$root/packages/shared/dist/index.js" ] || (cd "$root" && npm run build:shared)
(cd "$root" && npm run build -w @peyam/server)

# A .env made from .env.example: only localhost, random secrets of its own. An existing one is kept.
if [ ! -f "$root/.env" ]; then
  secret() { openssl rand -hex 32; }
  vapid="$(cd "$root" && node -e "const k=require('web-push').generateVAPIDKeys();console.log(k.publicKey+' '+k.privateKey)")"
  sed -e "s|^PORT=.*|PORT=3310|" \
    -e "s|^APP_URL=.*|APP_URL=http://localhost:5310|" \
    -e "s|^BETTER_AUTH_URL=.*|BETTER_AUTH_URL=http://localhost:5310|" \
    -e "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$(secret)|" \
    -e "s|^MONGO_URI=.*|MONGO_URI=mongodb://localhost:27317/peyam?directConnection=true|" \
    -e "s|^REDIS_URL=.*|REDIS_URL=redis://localhost:6479|" \
    -e "s|^S3_ENDPOINT=.*|S3_ENDPOINT=http://localhost:8433|" \
    -e "s|^S3_SECRET_KEY=.*|S3_SECRET_KEY=$(secret)|" \
    -e "s|^SMTP_PORT=.*|SMTP_PORT=1325|" \
    -e "s|^TURN_SECRET=.*|TURN_SECRET=$(secret)|" \
    -e "s|^LIVEKIT_URL=.*|LIVEKIT_URL=http://localhost:7980|" \
    -e "s|^LIVEKIT_PUBLIC_URL=.*|LIVEKIT_PUBLIC_URL=ws://localhost:7980|" \
    -e "s|^LIVEKIT_API_KEY=.*|LIVEKIT_API_KEY=peyamoldkey|" \
    -e "s|^LIVEKIT_API_SECRET=.*|LIVEKIT_API_SECRET=$(secret)|" \
    -e "s|^EGRESS_ENABLED=.*|EGRESS_ENABLED=true|" \
    -e "s|^VAPID_PUBLIC_KEY=.*|VAPID_PUBLIC_KEY=${vapid% *}|" \
    -e "s|^VAPID_PRIVATE_KEY=.*|VAPID_PRIVATE_KEY=${vapid#* }|" \
    -e "s|^AUTH_SIGNIN_LIMIT_PER_MIN=.*|AUTH_SIGNIN_LIMIT_PER_MIN=5000|" \
    "$root/.env.example" >"$root/.env"
  printf '\n# Not read by the old version: the tests sign in as its platform admin with it.\nE2E_OLD_OPERATOR_PASSWORD=%s\n' \
    "$(secret)" >>"$root/.env"
fi

# The certificate of the tests' push service. The worker is told to trust it.
if [ ! -f "$tests/.certs/cert.pem" ]; then
  mkdir -p "$tests/.certs"
  openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=localhost" \
    -addext "subjectAltName=IP:127.0.0.1,DNS:localhost" \
    -keyout "$tests/.certs/key.pem" -out "$tests/.certs/cert.pem" 2>/dev/null
fi

# `docker compose up` can hang at "Starting" on this computer: create, then start one by one.
docker compose -p peyam-old --env-file "$root/.env" -f "$root/new-version/infra/docker/compose.same-old.yml" create
for name in $services; do docker start "peyam-old-$name" >/dev/null; done
docker exec peyam-old-mongo sh -c 'for i in $(seq 60); do
  mongosh --quiet --eval "try { rs.status().ok } catch (e) { rs.initiate({_id:\"rs0\",members:[{_id:0,host:\"localhost:27017\"}]}).ok }" >/dev/null 2>&1 &&
  mongosh --quiet --eval "db.hello().isWritablePrimary" 2>/dev/null | grep -q true && exit 0; sleep 1; done; exit 1'

password="$(sed -n 's/^E2E_OLD_OPERATOR_PASSWORD=//p' "$root/.env")"
(cd "$root/apps/server" && node dist/scripts/bootstrap-admin.js --password "$password")

mkdir -p "$tests/.run"
run() { # name, script, extra environment
  if [ -f "$tests/.run/$1.pid" ] && kill -0 "$(cat "$tests/.run/$1.pid")" 2>/dev/null; then return; fi
  (cd "$root/apps/server" &&
    exec env NODE_EXTRA_CA_CERTS="$tests/.certs/cert.pem" "${@:3}" node "$2" >"$tests/.run/$1.log" 2>&1) &
  echo $! >"$tests/.run/$1.pid"
}
run api-1 dist/main.js PORT=3310
run api-2 dist/main.js PORT=3311
run worker dist/worker.js PORT=3312

for port in 3310 3311; do
  for _ in $(seq 60); do curl -sf "http://localhost:$port/api/health/ready" >/dev/null && break || sleep 1; done
  curl -sf "http://localhost:$port/api/health/ready" >/dev/null || { echo "the API on $port isn't ready"; exit 1; }
done
echo "the old version runs: http://localhost:3310 and :3311"
