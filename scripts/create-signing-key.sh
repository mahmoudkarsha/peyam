#!/usr/bin/env bash
# Creates the key that signs the Android app (DEP-SIGN-02). Once per app, for as long as the app exists.
#
#   scripts/create-signing-key.sh                 the project's mobile app
#   scripts/create-signing-key.sh apps/mobile     when there are several
#
# It writes three files:
#   ~/.android-signing/<name>.keystore         the key. Outside the repo
#   <app>/android/key.properties               where the key is, and its password. Not in git
#   <app>/android/signing-fingerprint.txt      how to recognize the key. In git
#
# Do you already have a key? Write key.properties yourself first (DEP-SIGN-03). The script then keeps
# that key, and only writes the fingerprint.

set -euo pipefail
. scripts/lib/common.sh
. scripts/lib/android.sh
read_options "" "$@"
use_app "${ARGUMENTS[0]:-}"

[ ! -f "$FINGERPRINT" ] || fail "$APP already has a key: $FINGERPRINT is there.
  On another computer, get the keystore and key.properties from your backup. With a new key, no client could update."

if [ ! -f "$KEY_SETTINGS" ]; then
  folder=$HOME/.android-signing
  keystore=$folder/$NAME.keystore
  [ ! -e "$keystore" ] || fail "$keystore already exists. Is it the key of this app? Then write $KEY_SETTINGS yourself (DEP-SIGN-03)."
  mkdir -p "$folder"
  chmod 700 "$folder"
  password=$(head -c 24 /dev/urandom | base64 | tr -d '+/=\n')
  keytool=$(java_tool keytool)
  # 10,000 days is 27 years. Google asks for at least 25.
  output=$(PASSWORD=$password "$keytool" -genkeypair -alias release -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=$(project_name)" -keystore "$keystore" -storetype PKCS12 -storepass:env PASSWORD 2>&1) ||
    fail "The key could not be created:"$'\n'"$output"
  chmod 600 "$keystore"
  (
    umask 077
    printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=release\nkeyPassword=%s\n' \
      "$(cygpath -m "$keystore" 2>/dev/null || echo "$keystore")" "$password" "$password" >"$KEY_SETTINGS"
  )
  say "The key is $keystore"
fi

fingerprint=$(key_fingerprint) || fail "The key in $KEY_SETTINGS can't be read."
echo "$fingerprint" >"$FINGERPRINT"
note "Commit $FINGERPRINT."
note "Now make the backup: both the keystore and $KEY_SETTINGS, in your password manager."
note "If they are lost, no client can update the app any more. Nobody can make the same key again."
