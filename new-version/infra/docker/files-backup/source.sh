# How uploaded files are backed up and restored (DEP-BAK-06).
# What each part means: the first lines of backup.sh.
#
# BACKUP_SOURCE says where they are: "disk" is the volume at /data/files. Any other name is an rclone
# remote, and BACKUP_SOURCE_PATH is its bucket.
# FILES_OWNER is the number of the user that the app runs as. With "disk", restored files are given to it.

KEEP_CHANGED_DAYS=${KEEP_CHANGED_DAYS:-30}  # deleted and replaced files
LIST_OPTION=--dirs-only
TARGET=${BACKUP_SOURCE:-}
NEEDED=BACKUP_SOURCE
case "$TARGET" in
  '') ;;
  disk)
    files=/data/files
    [ -d "$files" ] || die "backup is misconfigured" detail "BACKUP_SOURCE=disk needs the files volume at $files" ;;
  *)
    check_name "$TARGET"
    files=$TARGET:${BACKUP_SOURCE_PATH:-}
    NEEDED="RCLONE_CONFIG_$(upper "$TARGET")_TYPE BACKUP_SOURCE_PATH" ;;
esac

# Each destination compares with the live files itself.
collect() { :; }

# Only what is new is copied: about as much as the live files are bigger than the mirror.
space_for() { # space_for <root>
  new=$(($(bytes_in "$files") - $(bytes_in "$1/current")))
  if [ "$new" -gt 0 ]; then echo "$new"; else echo 0; fi
}

bytes_in() {
  bytes=$(rclone size "$1" --json 2> /dev/null | jq -r '.bytes // 0')
  echo "${bytes:-0}"
}

# The first line of an error goes into the log, and rclone names the file in it. A recording isn't named anywhere (ADR 0006).
without_recordings() { sed 's#recordings/[^ :"?]*#recordings/...#g'; }

# Files are mirrored, not copied whole every day: current/ is the mirror, and what a run deletes or
# replaces moves to changed/<time>/ first. Keys are never reused (DATA-SCH-05), so size is enough
# to compare.
store() { # store <root>
  if [ -z "$(rclone lsf "$files" -R --files-only 2> "$tmp/err" | head -n 1)" ]; then
    [ ! -s "$tmp/err" ] || { cat "$tmp/err" >&2; return 1; }
    if [ -n "$(list_folder "$1/current" "-R --files-only" | head -n 1)" ]; then
      echo "the source is empty but the backup is not: is the volume mounted?" >&2
      return 1
    fi
  fi
  rclone sync "$files" "$1/current" --backup-dir "$1/changed/$stamp" --size-only 2> "$tmp/sync.err" ||
    { without_recordings < "$tmp/sync.err" >&2; return 1; }
  size=$(bytes_in "$1/current")
  cutoff=$(date -u -d "@$(($(date +%s) - KEEP_CHANGED_DAYS * 86400))" +%Y-%m-%d)
  list_folder "$1/changed" --dirs-only | awk -v cutoff="$cutoff" '$0 < cutoff' > "$tmp/old"
  while IFS= read -r old; do
    rclone purge "$1/changed/${old%/}" || log WARN "old backups not removed" destination "$dest"
  done < "$tmp/old"
}

put_back() { # put_back <root> <latest | changed/<time>>
  what=$2
  [ "$what" != latest ] || what=current
  rclone copy "$1/$what" "$files" || die "restore failed" file "$what"
  # Written by root, they could be read by the app, but no new file could be saved next to them.
  if [ "$TARGET" = disk ] && [ -n "${FILES_OWNER:-}" ]; then
    chown -R "$FILES_OWNER" "$files" || die "restored, but the app can't write there" detail "chown -R $FILES_OWNER $files failed"
  fi
}
