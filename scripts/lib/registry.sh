#!/usr/bin/env bash
# The project's image registry: your own registry:3 (DEP-REG-OWN). Used by scripts/lib/images.sh.

REGISTRY_NAME_SETTINGS="REGISTRY_HOST"
registry_address() { echo "$REGISTRY_HOST"; }
# The folder is talk, shorter than the project's name (docs/adr/0012-talk-with-the-database-of-peyam.md).
image_prefix() { echo "$REGISTRY_HOST/talk/"; }
