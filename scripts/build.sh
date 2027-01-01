#!/usr/bin/env bash
# Builds the project's images (DEP-IMG-01, 02).
#
#   scripts/build.sh            every image
#   scripts/build.sh api web    only these
#
# They get the commit as their tag, or IMAGE_TAG when that is set. Without registry settings they
# are called local/<project>/<name>, which is enough to run them on this computer.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/images.sh
read_options "" "$@"

need_images
use_registry_or_local
tag=${IMAGE_TAG:-$(commit_tag)}
names="${ARGUMENTS[*]:-$(image_names)}"

for name in $names; do
  file=$(dockerfile_of "$name")
  say "Building $IMAGE_PREFIX$name:$tag"
  docker build --file "$file" --tag "$IMAGE_PREFIX$name:$tag" "$(context_of "$file")"
done
