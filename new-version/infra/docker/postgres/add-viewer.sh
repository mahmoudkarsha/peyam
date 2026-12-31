#!/bin/sh
# add-viewer: the login of the database viewer (DEP-VIEW-05), with the password in DB_VIEWER_PASSWORD:
#
#   shop_viewer   reads the tables of every backend, and writes nothing. Its queries stop after 30 seconds
#
# It doesn't get pg_read_all_data: with that, it could also read the password hashes of all logins.
# Row-level security holds for it too: it may not pass by it, as shop_backup may (DEP-VIEW-06).
#
# init.sh runs it on the first start, when there is a password. For a database that already has data, add the
# password to the service, deploy, and run it by hand in the container. Running it again is safe: it sets the password
# again, and includes databases that are new.
set -eu
: "${POSTGRES_DB:?}" "${DB_VIEWER_PASSWORD:?}"

databases=$POSTGRES_DB owners=${POSTGRES_DB}_owner
for app in ${DB_EXTRA_APPS:-}; do
  name=${POSTGRES_DB}_$(printf '%s' "$app" | tr '-' '_')
  owners="$owners ${name}_owner"
  [ "${DB_SHARING:-shared}" != database-per-app ] || databases="$databases $name"
done

run() { # run <database>: the SQL on stdin, all of it or nothing
  psql -v ON_ERROR_STOP=1 --quiet --tuples-only --single-transaction --username "${POSTGRES_USER:-postgres}" --dbname "$1" \
    -v db="$1" -v viewer="${POSTGRES_DB}_viewer" -v owners="$owners"
}

# \getenv keeps the password out of the process list and safe from quoting problems.
run postgres <<'SQL'
\getenv password DB_VIEWER_PASSWORD
SELECT NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'viewer') AS is_new \gset
\if :is_new
CREATE ROLE :"viewer" LOGIN CONNECTION LIMIT 10;
\endif
ALTER ROLE :"viewer" PASSWORD :'password';
-- What keeps it from writing is that it has no right to. This also stops it from trying.
ALTER ROLE :"viewer" SET default_transaction_read_only = on;
ALTER ROLE :"viewer" SET statement_timeout = '30s';
ALTER ROLE :"viewer" SET idle_in_transaction_session_timeout = '60s';
SQL
for db in $databases; do
  run "$db" <<'SQL'
GRANT CONNECT ON DATABASE :"db" TO :"viewer";
-- What the owners create later, also the schema of a new organization. \gexec runs each line that the query writes.
SELECT format('ALTER DEFAULT PRIVILEGES FOR ROLE %I GRANT USAGE ON SCHEMAS TO %I', rolname, :'viewer'),
       format('ALTER DEFAULT PRIVILEGES FOR ROLE %I GRANT SELECT ON TABLES TO %I', rolname, :'viewer')
FROM pg_roles WHERE rolname = ANY (string_to_array(:'owners', ' ')) \gexec
-- What is there already.
SELECT format('GRANT USAGE ON SCHEMA %I TO %I', nspname, :'viewer'),
       format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO %I', nspname, :'viewer')
FROM pg_namespace
WHERE nspname = 'public' OR pg_get_userbyid(nspowner) = ANY (string_to_array(:'owners', ' ')) \gexec
SQL
done
echo "add-viewer: ${POSTGRES_DB}_viewer can read $databases"
