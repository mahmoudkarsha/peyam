#!/usr/bin/env bash
# What the Android scripts share. Load it after common.sh: . scripts/lib/android.sh

# Sets APP to the folder of the mobile app, and NAME to what its files are called: shop-mobile.
use_app() {
  local apps
  apps=$(sed -n -E 's/^ +"?([^": ]+)"?: *\{.*type: *mobile.*/\1/p' project.yml)
  APP=${1:-$apps}
  [ -n "$APP" ] || fail "project.yml has no app with type: mobile."
  case "$APP" in *$'\n'*) fail "Which app? This project has: "${apps//$'\n'/, } ;; esac
  [ -d "$APP/android" ] || fail "There is no folder $APP/android."
  NAME=$(project_name)
  [ "$APP" = . ] || NAME=$NAME-$(basename "$APP")
  KEY_SETTINGS=$APP/android/key.properties
  FINGERPRINT=$APP/android/signing-fingerprint.txt
}

# key_setting <name>   a value in key.properties
key_setting() { sed -n "s/^$1=//p" "$KEY_SETTINGS" | tr -d '\r' | head -n 1; }

# Prints the fingerprint of the certificate in the keystore: 64 characters, the same as in every APK.
key_fingerprint() {
  local certificate result
  certificate=$(mktemp)
  # PASSWORD is read by keytool itself, so it isn't in the list of running programs.
  result=0
  PASSWORD=$(key_setting storePassword) "$(java_tool keytool)" -exportcert -alias "$(key_setting keyAlias)" \
    -keystore "$(key_setting storeFile)" -storepass:env PASSWORD -file "$certificate" >"$certificate.log" 2>&1 || result=$?
  if [ "$result" = 0 ]; then sha256sum <"$certificate" | cut -c1-64; else cat "$certificate.log" >&2; fi
  rm -f "$certificate" "$certificate.log"
  return "$result"
}

# java_tool <name>   finds a program of Java, also when only Android Studio has Java.
java_tool() {
  local folder
  if command -v "$1"; then return; fi
  for folder in "${JAVA_HOME:-}/bin" "/c/Program Files/Android/Android Studio/jbr/bin" \
    /opt/android-studio/jbr/bin "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin"; do
    if [ -x "$folder/$1" ] || [ -x "$folder/$1.exe" ]; then echo "$folder/$1"; return; fi
  done
  fail "$1 was not found. Install Java, or set JAVA_HOME."
}

# sdk_tool <name>   finds a program in the newest build tools of the Android SDK.
sdk_tool() {
  local sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}} folder file
  # Flutter writes the place into local.properties, on Windows as C:\\Users\\…
  [ -n "$sdk" ] || sdk=$(sed -n 's/^sdk\.dir=//p' "$APP/android/local.properties" | tr -d '\r' | sed 's/\\\\/\//g; s/\\:/:/g')
  folder=$(printf '%s\n' "$sdk"/build-tools/*/ | sort -V | tail -n 1)
  for file in "$folder$1" "$folder$1.exe" "$folder$1.bat"; do
    if [ -f "$file" ]; then echo "$file"; return; fi
  done
  fail "$1 was not found in $sdk/build-tools. Install the Android SDK Build-Tools."
}

# Stops when the app's own key is not on this computer. Sets EXPECTED_KEY to its fingerprint.
use_key() {
  [ -f "$FINGERPRINT" ] || fail "$APP has no signing key yet. Run scripts/create-signing-key.sh first."
  [ -f "$KEY_SETTINGS" ] || fail "$KEY_SETTINGS is missing. Get it from your backup, with the keystore (DEP-SIGN-03)."
  [ -f "$(key_setting storeFile)" ] || fail "There is no keystore at $(key_setting storeFile). Get it from your backup."
  EXPECTED_KEY=$(tr -d '\r\n' <"$FINGERPRINT")
  [ "$(key_fingerprint)" = "$EXPECTED_KEY" ] || fail "The key in $KEY_SETTINGS is not the key of this app ($FINGERPRINT)."
}

# Sets VERSION and BUILD from pubspec.yaml, and RESULT to the name of the file to make, without .apk or .aab.
# Stops when this commit is not a release, unless --skip-tag was given.
use_release() {
  local full
  is_skipped clean || is_clean || fail "Some changes are not committed. Commit them, or use --skip-clean."
  full=$(sed -n -E "s/^version: *[\"']?([^\"' #]+).*/\1/p" "$APP/pubspec.yaml" | tr -d '\r')
  VERSION=${full%%+*} BUILD=${full#*+}
  RESULT=dist/$NAME-$VERSION
  # A release: the version says exactly what is in it.
  if [ -n "$(git tag --points-at HEAD --list 'v*')" ] && is_clean; then return; fi
  is_skipped tag ||
    fail "This commit is not a release: it has no tag like v$VERSION. Make a release first, or use --skip-tag to try it."
  RESULT=$RESULT-$(commit_tag)
}

# flutter_build <apk|appbundle> [<option>…]   builds with the settings of production (DEP-APK-03). APP_VERSION is for
# error reports, which name the version (OBS-FE-06).
flutter_build() {
  local settings=("--dart-define=APP_VERSION=$VERSION")
  [ ! -f "$APP/config/production.json" ] || settings+=(--dart-define-from-file=config/production.json)
  say "Building $NAME $VERSION"
  (cd "$APP" && flutter build "$@" --release "${settings[@]}")
}

# hand_over <built file> <name>   puts the finished file in dist/, and says what it is.
hand_over() {
  mkdir -p dist
  cp "$1" "$2"
  say "Ready: $2 ($(($(wc -c <"$2") / 1000000)) MB)"
  note "Signed with the app's own key, version $VERSION (build $BUILD)."
  print_skipped
}
