#!/usr/bin/env bash
# Writes the code that comes from the contract again (API-GEN-04). Run it after every change in contracts/.
#
#   scripts/generate.sh

set -euo pipefail
. scripts/lib/common.sh
read_options "" "$@"

bash scripts/generate-errors.sh ts contracts/errors.yaml apps/api/src/shared/errors/generated/error-code.ts
# The SDKs of our own web apps. pnpm says nothing when there is none yet.
pnpm --filter "./packages/sdk-*" generate
