#!/usr/bin/env bash
# What the scripts for the local Compose files share. Load it after common.sh: . scripts/lib/compose.sh

LOCAL_FILES=infra/docker

# Stops when Docker isn't running, and offers to make .env on the first start.
need_local_setup() {
  need_tool docker
  docker info >/dev/null 2>&1 || fail "Docker isn't running. Start Docker Desktop, or the Docker service."
  [ -f .env ] && return
  [ -f .env.example ] || fail "There is no .env.example. guide update writes it."
  ask "There is no .env yet. Make it from .env.example?" yes || fail "Without .env nothing can start."
  cp .env.example .env
  note "Made .env. Its values work only on this computer."
}

# compose <file>… -- <docker compose arguments>   uses files of infra/docker/, with the settings in .env.
compose() {
  local files=()
  while [ "$1" != -- ]; do files+=(--file "$LOCAL_FILES/$1"); shift; done
  shift
  docker compose --env-file .env "${files[@]}" "$@"
}

# Asks before the data of a stack is deleted. It can't be brought back (DEP-LOCAL-07).
confirm_deletion() {
  ask "Delete all local data of $1: databases and files?" no || fail "Nothing was deleted, and nothing was stopped."
}
