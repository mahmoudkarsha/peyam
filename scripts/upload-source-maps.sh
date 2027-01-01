#!/usr/bin/env bash
# Gives GlitchTip the source maps of the web apps, so an error names the real file and line (OBS-FE-05).
#
#   scripts/upload-source-maps.sh
#
# Run it after push.sh, on the same computer that built the images: Docker still has the result of the build, so nothing
# is built again. The maps come from the stage "sourcemaps" of each app's Dockerfile. The images don't have them.
#
# It needs SENTRY_URL and SENTRY_AUTH_TOKEN, from the CI or from .env.glitchtip. Without them it uploads nothing.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/images.sh
read_options "" "$@"

load_settings .env.glitchtip
if [ -z "${SENTRY_URL:-}" ] || [ -z "${SENTRY_AUTH_TOKEN:-}" ]; then
  note "Source maps not uploaded: SENTRY_URL and SENTRY_AUTH_TOKEN are not both set (OBS-FE-05)."
  exit 0
fi
export SENTRY_URL SENTRY_AUTH_TOKEN

need_images
trap 'rm -rf dist/source-maps' EXIT
for name in $(image_names); do
  file=$(dockerfile_of "$name")
  grep -q ' AS sourcemaps$' "$file" || continue
  app=$(dirname "$file")
  maps=dist/source-maps/$name
  version=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$app/package.json" | head -n 1)
  [ -n "$version" ] || fail "$app/package.json has no version."

  say "Uploading the source maps of $name@$version"
  rm -rf "$maps"
  docker build --file "$file" --target sourcemaps --output "type=local,dest=$maps" "$(context_of "$file")"
  [ -n "$(find "$maps" -name '*.map' -print -quit)" ] ||
    fail "The build of $name wrote no source maps. vite.config.ts needs build: { sourcemap: \"hidden\" }."
  pnpm --dir "$app" exec glitchtip-cli sourcemaps upload "$PWD/$maps" \
    --release "$name@$version" --org "$(project_name)" --project "$name"
done
