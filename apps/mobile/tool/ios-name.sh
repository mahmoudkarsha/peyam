#!/usr/bin/env bash
# Writes the launcher name of the iPhone app from the settings of one environment.
# Run it before a build for iPhone: tool/ios-name.sh production
set -euo pipefail

cd "$(dirname "$0")/.."
config="config/${1:-production}.json"
name=$(sed -n 's/.*"PLATFORM_NAME": *"\([^"]*\)".*/\1/p' "$config")
[ -n "$name" ] || { echo "PLATFORM_NAME is missing in $config" >&2; exit 1; }
printf '// The launcher name on iPhone. Written by tool/ios-name.sh from the settings.\nAPP_DISPLAY_NAME = %s\n' "$name" > ios/Flutter/Platform.xcconfig
echo "Launcher name: $name"
