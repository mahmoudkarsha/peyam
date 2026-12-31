#!/usr/bin/env bash
# Builds the signed app bundle (AAB) that you upload to Google Play (distribution: store, DEP-STORE-03).
#
#   scripts/build-aab.sh                 the project's mobile app
#   scripts/build-aab.sh apps/mobile     when there are several
#
#   --skip-tag      build from a commit that is not a release, to try it. The commit is in the file's name
#   --skip-clean    allow changes that are not committed
#
# The result is dist/<name>-<version>.aab. Phones can't install this file: Google makes the APKs from it.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/android.sh
read_options "tag clean" "$@"
use_app "${ARGUMENTS[0]:-}"
need_tool flutter

use_key
use_release
flutter_build appbundle

built=$APP/build/app/outputs/bundle/release/app-release.aab
# keytool writes the fingerprint as AB:CD:…, and we keep it as abcd…
signed=$("$(java_tool keytool)" -printcert -jarfile "$built" | sed -n 's/^.*SHA256: *//p' | head -n 1 | tr -d ':\r' | tr 'A-F' 'a-f')
[ "$signed" = "$EXPECTED_KEY" ] ||
  fail "Don't upload this file: it is signed with another key (${signed:-none}). Does build.gradle.kts use key.properties? (DEP-SIGN-04)"
hand_over "$built" "$RESULT.aab"
