#!/usr/bin/env bash
# Tries the login in .env.registry, and shows how the images are called (DEP-REG-02).
#
#   scripts/registry-login.sh
#
#   --skip-login    only look at the settings, and use the login that Docker already has
#
# The other scripts log in by themselves, so this is only to see whether the settings are right.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/images.sh
read_options "login" "$@"

need_tool docker
use_registry
log_in
note "The setting for your servers: IMAGE_PREFIX=$IMAGE_PREFIX"
