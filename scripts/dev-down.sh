#!/usr/bin/env bash
# Stops what scripts/dev-up.sh started. The data stays (DEP-LOCAL-07).
#
#   scripts/dev-down.sh
#
#   --delete-data   delete the data too, after a question. Then dev-up.sh starts with empty databases
#   --yes           delete it without asking

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/compose.sh
OWN_OPTIONS=delete-data
read_options "" "$@"
need_local_setup

export IMAGE_PREFIX="local/" IMAGE_TAG=dev    # the file needs them, also to stop
if is_given delete-data; then
  confirm_deletion "$(project_name)-dev"
  compose compose.dev.yml -- down --remove-orphans --volumes
else
  compose compose.dev.yml -- down --remove-orphans
fi
