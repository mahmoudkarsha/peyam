#!/usr/bin/env bash
# Runs a command for one backend outside Docker, with its settings from .env (DEP-LOCAL-06).
#
#   scripts/with-env.sh api pnpm --dir apps/api dev
#   scripts/with-env.sh billing apps/billing/gradlew --project-dir apps/billing bootRun
#   scripts/with-env.sh --owner api pnpm --dir apps/api migrate
#
#   --owner    connect to the database as its owner, who may change tables. Only for migrations (DEP-MIG-02)
#
# All backends share one .env. When two of them need another value for the same setting, the second one's has its name in
# front: BILLING_DATABASE_URL. Here, billing gets that value as DATABASE_URL, the name that its code knows.

set -euo pipefail
. scripts/lib/common.sh

as_owner=no
if [ "${1:-}" = --owner ]; then as_owner=yes; shift; fi
case "${1:-}" in "" | -*) manual; exit 1 ;; esac
[ $# -gt 1 ] || fail "Which command? For example: scripts/with-env.sh $1 pnpm --dir apps/$1 dev"
app=$1
shift

[ -f .env ] || fail "There is no .env. Run scripts/dev-up.sh first, or copy .env.example."
set -a
load_settings .env
prefix=$(printf '%s_' "$app" | tr 'a-z-' 'A-Z_')
for own in $(compgen -v "$prefix" || true); do
  name=${own#"$prefix"}
  # Only a setting that another backend has too. BILLING_URL, for example, is where the others find billing.
  ! grep -q "^$name=" .env || printf -v "$name" '%s' "${!own}"
done
# MIGRATE_DATABASE_URL has the owner's login. The code of the migrations reads DATABASE_URL, as on a server.
if [ "$as_owner" = yes ]; then
  owner=$(compgen -v MIGRATE_ || true)
  [ -n "$owner" ] || fail "Nothing in .env starts with MIGRATE_. .env.example has the lines."
  for own in $owner; do printf -v "${own#MIGRATE_}" '%s' "${!own}"; done
fi
set +a

exec "$@"
