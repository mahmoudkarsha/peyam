#!/usr/bin/env bash
# Starts the new version for the tests: its services in Docker (project peyam-new), and on this computer two copies of
# the API, one worker and a stand-in for the recorder. Safe to run again. Stop with stop.sh.
#
# Build it first: bash scripts/generate.sh && pnpm exec turbo run build --filter=api
set -euo pipefail
export MSYS_NO_PATHCONV=1

here="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
tests="$(dirname "$here")"
root="$(cd "$here/../../.." && (pwd -W 2>/dev/null || pwd))"
api="$root/apps/api"
settings="$here/.env"
services="postgres redis s3 mailpit livekit"

[ -f "$api/dist/main.js" ] || { echo "apps/api isn't built: pnpm exec turbo run build --filter=api" >&2; exit 1; }

# A .env of this stack only, made from .env.example: addresses of this computer, and random secrets in the place of the
# published ones. An existing one is kept, because the volumes know its passwords.
if [ ! -f "$settings" ]; then
  secret() { openssl rand -hex 32; }
  text="$(cat "$root/.env.example")"
  for published in $(printf '%s' "$text" | grep -oE 'local-only-[a-z0-9-]+' | sort -ru); do
    text="${text//"$published"/$(secret)}"
  done
  of() { printf '%s\n' "$text" | sed -n "s/^$1=//p"; }
  vapid="$(node -e 'const k=require("node:crypto").createECDH("prime256v1");k.generateKeys();
    console.log(k.getPublicKey("base64url")+" "+k.getPrivateKey().toString("base64url"))')"
  {
    printf '%s\n' "$text"
    cat <<SETTINGS

# Written by e2e/same-as-before/new-stack/start.sh. A later line wins.
PII_KEYS=1:$(openssl rand -base64 32)
DATABASE_URL=postgresql://$(of DB_NAME)_app:$(of DB_APP_PASSWORD)@localhost:5532/$(of DB_NAME)
MIGRATE_DATABASE_URL=postgresql://$(of DB_NAME)_owner:$(of DB_OWNER_PASSWORD)@localhost:5532/$(of DB_NAME)
MEMORY_CACHE_URL=redis://api:$(of MEMORY_API_PASSWORD)@localhost:6579
MEMORY_STORE_URL=redis://api:$(of MEMORY_API_PASSWORD)@localhost:6579
S3_ENDPOINT=http://localhost:8533
S3_PUBLIC_ENDPOINT=http://localhost:8533
MAIL_CATCHER=localhost:1425
WEB_ORIGIN=http://localhost:5410
OPERATIONS_CONSOLE_ORIGIN=http://localhost:5411
CORS_ORIGINS=http://localhost:5410,http://localhost:5411
FILE_SCAN=test
ALLOW_PRIVATE_NETWORK=true
OTEL_SDK_DISABLED=true
LIVEKIT_URL=http://localhost:3413
LIVEKIT_PUBLIC_URL=http://localhost:7980
RECORDING_ENABLED=true
TURN_URLS=turn:localhost:3478?transport=udp,turn:localhost:3478?transport=tcp
VAPID_PUBLIC_KEY=${vapid% *}
VAPID_PRIVATE_KEY=${vapid#* }
VAPID_SUBJECT=mailto:tests@example.test
SETTINGS
  } >"$settings"
fi
value() { sed -n "s/^$1=//p" "$settings" | tail -n 1; }

# The certificate of the tests' push service, the same as for the old version. The API and the worker trust it.
if [ ! -f "$tests/.certs/cert.pem" ]; then
  mkdir -p "$tests/.certs"
  openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=localhost" \
    -addext "subjectAltName=IP:127.0.0.1,DNS:localhost" \
    -keyout "$tests/.certs/key.pem" -out "$tests/.certs/cert.pem" 2>/dev/null
fi

# `docker compose up` can hang at "Starting" on this computer: create, then start one by one.
docker compose -p peyam-new --env-file "$settings" -f "$root/infra/docker/compose.same-new.yml" create
for name in $services; do docker start "peyam-new-$name" >/dev/null; done

ready() { # what, seconds, command: asks again until it works
  for _ in $(seq "$2"); do "${@:3}" >/dev/null 2>&1 && return; sleep 1; done
  echo "$1 isn't ready" >&2; exit 1
}
# Over TCP: during the first start, Postgres runs init.sh while it listens on its socket only.
ready "Postgres" 90 docker exec peyam-new-postgres pg_isready -h 127.0.0.1 -U postgres -d "$(value DB_NAME)"
ready "the storage" 90 curl -sf http://localhost:8533/healthz
docker exec -e "S3_BUCKET=$(value S3_BUCKET)" -e "S3_PUBLIC_BUCKET=$(value S3_BUCKET)-public" \
  peyam-new-s3 sh /project/create-bucket.sh

(cd "$api" && DATABASE_URL="$(value MIGRATE_DATABASE_URL)" node --env-file="$settings" dist/db/migrate.js)

mkdir -p "$tests/.run"
run() { # name, folder, script with its arguments, extra environment
  if [ -f "$tests/.run/$1.pid" ] && kill -0 "$(cat "$tests/.run/$1.pid")" 2>/dev/null; then return; fi
  (cd "$2" &&
    exec env NODE_EXTRA_CA_CERTS="$tests/.certs/cert.pem" "${@:4}" \
      node --env-file="$settings" $3 >"$tests/.run/$1.log" 2>&1) &
  echo $! >"$tests/.run/$1.pid"
}
run new-recorder "$here" "recorder.ts 3413 http://localhost:6780"
# The two roles of infra/docker/compose.yml. Each names the other one as its public address, so that the live connection
# of everybody is at another copy than their requests, as behind the gateway.
run new-api "$api" dist/main.js PORT=3410 PUBLIC_URL=http://localhost:3411 OTEL_SERVICE_NAME=api RUNS_RECEIVERS=false
run new-api-realtime "$api" dist/main.js PORT=3411 PUBLIC_URL=http://localhost:3410 \
  OTEL_SERVICE_NAME=api-realtime RUNS_RECEIVERS=false
run new-api-worker "$api" dist/main.js PORT=3412 PUBLIC_URL=http://localhost:3410 \
  OTEL_SERVICE_NAME=api-worker RUNS_RECEIVERS=true
for port in 3410 3411 3412; do ready "the API on $port" 90 curl -sf "http://localhost:$port/health/ready"; done

# The operator: made by the API's own command, and then as a person does it, with a password and a second step.
if ! grep -q '^E2E_NEW_OPERATOR_SECRET=' "$settings"; then
  email="operator-$(openssl rand -hex 4)@example.test"
  link="$(cd "$api" && node --env-file="$settings" dist/scripts/create-super-admin.js --additional \
    --email "$email" | grep -oE 'https?://[^ ]+')"
  (cd "$here" && node --env-file="$settings" operator.ts "$email" "$link") >>"$settings"
fi
echo "the new version runs: http://localhost:3410 and :3411"
