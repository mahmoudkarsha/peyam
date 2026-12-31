#!/usr/bin/env bash
# Gives the images of a release their version, without building them again (DEP-IMG-03).
#
#   scripts/tag-images.sh v1.5.0      or 1.5.0; the git tag must exist
#
#   --skip-login    use the login that Docker already has
#
# The images were already built, tested and pushed with their commit as the tag, when the release
# commit was on main. This adds the version to the same images, inside the registry. It stops when an
# image is missing, or when the version is already used for another image (REL-VER-04). Only the
# registry's "not found" means that a tag is free: every other error stops it, and is shown.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/images.sh
read_options "login" "$@"

version=${ARGUMENTS[0]:-}
version=${version#v}
[ -n "$version" ] || fail "Which version? Usage: scripts/tag-images.sh v1.5.0"
commit=$(git rev-parse --verify --quiet "v$version^{commit}") || fail "There is no git tag v$version."
commit=${commit:0:12}

# Sets DIGEST to the image's digest, or to nothing when the registry answers that it has no such tag.
# Any other error, such as a refused login or no network, stops the script: the tag may well be there.
look_up() {
  local errors problem
  errors=$(mktemp)
  if DIGEST=$(docker buildx imagetools inspect "$1" --format '{{.Manifest.Digest}}' 2>"$errors"); then
    rm -f "$errors"
    return
  fi
  problem=$(tr -d '\r' <"$errors")
  rm -f "$errors"
  DIGEST=""
  # Buildx ends with "<image>:<tag>: not found", and writes a Docker Hub name in its long form.
  case "$problem" in
    *"${1#*/}: not found") ;;
    *) fail "$1 could not be looked up:"$'\n'"$problem" ;;
  esac
}

need_images
use_registry
log_in

# Look at every image before changing one, so a release is never half tagged.
for name in $(image_names); do
  image=$IMAGE_PREFIX$name
  look_up "$image:$commit"
  built=$DIGEST
  [ -n "$built" ] || fail "$image:$commit doesn't exist. Was the release commit built and pushed?"
  look_up "$image:$version"
  [ "${DIGEST:-$built}" = "$built" ] || fail "$image:$version is already another image. Use the next version."
done

for name in $(image_names); do
  image=$IMAGE_PREFIX$name
  # An exact copy. Otherwise a single image is wrapped in an index, and the next run takes it for another image.
  output=$(docker buildx imagetools create --prefer-index=false --progress plain --tag "$image:$version" "$image:$commit" 2>&1) ||
    fail "$image:$version could not be created:"$'\n'"$output"
  echo "$image:$version = $commit"
done
