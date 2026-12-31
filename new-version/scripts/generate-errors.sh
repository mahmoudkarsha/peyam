#!/usr/bin/env bash
# Generates the ErrorCode constants for one language, or the public docs page, from an error
# catalog (DES-ERR-04, API-GEN-03).
#
# Usage: scripts/generate-errors.sh <ts|py|java|dart|md> <errors.yaml> <output file> [java package]
#   scripts/generate-errors.sh ts   contracts/errors.yaml apps/web/src/shared/errors/generated/error-code.ts
#   scripts/generate-errors.sh py   contracts/errors.yaml apps/api/src/myapp/shared/errors/generated/error_code.py
#   scripts/generate-errors.sh java contracts/errors.yaml apps/api/src/main/java/com/org/app/shared/errors/generated/ErrorCode.java com.org.app.shared.errors.generated
#   scripts/generate-errors.sh dart contracts/errors.yaml apps/mobile/lib/shared/errors/generated/error_code.dart
#   scripts/generate-errors.sh md   contracts/errors.yaml apps/docs/errors.md
#
# errors.yaml uses the catalog's simple form: "errors:", then "  CODE:", then "    field: value".

set -euo pipefail

[ $# -ge 3 ] || { sed -n '2,12p' "$0"; exit 2; }
lang=$1 catalog=$2 out=$3 package=${4:-}
[ -f "$catalog" ] || { echo "MISSING  $catalog"; exit 1; }

# "CODE|status|title|deprecated" per entry, in file order.
entries=$(awk '
  /^errors:/ { inside = 1; next }
  /^[^ #]/ { inside = 0 }
  !inside { next }
  /^  [A-Z0-9_]+:[[:space:]]*$/ { if (code != "") print code "|" status "|" title "|" dep
    code = $1; sub(/:$/, "", code); status = ""; title = ""; dep = "false"; next }
  /^    status:/ { status = $2 }
  /^    title:/ { t = $0; sub(/^    title:[[:space:]]*/, "", t); gsub(/^["\047]|["\047]$/, "", t); title = t }
  /^    deprecated:[[:space:]]*true/ { dep = "true" }
  END { if (code != "") print code "|" status "|" title "|" dep }
' "$catalog")
[ -n "$entries" ] || { echo "INVALID  $catalog: no entries under 'errors:'"; exit 1; }

camel() { # ORDER_NOT_FOUND -> orderNotFound
  echo "$1" | awk -F_ '{ out = tolower($1); for (i = 2; i <= NF; i++) out = out toupper(substr($i, 1, 1)) tolower(substr($i, 2)); print out }'
}

escaped() { # a title for between quotes, whether or not the catalog escaped its own
  printf '%s' "$1" | sed -e 's/\\"/"/g' -e 's/"/\\"/g'
}

mkdir -p "$(dirname "$out")"
header="Generated from $catalog by scripts/generate-errors.sh. Do not edit."
{
  case "$lang" in
    ts)
      echo "// $header"
      echo "export const ErrorCode = {"
      while IFS='|' read -r code status title dep; do echo "  $code: \"$code\","; done <<< "$entries"
      echo "} as const;"
      echo
      echo "export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];"
      echo
      echo "export const errorStatus: Record<ErrorCode, number> = {"
      while IFS='|' read -r code status title dep; do echo "  $code: $status,"; done <<< "$entries"
      echo "};"
      echo
      echo "export const errorTitle: Record<ErrorCode, string> = {"
      while IFS='|' read -r code status title dep; do echo "  $code: \"$(escaped "$title")\","; done <<< "$entries"
      echo "};"
      ;;
    py)
      echo "# $header"
      echo "from enum import StrEnum"
      echo
      echo
      echo "class ErrorCode(StrEnum):"
      while IFS='|' read -r code status title dep; do echo "    $code = \"$code\""; done <<< "$entries"
      echo
      echo
      echo "ERROR_STATUS: dict[ErrorCode, int] = {"
      while IFS='|' read -r code status title dep; do echo "    ErrorCode.$code: $status,"; done <<< "$entries"
      echo "}"
      ;;
    java)
      [ -n "$package" ] || { echo "java needs a package: $0 java <errors.yaml> <out> <package>" >&2; exit 2; }
      echo "// $header"
      echo "package $package;"
      echo
      echo "public enum ErrorCode {"
      n=$(printf '%s\n' "$entries" | grep -c .); i=0
      while IFS='|' read -r code status title dep; do
        i=$((i + 1)); sep=","; [ "$i" -lt "$n" ] || sep=";"
        [ "$dep" != true ] || echo "  @Deprecated"
        echo "  $code($status)$sep"
      done <<< "$entries"
      echo
      echo "  private final int status;"
      echo
      echo "  ErrorCode(int status) {"
      echo "    this.status = status;"
      echo "  }"
      echo
      echo "  public int status() {"
      echo "    return status;"
      echo "  }"
      echo "}"
      ;;
    dart)
      echo "// $header"
      echo "enum ErrorCode {"
      n=$(printf '%s\n' "$entries" | grep -c .); i=0
      while IFS='|' read -r code status title dep; do
        i=$((i + 1)); sep=","; [ "$i" -lt "$n" ] || sep=";"
        [ "$dep" != true ] || echo "  @Deprecated('$code is no longer returned')"
        echo "  $(camel "$code")('$code', $status)$sep"
      done <<< "$entries"
      echo
      echo "  const ErrorCode(this.code, this.status);"
      echo
      echo "  final String code;"
      echo "  final int status;"
      echo
      echo "  static ErrorCode? fromCode(String code) {"
      echo "    for (final value in values) {"
      echo "      if (value.code == code) return value;"
      echo "    }"
      echo "    return null;"
      echo "  }"
      echo "}"
      ;;
    md)
      echo "<!-- $header -->"
      echo "# Error codes"
      echo
      echo "| Code | Status | Meaning |"
      echo "|---|---|---|"
      while IFS='|' read -r code status title dep; do
        note=""; [ "$dep" != true ] || note=" (deprecated)"
        echo "| \`$code\` | $status | $title$note |"
      done <<< "$entries"
      ;;
    *) echo "Unknown target '$lang' (ts, py, java, dart, md)" >&2; exit 2 ;;
  esac
} > "$out"
echo "Wrote $out ($(printf '%s\n' "$entries" | grep -c .) codes)"
