#!/bin/sh
# Starts LiveKit with the settings of this server.
#
#   LIVEKIT_API_KEY, LIVEKIT_API_SECRET   what the API signs its tokens with, and LiveKit its events. At least 32 characters
#   SERVER_PUBLIC_IP                      the address of the server on the internet. Browsers send their media there
#   LIVEKIT_WEBHOOK_URL                   where the API takes the events, inside the network
#   RECORDING_ENABLED                     true: it talks to Egress, through livekit-redis
#   LIVEKIT_REDIS_PASSWORD                only with RECORDING_ENABLED=true
set -eu
: "${LIVEKIT_API_KEY:?}" "${LIVEKIT_API_SECRET:?}" "${SERVER_PUBLIC_IP:?}" "${LIVEKIT_WEBHOOK_URL:?}"
[ "${#LIVEKIT_API_SECRET}" -ge 32 ] || { echo "start: LIVEKIT_API_SECRET needs at least 32 characters" >&2; exit 1; }

# JSON is YAML too, and has no trouble with a # or a : in a password.
quoted() { printf '"%s"' "$(printf '%s' "$1" | sed 's/["\\]/\\&/g')"; }

redis=""
if [ "${RECORDING_ENABLED:-false}" = true ]; then
  redis="redis: { address: livekit-redis:6379, password: $(quoted "${LIVEKIT_REDIS_PASSWORD:?}") }"
fi

# In the environment, because everybody on the server can read the arguments of a process.
LIVEKIT_CONFIG=$(cat <<YAML
port: 7880
rtc:
  # All media on one port each, so that only two have to be open.
  udp_port: 7882
  tcp_port: 7881
  # The address is a setting: with use_external_ip, LiveKit would ask a server of Google for it at every start.
  use_external_ip: false
  node_ip: $(quoted "$SERVER_PUBLIC_IP")
  # Its address inside too: Egress reaches it there, and not over the internet and back.
  advertise_internal_ip: true
  # Without an entry, every browser would ask Google's servers. This is the relay; while it is off, nobody answers, and
  # nothing is missing: the media server has a public address.
  stun_servers: [$(quoted "$SERVER_PUBLIC_IP:3478")]
keys: { $(quoted "$LIVEKIT_API_KEY"): $(quoted "$LIVEKIT_API_SECRET") }
webhook: { api_key: $(quoted "$LIVEKIT_API_KEY"), urls: [$(quoted "$LIVEKIT_WEBHOOK_URL")] }
room:
  # Only the API makes rooms, not everybody who has a token.
  auto_create: false
  empty_timeout: 30
  departure_timeout: 20
  max_participants: 200
# At "info", names of rooms, people and recordings and the addresses of people would be in the log (ADR 0006), and at "warn" still
# some: a recording that Egress refuses is named with its file.
logging: { level: error, json: true }
$redis
YAML
)
export LIVEKIT_CONFIG
unset LIVEKIT_API_SECRET LIVEKIT_REDIS_PASSWORD
exec /livekit-server
