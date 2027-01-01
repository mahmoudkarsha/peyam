#!/usr/bin/env bash
# Runs every check of this project (QUAL-REV-02). It goes on after a failure, so you see all problems at once.
#
#   scripts/verify.sh
#
#   --skip-secrets    no search for passwords and keys in the branch's commits
#   --skip-deps       no search for known vulnerabilities and unwanted licenses in the dependencies
#   --skip-format     no format check
#   --skip-lint       no linters and type checks
#   --skip-contracts  no check of the API specs in contracts/, of what changed in them since the last release,
#                     and of the files that are generated from them
#   --skip-tests      no tests
#   --skip-guide      no guide check
#
# This file is the project's own: change the commands when the project needs others.

set -euo pipefail
. scripts/lib/common.sh
read_options "secrets deps format lint contracts tests guide" "$@"

FAILED=""
RESULTS=""

# check <step> <folder> <command>…   runs a command in a folder, unless its step is skipped.
check() {
  local step=$1 folder=$2
  shift 2
  ! is_skipped "$step" || return 0
  say "$step: $folder: $*"
  need_tool "$1" "$step"
  if (cd "$folder" && "$@"); then
    RESULTS="$RESULTS   ✔ $step: $folder"$'\n'
  else
    FAILED=yes
    RESULTS="$RESULTS   ✖ $step: $folder: $*"$'\n'
  fi
}

# A root package.json without "scripts" only installs a tool such as jscpd: there is no JavaScript to check.
has_node() { [ -f package.json ] && grep -q '"scripts"' package.json; }
node_checks() {
  check format "$1" pnpm exec prettier --check .
  check lint "$1" pnpm lint
  check tests "$1" pnpm test
}
python_checks() {
  check format "$1" uv run ruff format --check
  check lint "$1" uv run ruff check
  check lint "$1" uv run mypy --strict .
  check lint "$1" uv run lint-imports                             # who may import whom (STR-08)
  check lint "$1" uv run complexipy src                           # QUAL-CPLX
  check lint "$1" uv run vulture src --min-confidence 80          # code that nobody uses (QUAL-DEAD-01)
  check lint "$1" uv run deptry .                                 # packages that nobody uses
  check tests "$1" uv run pytest --cov --cov-branch --cov-report=lcov:coverage/lcov.info
}
java_checks() {
  check format "$1" bash ./gradlew spotlessCheck
  check lint "$1" bash ./gradlew check -x test -x integrationTest
  check lint "$1" bash ./gradlew buildHealth                       # packages that nobody uses (QUAL-DEAD-01)
  check tests "$1" bash ./gradlew test integrationTest jacocoTestReport
}
dart_checks() {
  check format "$1" dart format --output=none --set-exit-if-changed .
  check lint "$1" dart analyze --fatal-infos                      # flutter analyze hides what plugins find
  check lint "$1" dart run dependency_validator                   # packages that nobody uses (QUAL-DEAD-01)
  check tests "$1" flutter test --coverage
}

# contracts/openapi.yaml, or one per API in contracts/<api>/.
specs() { ls contracts/openapi.yaml contracts/*/openapi.yaml 2>/dev/null || true; }

contract_checks() {
  local spec released before
  for spec in $(specs); do check contracts . npx --yes @redocly/cli lint "$spec"; done
  [ ! -f scripts/generate.sh ] || check contracts . generated_files_are_current

  # Clients use what was released, so that is what a change may not break (API-VER-03).
  released=$(git describe --tags --abbrev=0 --match 'v[0-9]*' 2>/dev/null || true)
  if [ -z "$released" ]; then
    note "Nothing was released yet, so no change to the API can break a client."
    return
  fi
  before=$(mktemp -d)
  # The whole folder, because a spec can be split into several files.
  ! git cat-file -e "$released:contracts" 2>/dev/null || git archive "$released" contracts | tar -x -C "$before"
  for spec in $(specs); do
    [ -f "$before/$spec" ] || continue    # a new API
    case "$released" in
      v0.*) check contracts . oasdiff breaking "$before/$spec" "$spec" ;;   # only shows them (REL-VER-02a)
      *) check contracts . oasdiff breaking "$before/$spec" "$spec" --fail-on ERR ;;
    esac
  done
  rm -rf "$before"
}

# Generates the files again, and fails when that changes one (API-CHK-05).
generated_files_are_current() {
  local before
  before=$(files_now)
  bash scripts/generate.sh || return 1
  [ "$before" != "$(files_now)" ] || return 0
  echo "✖ scripts/generate.sh changed files. Look at them with git diff, and commit them." >&2
  return 1
}
files_now() { git status --porcelain; git diff HEAD | git hash-object --stdin; }

# The branch's own commits; on main, or without a remote, everything.
commits="--log-opts=origin/main..HEAD"
if is_main || ! git rev-parse --verify --quiet origin/main >/dev/null; then commits=""; fi
check secrets . gitleaks git --redact --no-banner ${commits:+"$commits"}
if ! is_skipped deps; then
  need_tool trivy deps
  check deps . bash scripts/scan.sh deps
fi

! has_node || node_checks .    # the root package.json runs them for every app
[ -z "$(specs)" ] || is_skipped contracts || contract_checks
# In a monorepo every app and package is a build of its own (STR-03). Otherwise the app is the whole repo.
if [ -d apps ]; then set -- apps/* packages/*; else set -- .; fi
for folder in "$@"; do
  [ ! -f "$folder/pyproject.toml" ] || python_checks "$folder"
  [ ! -f "$folder/build.gradle.kts" ] || java_checks "$folder"
  [ ! -f "$folder/pubspec.yaml" ] || dart_checks "$folder"
done
check guide . guide check    # last: it reads the coverage of the tests

say "Result"
printf '%s' "$RESULTS"
print_skipped
[ -z "$FAILED" ] || fail "Some checks failed."
