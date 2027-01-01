#!/bin/sh
# Starts Redis with one password, without anything on disk.
#
#   LIVEKIT_REDIS_PASSWORD   for LiveKit and Egress
set -eu
: "${LIVEKIT_REDIS_PASSWORD:?}"
umask 077
# The file holds only the hash of the password.
{
  echo "user default on #$(printf '%s' "$LIVEKIT_REDIS_PASSWORD" | sha256sum | cut -d ' ' -f 1) ~* &* +@all -@admin -@dangerous +info"
  echo 'user health on nopass -@all +ping'
} > /tmp/users.acl
exec redis-server --aclfile /tmp/users.acl --dir /tmp --save '' --appendonly no --maxmemory 64mb --maxmemory-policy noeviction
