# How Postgres is backed up and restored.
# What each part means: the first lines of backup.sh and dumps.sh.

NEEDED="PGHOST PGUSER PGPASSWORD PGDATABASE"
TARGET=${PGDATABASE:-}
. "$LIB/dumps.sh"

dump() {
  pg_dump --format=custom --file="$1" && pg_restore --list "$1" > /dev/null
}

load() {
  # Drops and recreates the whole database, so nothing newer than the backup is left behind.
  PGUSER=${RESTORE_USER:-postgres} PGPASSWORD=$RESTORE_PASSWORD \
    pg_restore --dbname=postgres --clean --if-exists --create --exit-on-error "$1" ||
    { echo "are all apps stopped, and is the password right?" >&2; return 1; }
}
