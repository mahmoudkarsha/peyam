#!/usr/bin/env bash
# What the image scripts share: the project's images, their names, and the login to the registry.
# Load it after common.sh: . scripts/lib/images.sh

# Your registry: which settings it needs, its address, and how its image names start.
. scripts/lib/registry.sh

REGISTRY_SETTINGS=.env.registry

# The names of our images (DEP-IMG-02): one per app, and one per service in infra/docker/.
image_names() {
  local file
  [ ! -f Dockerfile ] || project_name
  for file in apps/*/Dockerfile infra/docker/*/Dockerfile; do
    [ ! -f "$file" ] || basename "$(dirname "$file")"
  done
}

# Stops when there is nothing to work on, or nothing to work with.
need_images() {
  [ -n "$(image_names)" ] || fail "No Dockerfile found in the root, apps/ or infra/docker/."
  need_tool docker
}

dockerfile_of() {
  local file
  for file in "apps/$1/Dockerfile" "infra/docker/$1/Dockerfile"; do
    if [ -f "$file" ]; then echo "$file"; return; fi
  done
  if [ -f Dockerfile ] && [ "$1" = "$(project_name)" ]; then echo Dockerfile; return; fi
  fail "There is no image called $1. The images are: $(image_names | tr '\n' ' ')"
}

# The folder a Dockerfile copies from: what its "# Build context:" line says, else the repo root for an
# app and its own folder for a service.
context_of() {
  local stated
  stated=$(sed -n 's/^# Build context: \([^ ]*\).*/\1/p' "$1" | head -n 1)
  case "$1" in
    infra/*) echo "${stated:-$(dirname "$1")}" ;;
    *) echo "${stated:-.}" ;;
  esac
}

# Sets IMAGE_PREFIX from the registry's settings, so nobody has to know how it ends.
use_registry() {
  load_settings "$REGISTRY_SETTINGS"
  # shellcheck disable=SC2086 # a list of names
  need_settings "$REGISTRY_SETTINGS" $REGISTRY_NAME_SETTINGS
  IMAGE_PREFIX=$(image_prefix)
}

# The same, but images get a local name when no registry is set up: enough to try them here.
use_registry_or_local() {
  local name
  load_settings "$REGISTRY_SETTINGS"
  for name in $REGISTRY_NAME_SETTINGS; do
    if [ -z "${!name:-}" ]; then
      IMAGE_PREFIX="local/$(project_name)/"
      return
    fi
  done
  IMAGE_PREFIX=$(image_prefix)
}

# Logs in for this script only. The login is kept in a temporary folder and deleted at the end, so
# projects with different tokens for the same registry don't disturb each other, or your own login.
log_in() {
  local own=${DOCKER_CONFIG:-$HOME/.docker} plugins="" output
  if is_skipped login; then
    note "Using the login that Docker already has."
    return
  fi
  need_settings "$REGISTRY_SETTINGS" REGISTRY_USER REGISTRY_TOKEN
  # The chosen Docker engine and extra plugins are settings in that folder too: keep using them.
  DOCKER_HOST=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
  DOCKER_CONFIG=$(mktemp -d)
  export DOCKER_HOST DOCKER_CONFIG
  trap 'rm -rf "${DOCKER_CONFIG:?}"' EXIT
  [ ! -d "$own/cli-plugins" ] || plugins=$(cygpath -m "$own/cli-plugins" 2>/dev/null || echo "$own/cli-plugins")
  # Without an entry under "auths", Docker would keep the login in the computer's password store,
  # over your own one.
  printf '{ "auths": { "unused.invalid": {} }, "cliPluginsExtraDirs": ["%s"] }\n' "$plugins" >"$DOCKER_CONFIG/config.json"
  output=$(printf '%s' "$REGISTRY_TOKEN" |
    docker login "$(registry_address)" --username "$REGISTRY_USER" --password-stdin 2>&1) ||
    fail "$(registry_address) refused the login of $REGISTRY_USER:"$'\n'"$output"
  note "Logged in to $(registry_address) as $REGISTRY_USER."
}
