#!/usr/bin/env bash
# Writes lib/src/generated/ again from contracts/openapi.yaml (API-GEN-02). Run it after every change of the contract.
# Needs Java 17+, Node, curl and Flutter's dart. The result is committed (API-GEN-03a).
#
#   packages/sdk-api-dart/tool/generate.sh

set -euo pipefail
cd "$(dirname "$0")/.."

generator=7.28.0
redocly=2.99.0
jar="${OPENAPI_GENERATOR_JAR:-.dart_tool/openapi-generator-cli-$generator.jar}"
if [ ! -f "$jar" ]; then
  mkdir -p "$(dirname "$jar")"
  curl -sSfL -o "$jar" \
    "https://repo1.maven.org/maven2/org/openapitools/openapi-generator-cli/$generator/openapi-generator-cli-$generator.jar"
fi

work=.dart_tool/generate
rm -rf "$work" lib/src/generated
mkdir -p "$work" lib/src/generated

# One file, without the operations that no app calls (x-no-client, such as the media server's webhook).
npx --yes "@redocly/cli@$redocly" bundle ../../contracts/openapi.yaml --config tool/redocly.yaml -o "$work/client.yaml"

# Codes stay plain strings: an app must read a code that is newer than itself.
awk '
  /^    (ErrorCode|FieldErrorCode):$/ { print; print "      type: string"; skip = 1; next }
  skip && /^      / { next }
  # For a boolean with one value, the generator writes Dart that nothing can read.
  /^ +const: (true|false)$/ { next }
  { skip = 0; print }
' "$work/client.yaml" > "$work/plain.yaml"

# Every operation is x-internal (no public API), which the generator would leave out.
java -jar "$jar" generate -g dart-dio -i "$work/plain.yaml" -o "$work/out" \
  --openapi-normalizer REMOVE_X_INTERNAL=true \
  --global-property apis,models,supportingFiles,apiDocs=false,modelDocs=false,apiTests=false,modelTests=false \
  --additional-properties serializationLibrary=json_serializable,pubName=sdk_api,enumUnknownDefaultCase=true,dateLibrary=core \
  --model-name-mappings File=FileObject \
  > "$work/generator.log"

cp -r "$work"/out/lib/. lib/src/generated/
# The generator writes imports of the package's own root; the code lives in src/generated.
find lib/src/generated -name '*.dart' -exec sed -i \
  's|package:sdk_api/|package:sdk_api/src/generated/|g
   /copy_with_extension/d
   /^@CopyWith()$/d' {} +
# An answer that can't be read fails after dio's interceptors: lib/src/unreadable.dart makes the failure in one place.
sed -i 's|throw DioException(|throw unreadableAnswer(|
  s|^import \(.\)package:dio/dio.dart\(.\);|&\nimport \x27package:sdk_api/src/unreadable.dart\x27;|' lib/src/generated/src/api/*.dart
mv lib/src/generated/sdk_api.dart lib/src/generated/index.dart
sed -i "s|export 'package:sdk_api/src/generated/src/|export 'src/|" lib/src/generated/index.dart

dart pub get > /dev/null
dart run build_runner build > /dev/null
dart format lib/src/generated > /dev/null
echo "Wrote lib/src/generated"
