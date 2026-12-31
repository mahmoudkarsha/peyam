#!/bin/sh
# Starts Valkey or Redis in one of two roles, with a login per backend (DATA-MEM-02, DATA-MEM-03).
#
#   MEMORY_ROLE=cache   may forget: nothing on disk, and the least used keys go when the memory is full
#   MEMORY_ROLE=store   must not forget: every write goes to disk, and when the memory is full, writes fail
#
#   MEMORY_SIZE         the most memory for data, such as 256mb
#   MEMORY_APPS         the backends that use it: "api billing". Each has a login with its name, the password in
#                       MEMORY_<NAME>_PASSWORD, and reaches only the keys and channels that start with "<name>:"
#   MEMORY_ADMIN_PASSWORD    the login "admin", for people
#   MEMORY_BACKUP_PASSWORD   the login "backup", only for a store: it can copy everything and change nothing
#   MEMORY_VIEWER_PASSWORD   the login "viewer" of the database viewer, when there is one: it can only read (DEP-VIEW-05)
set -eu
: "${MEMORY_ROLE:?}" "${MEMORY_SIZE:?}" "${MEMORY_APPS:?}" "${MEMORY_ADMIN_PASSWORD:?}"

# The file holds only the hashes of the passwords.
users=/run/users.acl
umask 077
hash() { printf '%s' "$1" | sha256sum | cut -d ' ' -f 1; }
{
  echo 'user default off'
  echo 'user health on nopass -@all +ping'
  echo "user admin on #$(hash "$MEMORY_ADMIN_PASSWORD") ~* &* +@all"
  if [ "$MEMORY_ROLE" = store ]; then
    echo "user backup on #$(hash "${MEMORY_BACKUP_PASSWORD:?}") -@all +ping +sync +psync +replconf"
  fi
  if [ -n "${MEMORY_VIEWER_PASSWORD:-}" ]; then
    # Reads every key, and the server's state. The commands that disturb others, such as CLIENT KILL and KEYS, are left out.
    echo "user viewer on #$(hash "$MEMORY_VIEWER_PASSWORD") ~* -@all +@read +@connection -@admin -@dangerous +info +command"
  fi
  for app in $MEMORY_APPS; do
    case "$app" in *[!a-z0-9-]* | default | health | admin | backup | viewer) echo "start: '$app' can't be a login" >&2; exit 2 ;; esac
    variable=MEMORY_$(printf '%s' "$app" | tr 'a-z-' 'A-Z_')_PASSWORD
    eval "password=\${$variable:-}"
    [ -n "$password" ] || { echo "start: $variable is required" >&2; exit 1; }
    # Without the commands that stop the server or go through every key. INFO is one of them, but queue libraries need it.
    echo "user $app on #$(hash "$password") ~$app:* &$app:* +@all -@admin -@dangerous +info"
  done
} > "$users"
chown "$MEMORY_USER" "$users"

case "$MEMORY_ROLE" in
  cache) set -- --save '' --appendonly no --maxmemory-policy allkeys-lru ;;
  store) set -- --save '' --appendonly yes --appendfsync everysec --maxmemory-policy noeviction ;;
  *) echo "start: MEMORY_ROLE is cache or store" >&2; exit 2 ;;
esac
exec docker-entrypoint.sh "$MEMORY_SERVER" --aclfile "$users" --maxmemory "$MEMORY_SIZE" "$@"
