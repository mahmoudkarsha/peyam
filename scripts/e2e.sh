#!/usr/bin/env bash
# Tries the whole project like a user does: starts the full local stack, runs the tests in e2e/, and stops the
# stack again, also when a test fails (TEST-RUN-02).
#
#   scripts/e2e.sh
#   scripts/e2e.sh calls e2e    starts the stack with these parts, as scripts/up.sh does. The tests of this project need both
#
# It uses the images that scripts/build.sh made. A project without e2e/ has nothing to run.

set -euo pipefail
. scripts/lib/common.sh
read_options "" "$@"

if [ ! -d e2e ]; then
  note "There is no e2e/ folder, so there are no E2E tests."
  exit 0
fi
need_tool pnpm

say "The browser"
# Does nothing when this version is there already. Without the setting, Playwright also deletes the versions that it
# thinks no other project on this computer uses, and it is often wrong.
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm --dir e2e exec playwright install chromium
trap 'say "Stopping the stack"; bash scripts/down.sh' EXIT
say "Starting the stack"
bash scripts/up.sh ${ARGUMENTS[@]+"${ARGUMENTS[@]}"}
say "E2E tests"
pnpm --dir e2e test
