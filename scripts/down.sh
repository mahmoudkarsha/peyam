#!/usr/bin/env bash
# Stops what scripts/up.sh started. The data stays (DEP-LOCAL-07).
#
#   scripts/down.sh
#
#   --delete-data   delete the data too, after a question. The backups in .backups/ stay
#   --yes           delete it without asking

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/compose.sh
OWN_OPTIONS=delete-data
read_options "" "$@"
need_local_setup

export IMAGE_PREFIX="local/" IMAGE_TAG=any BACKUP_DIR="$PWD/.backups"    # the file needs them, also to stop
if is_given delete-data; then
  confirm_deletion "$(project_name)"
  compose compose.yml -- down --remove-orphans --volumes
else
  compose compose.yml -- down --remove-orphans
fi
