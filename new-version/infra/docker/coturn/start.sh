#!/bin/sh
# Starts the relay with the secret and the addresses of this server.
#
#   TURN_SECRET        what the API signs its logins with. At least 32 characters
#   SERVER_PUBLIC_IP   the address of the server on the internet. Browsers are sent there, to the relay's ports
set -eu
: "${TURN_SECRET:?}" "${SERVER_PUBLIC_IP:?}"
[ "${#TURN_SECRET}" -ge 32 ] || { echo "start: TURN_SECRET needs at least 32 characters" >&2; exit 1; }

# The container can be in several networks: Coolify adds one. Published ports lead to the one with the way out, so the relay
# has to work with the address there.
own=$(ip -4 route get 192.0.2.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
[ -n "$own" ] || { echo "start: this container has no way out" >&2; exit 1; }

# In a file, because everybody on the server can read the arguments of a process.
umask 077
config=/tmp/turnserver.conf
{
  cat /project/turnserver.conf
  echo "static-auth-secret=$TURN_SECRET"
  echo "listening-ip=$own"
  echo "relay-ip=$own"
  echo "external-ip=$SERVER_PUBLIC_IP/$own"
} > "$config"
exec turnserver -c "$config" --pidfile=/tmp/turnserver.pid
