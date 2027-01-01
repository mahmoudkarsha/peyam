#!/usr/bin/env bash
# Starts what the apps need on this computer, such as the database (DEP-LOCAL-01). The apps run outside Docker, with
# their own commands. It ends when every service is ready. Running it again is safe.
#
#   scripts/dev-up.sh
#
#   --yes    make .env from .env.example without asking

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/compose.sh
read_options "" "$@"
need_local_setup

# The images are built from infra/docker/, so nothing has to be built or pulled first.
IMAGE_PREFIX="local/$(project_name)/"
IMAGE_TAG=dev
export IMAGE_PREFIX IMAGE_TAG

say "Starting the local services"
compose compose.dev.yml -- up --detach --build --wait
compose compose.dev.yml -- ps --format 'table {{.Service}}\t{{.Status}}\t{{.Ports}}'
