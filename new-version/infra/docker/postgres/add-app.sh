#!/bin/sh
# Gives a backend its logins and its place in this Postgres (DEP-DB-03, DEP-DB-08).
#
#   add-app            the first backend: the database shop, with shop_owner and shop_app
#   add-app billing    a further one, with shop_billing_owner and shop_billing_app. DB_SHARING says where:
#                        shared             the schema billing in the database shop
#                        database-per-app   the database shop_billing
#
# <name>_owner owns the tables, and the migrate service connects as it. <name>_app reads and writes rows and
# can't change the tables. The passwords are DB_OWNER_PASSWORD and DB_APP_PASSWORD for the first backend, and
# DB_BILLING_OWNER_PASSWORD and DB_BILLING_APP_PASSWORD for billing.
#
# DB_ORGANIZATIONS, with multitenancy, lets the owner make a place for each new organization (TENANT-PLACE-02):
#   schema     schemas, each with a role
#   database   databases
#
# init.sh runs it on the first start. For a backend that comes later, add its passwords to the service, deploy,
# and run it by hand in the container. Nothing is created twice: an existing login stops it.
set -eu
app=$(printf '%s' "${1:-}" | tr '-' '_')
case "$app" in *[!a-z0-9_]*) echo "add-app: '$1' is not a name (a-z, 0-9, -)" >&2; exit 2 ;; esac

main=${POSTGRES_DB:?}
prefix=DB_${app:+$(printf '%s' "$app" | tr 'a-z' 'A-Z')_}
eval "OWNER_PASSWORD=\${${prefix}OWNER_PASSWORD:-} APP_PASSWORD=\${${prefix}APP_PASSWORD:-}"
[ -n "$OWNER_PASSWORD" ] && [ -n "$APP_PASSWORD" ] ||
  { echo "add-app: ${prefix}OWNER_PASSWORD and ${prefix}APP_PASSWORD are required" >&2; exit 1; }
export OWNER_PASSWORD APP_PASSWORD

name=$main${app:+_$app}
db=$name schema=public
if [ -n "$app" ]; then
  case "${DB_SHARING:-shared}" in
    shared) db=$main schema=$app ;;
    database-per-app) ;;
    *) echo "add-app: DB_SHARING is shared or database-per-app" >&2; exit 2 ;;
  esac
fi

case "${DB_ORGANIZATIONS:-}" in
  "") owner_right=NOCREATEDB ;;
  schema) owner_right=CREATEROLE ;;
  database) owner_right=CREATEDB ;;
  *) echo "add-app: DB_ORGANIZATIONS is schema or database" >&2; exit 2 ;;
esac

run() { # run <database> [psql options]: the SQL on stdin, all of it or nothing
  in=$1; shift
  psql -v ON_ERROR_STOP=1 --quiet --username "${POSTGRES_USER:-postgres}" --dbname "$in" "$@" \
    -v db="$db" -v schema="$schema" -v owner="${name}_owner" -v app="${name}_app" -v backup="${main}_backup"
}

# \getenv keeps the passwords out of the process list and safe from quoting problems.
run postgres -v owner_right="$owner_right" <<'SQL'
\getenv owner_password OWNER_PASSWORD
\getenv app_password APP_PASSWORD
BEGIN;
CREATE ROLE :"owner" LOGIN :owner_right PASSWORD :'owner_password';
CREATE ROLE :"app" LOGIN PASSWORD :'app_password';
-- A mistake in a query can't keep the database busy for hours. Migrations and backups have no limit (PROD-HEAVY-03).
ALTER ROLE :"app" SET statement_timeout = '30s';
COMMIT;
SQL

if [ "$schema" = public ]; then
  # A database of its own. The first one was already created by the image.
  [ "$db" = "$main" ] || echo 'CREATE DATABASE :"db";' | run postgres
  run postgres <<'SQL'
ALTER DATABASE :"db" OWNER TO :"owner";
REVOKE CONNECT ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db" TO :"app", :"backup";
SQL
else
  # A schema in the first backend's database. Without a schema's name in a query, Postgres looks in it first.
  run "$db" <<'SQL'
GRANT CONNECT ON DATABASE :"db" TO :"owner", :"app";
-- Drizzle's migrator stops without this right, even when its schema exists. It opens nobody else's schema.
GRANT CREATE ON DATABASE :"db" TO :"owner";
CREATE SCHEMA :"schema" AUTHORIZATION :"owner";
GRANT USAGE ON SCHEMA :"schema" TO :"app";
ALTER ROLE :"owner" IN DATABASE :"db" SET search_path = :"schema", public;
ALTER ROLE :"app" IN DATABASE :"db" SET search_path = :"schema", public;
SQL
fi

# Every table and sequence the owner creates later is usable by the app.
run "$db" <<'SQL'
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA :"schema"
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA :"schema"
  GRANT USAGE, SELECT ON SEQUENCES TO :"app";
SQL

# Extensions need the administrator. The Dockerfile lists them.
# New databases are copies of template1, so an organization's database has them too.
[ "${DB_ORGANIZATIONS:-}" = database ] && template=template1 || template=
for extension in ${DB_EXTENSIONS:-}; do
  for in_db in $db $template; do echo "CREATE EXTENSION IF NOT EXISTS \"$extension\";" | run "$in_db"; done
done
echo "add-app: ${name}_owner and ${name}_app can use $db, schema $schema"
