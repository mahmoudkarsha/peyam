#!/bin/sh
# Starts the relay with the secret and the addresses of this server.
#
#   TURN_SECRET        what the API signs its logins with. At least 32 characters
#   SERVER_PUBLIC_IP   the address of the server on the internet. Browsers are sent there, to the relay's ports
set -eu
: "${TURN_SECRET:?}" "${SERVER_PUBLIC_IP:?}"
[ "${#TURN_SECRET}" -ge 32 ] || { echo "start: TURN_SECRET needs at least 32 characters" >&2; exit 1; }

# The container can be in several networks: Coolify adds one. Docker leads the published ports into one of them, and not always into
# the one with the way out. So it listens in all of them, and without "relay-ip" it relays from the address where the browser came in.
own=$(ip -4 addr show scope global | sed -n 's/.* inet \([0-9.]*\)\/.*/\1/p')
[ -n "$own" ] || { echo "start: this container is in no network" >&2; exit 1; }

# In a file, because everybody on the server can read the arguments of a process.
umask 077
config=/tmp/turnserver.conf
{
  cat /project/turnserver.conf
  echo "static-auth-secret=$TURN_SECRET"
  for address in $own; do
    echo "listening-ip=$address"
    echo "external-ip=$SERVER_PUBLIC_IP/$address"
  done
} > "$config"
exec turnserver -c "$config" --pidfile=/tmp/turnserver.pid
