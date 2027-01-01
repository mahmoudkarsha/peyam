#!/usr/bin/env bash
# Fills the local databases with made-up data, so every screen has something to show (DATA-SEED-02).
#
#   scripts/seed.sh           every backend that has a seed command
#   scripts/seed.sh api       only this one
#
# Start the databases first (scripts/dev-up.sh) and run the migrations. Each backend has the command itself, in its own
# code, so the data follows the same rules as real data:
#
#   NestJS         a script "seed" in its package.json
#   FastAPI        scripts/seed.py
#   Spring Boot    the profile seed: src/main/resources/application-seed.yml

set -euo pipefail
. scripts/lib/common.sh
read_options "" "$@"

[ -f .env ] || fail "There is no .env. Run scripts/dev-up.sh first."
set -a; load_settings .env; set +a

# Never on a server (DATA-SEED-02d): every address in the settings must be this computer.
for name in $(compgen -v | grep -E '(DATABASE|DATASOURCE|MONGO|GRAPH|CACHE|STORE)_URL$'); do
  [[ "${!name}" =~ ^[a-z:+]+//([^/@]*@)?(localhost|127\.0\.0\.1)[:/] ]] ||
    fail "$name isn't the address of a database on this computer, so nothing was changed."
done

# Sets COMMAND to the seed command of an app, or to nothing when it has none.
find_command() { # find_command <folder>
  COMMAND=()
  if grep -qs '"seed":' "$1/package.json"; then COMMAND=(pnpm --dir "$1" seed)
  elif [ -f "$1/scripts/seed.py" ]; then COMMAND=(uv run --directory "$1" python scripts/seed.py)
  elif [ -f "$1/src/main/resources/application-seed.yml" ]; then
    COMMAND=("$1/gradlew" --project-dir "$1" bootRun --args=--spring.profiles.active=seed)
  fi
}

folders=(apps/*)
[ -d apps ] || folders=(.)
seeded=""
for folder in "${folders[@]}"; do
  name=$(basename "$folder")
  [ "$folder" != . ] || name=$(project_name)
  case " ${ARGUMENTS[*]:-$name} " in *" $name "*) ;; *) continue ;; esac
  find_command "$folder"
  [ ${#COMMAND[@]} -gt 0 ] || continue
  say "Filling the databases of $name"
  bash scripts/with-env.sh "$name" "${COMMAND[@]}"
  seeded="$seeded $name"
done
[ -n "$seeded" ] || fail "No backend has a seed command${ARGUMENTS[*]:+ among: ${ARGUMENTS[*]}}. The top of this file says where it goes."
say "Done:$seeded"
