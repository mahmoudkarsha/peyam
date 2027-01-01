#!/usr/bin/env bash
# Starts the whole project on this computer, from the images that scripts/build.sh made (DEP-LOCAL-02). It ends when
# every service is ready, and shows the addresses.
#
#   scripts/up.sh
#   scripts/up.sh observability    also starts infra/docker/compose.observability.yml. Any compose.<name>.yml works
#
#   --yes    make .env from .env.example without asking
#
# It takes the images of the current commit. IMAGE_TAG=latest scripts/up.sh takes others.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/images.sh
. scripts/lib/compose.sh
read_options "" "$@"
need_local_setup

files=(compose.yml)
for extra in ${ARGUMENTS[@]+"${ARGUMENTS[@]}"}; do
  file="compose.$extra.yml"
  [ -f "$LOCAL_FILES/$file" ] || fail "There is no $LOCAL_FILES/$file."
  files+=("$file")
done

use_registry_or_local
IMAGE_TAG=${IMAGE_TAG:-$(commit_tag)}
BACKUP_DIR=${BACKUP_DIR:-$PWD/.backups}
export IMAGE_PREFIX IMAGE_TAG BACKUP_DIR
missing=""
for name in $(image_names); do
  docker image inspect "$IMAGE_PREFIX$name:$IMAGE_TAG" >/dev/null 2>&1 || missing="$missing $name"
done
[ -z "$missing" ] || fail "No image with the tag $IMAGE_TAG for:$missing. Run scripts/build.sh first."

say "Starting $(project_name) $IMAGE_TAG"
compose "${files[@]}" -- up --detach --wait
say "Ready"
# The gateway's settings have every address: API_HOST: http://localhost:8101
compose "${files[@]}" -- config caddy |
  sed -n 's|^ *\([A-Z0-9_]*\)_HOST: \(http://localhost:.*\)|\1 \2|p' |
  while read -r name address; do note "$(printf '%-24s %s' "$(echo "$name" | tr 'A-Z_' 'a-z-')" "$address")"; done
# The mail catcher isn't behind the gateway (DES-MAIL-06).
! compose "${files[@]}" -- config --services | grep -qx mailpit || note "$(printf '%-24s %s' emails http://localhost:8125)"
