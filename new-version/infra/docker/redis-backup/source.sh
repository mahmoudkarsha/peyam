# How the store of Valkey or Redis is backed up and restored.
# What each part means: the first lines of backup.sh and dumps.sh.

NEEDED="MEMORY_HOST MEMORY_BACKUP_PASSWORD"
TARGET=${MEMORY_HOST:-}
SIZE_VARIES=yes   # queues fill and empty all day
. "$LIB/dumps.sh"

# Asks for a copy as a second server would. The tool also ends well without one, so the file is checked.
dump() {
  REDISCLI_AUTH=$MEMORY_BACKUP_PASSWORD redis-cli -h "$MEMORY_HOST" --user backup --rdb "$1" >&2 &&
    redis-check-rdb "$1" > /dev/null
}

# A running server can't load a file. So a second one starts here with the backup, the real one copies
# everything from it, and then they are separated again. Everything newer is gone.
load() {
  secret=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
  mkdir "$tmp/server" && mv "$1" "$tmp/server/dump.rdb"
  redis-server --dir "$tmp/server" --port 6390 --bind 0.0.0.0 --save '' --requirepass "$secret" > "$tmp/server.log" 2>&1 &
  server=$!
  copied=0
  copy_from_second || copied=1
  # Also after a mistake, or the next try finds its port taken.
  kill "$server" 2> /dev/null || true
  wait "$server" 2> /dev/null || true
  return "$copied"
}

target() { REDISCLI_AUTH=$RESTORE_PASSWORD redis-cli -h "$MEMORY_HOST" --user admin "$@"; }

copy_from_second() {
  loaded=1
  for _ in $(seq 60); do
    REDISCLI_AUTH=$secret redis-cli -p 6390 ping 2> /dev/null | grep -q PONG && { loaded=0; break; }
    sleep 1
  done
  [ "$loaded" = 0 ] || { tail -n 3 "$tmp/server.log" >&2; return 1; }
  [ "$(target config set masterauth "$secret")" = OK ] || { echo "the server refused: is the password right?" >&2; return 1; }
  target replicaof "$(hostname -i | cut -d ' ' -f 1)" 6390 > /dev/null
  linked=1
  for _ in $(seq 300); do
    target info replication | grep -q 'master_link_status:up' && { linked=0; break; }
    sleep 1
  done
  target replicaof no one > /dev/null
  target config set masterauth '' > /dev/null
  [ "$linked" = 0 ] || { echo "the server didn't get the copy" >&2; return 1; }
}
