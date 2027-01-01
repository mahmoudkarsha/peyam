#!/usr/bin/env bash
# What the scripts share: messages, questions, --skip options and settings files.
# Load it from the repo root, at the top of a script: . scripts/lib/common.sh

SKIPPED=" "        # the steps named with --skip-<step>, with a space around each
SKIP_OPTIONS=()    # the same as options, to pass on to another script
OWN_OPTIONS=""     # a script sets it before read_options, for options of its own: "delete-data"
GIVEN=" "          # which of those were given
ARGUMENTS=()       # what is left when the options are taken out
ANSWER_YES=false   # --yes: don't ask, the answer is yes

say() { printf '\n== %s\n' "$*"; }
note() { printf '   %s\n' "$*"; }
fail() {
  printf '✖ %s\n' "$*" >&2
  exit 1
}

# Prints the script's manual: the comment at its top.
manual() { sed -n '2,/^$/ s/^# \{0,1\}//p' "$0"; }

# read_options "<step> <step> …" "$@"   understands --skip-<step> for these steps, --yes and --help.
read_options() {
  local steps=" $1 " option step
  shift
  for option in "$@"; do
    case "$option" in
      --help | -h) manual; exit 0 ;;
      --yes | -y) ANSWER_YES=true ;;
      --skip-*)
        step=${option#--skip-}
        case "$steps" in
          *" $step "*) skip "$step" ;;
          *) fail "$option is not an option here. See: $0 --help" ;;
        esac
        ;;
      --*)
        case " $OWN_OPTIONS " in
          *" ${option#--} "*) GIVEN="$GIVEN${option#--} " ;;
          *) fail "$option is not an option. See: $0 --help" ;;
        esac
        ;;
      -*) fail "$option is not an option. See: $0 --help" ;;
      *) ARGUMENTS+=("$option") ;;
    esac
  done
}

skip() {
  SKIPPED="$SKIPPED$1 "
  SKIP_OPTIONS+=("--skip-$1")
}
is_given() { case "$GIVEN" in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
is_skipped() { case "$SKIPPED" in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

# Always the last line of a script that can skip something, so nobody thinks that everything ran.
print_skipped() { [ "$SKIPPED" = " " ] || note "Skipped:${SKIPPED% }"; }

# ask "<question>" yes|no   the second is the answer to Enter, and when nobody can answer.
ask() {
  local answer hint="y/N"
  [ "$2" = no ] || hint="Y/n"
  if $ANSWER_YES; then return 0; fi
  if [ -t 0 ]; then read -r -p "$1 [$hint] " answer; else answer=""; fi
  case "${answer:-$2}" in [Yy]*) return 0 ;; *) return 1 ;; esac
}

# need_tool <command> [<step>]   stops with a clear message when a program isn't installed.
need_tool() {
  command -v "$1" >/dev/null || fail "$1 is not installed. Install it${2:+, or use --skip-$2}."
}

# Reads NAME=value lines, without running them as code. What is already set wins, as in a CI.
load_settings() {
  local line name value
  [ -f "$1" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line%$'\r'}
    case "$line" in "" | \#*) continue ;; esac
    name=${line%%=*} value=${line#*=}
    [[ "$name" =~ ^[A-Z][A-Za-z0-9_]*$ && "$line" == *=* ]] || fail "$1: \"$name\" is not a line like NAME=value"
    case "$value" in \"*\" | \'*\') value=${value:1:${#value}-2} ;; esac
    [ -n "${!name:-}" ] || printf -v "$name" '%s' "$value"
  done <"$1"
}

# need_settings <file> <NAME>…   names everything that is missing, at once.
need_settings() {
  local file=$1 name missing=""
  shift
  for name in "$@"; do [ -n "${!name:-}" ] || missing="$missing $name"; done
  [ -z "$missing" ] || fail "Missing:$missing. Copy $file.example to $file and fill it in, or set them as environment variables."
}

project_name() { sed -n 's/^name:[[:space:]]*\([^[:space:]#]*\).*/\1/p' project.yml | head -n 1; }

is_clean() { [ -z "$(git status --porcelain)" ]; }
# A CI often has no branch checked out, and says its name in BRANCH_NAME.
is_main() { [ "${BRANCH_NAME:-$(git branch --show-current)}" = main ]; }
# The first 12 characters of the commit (DEP-IMG-03). With changes that aren't committed, it says so.
commit_tag() {
  local tag
  tag=$(git rev-parse HEAD)
  if is_clean; then echo "${tag:0:12}"; else echo "${tag:0:12}-dirty"; fi
}
