#!/usr/bin/env bash
# Pushes the images that build.sh made to the project's registry (DEP-IMG-03).
#
#   scripts/push.sh
#
#   --skip-login     use the login that Docker already has
#   --skip-latest    don't move "latest" to these images
#
# "latest" moves only on main, and only when everything is committed.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/images.sh
read_options "login latest" "$@"

need_images
use_registry
tag=${IMAGE_TAG:-$(commit_tag)}

# Look at every image before pushing one, so the registry never gets half of them.
for name in $(image_names); do
  docker image inspect "$IMAGE_PREFIX$name:$tag" >/dev/null 2>&1 ||
    fail "$IMAGE_PREFIX$name:$tag was not built. Run scripts/build.sh first."
done

say "Pushing to $(registry_address)"
log_in
for name in $(image_names); do
  docker push --quiet "$IMAGE_PREFIX$name:$tag"
done
if is_main && [ "$tag" = "${tag%-dirty}" ] && ! is_skipped latest; then
  for name in $(image_names); do
    docker tag "$IMAGE_PREFIX$name:$tag" "$IMAGE_PREFIX$name:latest"
    docker push --quiet "$IMAGE_PREFIX$name:latest"
  done
else
  note '"latest" stays where it was.'
fi
print_skipped
