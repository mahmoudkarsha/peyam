#!/bin/sh
# Backs up one source to one or more destinations (DEP-BAK). Every *-backup image has this command.
#
#   backup --schedule "0 3 * * *" --to local --to s3     run on a schedule (the compose service)
#   backup --once --to local --to s3                     one backup now, kept in manual/
#   backup list    --from s3                             what can be restored
#   backup restore latest --from s3 --confirm shop       put a backup back (REPLACES the data)
#
# Destinations: "local" is /backups. Any other name is an rclone remote set in the environment,
# e.g. for "s3": RCLONE_CONFIG_S3_TYPE=s3, RCLONE_CONFIG_S3_ENDPOINT, … and BACKUP_S3_PATH
# (bucket/folder). Remote copies are always encrypted with BACKUP_ENCRYPTION_PASSWORD.
# Only names are arguments; every secret comes from the environment (DEP-BAK-03).
# REMOTE_BACKUP_OFF=true leaves out every destination but "local" (DEP-BAK-11).
#
# What is backed up is in source.sh, which each image brings along. It sets or defines:
#
#   NEEDED          the variables that must be set
#   TARGET          the name that --confirm must repeat before a restore
#   LIST_OPTION     what "backup list" shows in a folder: --files-only or --dirs-only
#   collect         gets everything ready, once for all destinations
#   space_for <root>    prints how many bytes "store" needs in the local folder
#   store <root>    writes it to one destination, and sets "size" to its bytes
#   put_back <root> <which>    restores it, and sets "what" to the one it took
#
# For a database, dumps.sh does all of that but NEEDED and TARGET, and asks for "dump" and "load" instead.

set -eu

LIB=/usr/local/lib/backup
NAME=${BACKUP_NAME:?}   # the folder at each destination, such as postgres or postgres-billing (DEP-BAK-04e)
export RCLONE_LOG_LEVEL="${RCLONE_LOG_LEVEL:-ERROR}" RCLONE_S3_NO_CHECK_BUCKET=true

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
trap 'exit 143' TERM INT

. "$LIB/telemetry.sh"
. "$LIB/destinations.sh"
. "$LIB/disk.sh"
. "$LIB/schedule.sh"
. "$LIB/source.sh"

run() {
  started=$(date +%s)
  stamp=$(date -u +%Y-%m-%dT%H%M%SZ)
  name="$NAME-$stamp.dump"
  failed=0
  used=$(used_percent)
  if ! collect 2> "$tmp/dump.err"; then
    log ERROR "backup failed" step dump detail "$(tail -n 1 "$tmp/dump.err")"
    rm -f "$tmp/$name"
    report
    return 1
  fi
  for dest in $destinations; do
    root=$(root_of "$dest")
    size=0
    if copy_to "$dest" "$root" 2> "$tmp/store.err"; then
      log INFO "backup finished" destination "$dest" bytes "$size" seconds "$(($(date +%s) - started))"
    else
      failed=1
      log ERROR "backup failed" step store destination "$dest" detail "$(head -n 1 "$tmp/store.err")"
    fi
  done
  rm -f "$tmp/$name"
  if switched_off REMOTE_BACKUP_OFF; then
    log WARN "no copy outside this server" detail "REMOTE_BACKUP_OFF is true: when the server is lost, so are its backups"
  fi
  report
  # A backup by hand doesn't count: the schedule may still be broken.
  if [ "$failed" = 0 ] && [ "$mode" = run ]; then heartbeat BACKUP_PING_URL; fi
  return "$failed"
}

copy_to() { # copy_to <destination> <its folder>
  [ "$1" != local ] || local_copy_fits "$2" || return 1
  store "$2" && printf '%s %s\n' "$(date +%s)" "$size" | rclone rcat "$2/last-success"
}

restore() { # restore <latest | path from "backup list">
  [ "$confirm" = "$TARGET" ] || die "restore refused" detail "this replaces the data in '$TARGET'; add --confirm $TARGET"
  put_back "$(root_of "$from")" "$1"
  log INFO "restore finished" from "$from" file "$what"
}

list() {
  root=$(root_of "$from")
  for folder in $(list_folder "$root" --dirs-only); do
    if [ "$folder" = current/ ]; then echo current; continue; fi
    list_folder "$root/${folder%/}" "$LIST_OPTION" | sed "s|^|$folder|; s|/\$||"
  done
}

usage() {
  sed -n '4,7p' "$0" | sed 's/^# \{0,1\}//'
  exit 2
}

# ---- Command line --------------------------------------------------------------------------------

mode=schedule schedule='' destinations='' from='' confirm='' file=''
case "${1:-}" in
  list | restore | run | report | disk) mode=$1; shift ;;
esac
if [ "$mode" = restore ]; then file=${1:-}; [ -n "$file" ] || usage; shift; fi
while [ $# -gt 0 ]; do
  case "$1" in
    --once) mode=once; shift; continue ;;
    --schedule | --to | --from | --confirm) [ $# -ge 2 ] || usage ;;
    *) usage ;;
  esac
  case "$1" in
    --schedule) schedule=$2 ;;
    --to) destinations="$destinations $2" ;;
    --from) from=$2 ;;
    --confirm) confirm=$2 ;;
  esac
  shift 2
done

case "$NAME" in *[!a-z0-9-]*) die "backup is misconfigured" detail "BACKUP_NAME is a name (a-z, 0-9, -)" ;; esac
for var in $NEEDED; do
  [ -n "$(env_value "$var")" ] || die "backup is misconfigured" detail "$var is required"
done

case "$mode" in
  disk) watch_disk; exit 0 ;;
  list | restore)
    [ -n "$from" ] || usage
    prepare "$from"
    if [ "$mode" = restore ]; then restore "$file"; else list; fi
    exit 0 ;;
esac

[ -n "$destinations" ] || usage
if switched_off REMOTE_BACKUP_OFF; then without_remotes; fi
for dest in $destinations; do prepare "$dest"; done
case "$mode" in
  once | run) run ;;
  report) report ;;
  schedule) [ -n "$schedule" ] || usage; start_schedule "$schedule" ;;
esac
