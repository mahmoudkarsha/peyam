#!/bin/sh
# First start only (DEP-DB-03): runs when the data volume is empty, never again.
# Later changes are migrations (DEP-MIG).
#
# Creates the login of the backups, then what each backend needs (add-app.sh), and with
# DB_VIEWER_PASSWORD the login of the database viewer (add-viewer.sh):
#   shop_backup   the backup container connects as it: reads everything, writes nothing
#
# DB_EXTRA_APPS lists the backends after the first one, such as "billing reports" (DEP-DB-08).
set -eu
: "${POSTGRES_DB:?}" "${DB_BACKUP_PASSWORD:?}"

# \getenv keeps the passwords out of the process list and safe from quoting problems.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv db POSTGRES_DB
\getenv backup_password DB_BACKUP_PASSWORD
\set backup :db _backup
-- BYPASSRLS: pg_dump stops with an error on tables with row-level security it can't fully read.
CREATE ROLE :"backup" LOGIN BYPASSRLS PASSWORD :'backup_password';
GRANT pg_read_all_data TO :"backup";
SQL

# Which queries take the most time, without their values (PROD-HEAVY-03). It counts for all databases of the server.
echo 'CREATE EXTENSION pg_stat_statements;' | psql -v ON_ERROR_STOP=1 --quiet --username "$POSTGRES_USER" --dbname postgres

add-app
for app in ${DB_EXTRA_APPS:-}; do add-app "$app"; done
[ -z "${DB_VIEWER_PASSWORD:-}" ] || add-viewer
