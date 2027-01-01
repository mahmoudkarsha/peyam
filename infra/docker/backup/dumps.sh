# For every database: one file per backup, kept in daily/, weekly/, monthly/ and manual/ (DEP-BAK-05).
#
# The database's own source.sh includes this file and says how its dump is made and loaded:
#
#   dump <file>        writes a backup of the database to the file, and fails when it isn't complete
#   load <file>        replaces the data with it, as the administrator with the password $RESTORE_PASSWORD
#   SIZE_VARIES=yes    only when a much smaller backup is normal (DEP-BAK-05d)

KEEP_DAILY=${KEEP_DAILY:-7}
KEEP_WEEKLY=${KEEP_WEEKLY:-4}
KEEP_MONTHLY=${KEEP_MONTHLY:-12}
KEEP_MANUAL=${KEEP_MANUAL:-5}
KEEP_MANUAL_DAYS=${KEEP_MANUAL_DAYS:-365}  # so that erased people don't stay in them for years (DEP-BAK-05c)
LIST_OPTION=--files-only

# The dump is made next to the database, on the same disk. Without space for it, it isn't even started: a dump that
# fills the disk stops the database. Twice the size of the last one, so that as much stays free.
collect() {
  biggest=0
  for dest in $destinations; do
    last=$(last_size "$(root_of "$dest")")
    [ "$last" -le "$biggest" ] || biggest=$last
  done
  has_room "$tmp" "$((biggest * 2))" && dump "$tmp/$name"
}

last_size() { # last_size <root>: the bytes of the last good backup there, or 0
  last=$(rclone cat "$1/last-success" 2> /dev/null) || last=0
  last=${last##* }
  echo "${last:-0}"
}

# The new file, and for a moment a second one, before it takes the place of the old one in weekly/ or monthly/.
space_for() { echo "$(($(stat -c %s "$tmp/$name") * 2))"; }

# prune <folder> <how many to keep>
prune() {
  list_folder "$1" --files-only > "$tmp/prune" || return 1
  tail -n "+$(($2 + 1))" "$tmp/prune" | while IFS= read -r old; do
    rclone deletefile "$1/$old" || exit 1
  done
}

# prune_older <folder> <days>   the time is in the name: postgres-2026-12-25T031500Z.dump
prune_older() {
  cutoff=$(date -u -d "@$(($(date +%s) - $2 * 86400))" +%Y-%m-%d)
  list_folder "$1" --files-only | awk -v name="$NAME-" -v cutoff="$cutoff" \
    'index($0, name) == 1 && substr($0, length(name) + 1) < cutoff' > "$tmp/prune" || return 1
  while IFS= read -r old; do
    rclone deletefile "$1/$old" || return 1
  done < "$tmp/prune"
}

# A backup that is suddenly less than half as big comes from an empty or a wrong database, such as on a
# new server. It must not take the place of the good ones (DEP-BAK-05d).
is_big_enough() { # is_big_enough <root> <bytes>
  [ "${SIZE_VARIES:-no}" = no ] || return 0
  last=$(last_size "$1")
  [ "$(($2 * 2))" -ge "$last" ] && return 0
  echo "only $2 bytes, the last one had $last: is this the right database? If it is, make one by hand with --once" >&2
  return 1
}

store() { # store <root>
  file=$tmp/$name
  if [ "$mode" = once ]; then
    rclone copyto "$file" "$1/manual/$name" || return 1
    size=$(stat -c %s "$file")
    prune "$1/manual" "$KEEP_MANUAL" || log WARN "old backups not removed" destination "$dest"
    return 0
  fi
  is_big_enough "$1" "$(stat -c %s "$file")" || return 1
  # weekly/ and monthly/ hold the latest good backup of each week and month: every run replaces the
  # current one (copied inside the destination, not uploaded again), so a missed day loses nothing.
  rclone copyto "$file" "$1/daily/$name" &&
    rclone copyto "$1/daily/$name" "$1/weekly/$NAME-$(date -u +%G-W%V).dump" &&
    rclone copyto "$1/daily/$name" "$1/monthly/$NAME-$(date -u +%Y-%m).dump" || return 1
  size=$(stat -c %s "$file")
  { prune "$1/daily" "$KEEP_DAILY" && prune "$1/weekly" "$KEEP_WEEKLY" && prune "$1/monthly" "$KEEP_MONTHLY" &&
    prune_older "$1/manual" "$KEEP_MANUAL_DAYS"; } ||
    log WARN "old backups not removed" destination "$dest"
}

put_back() { # put_back <root> <latest | path from "backup list">
  root=$1 what=$2
  if [ "$what" = latest ]; then
    what=daily/$(list_folder "$root/daily" --files-only | head -n 1)
    [ "$what" != daily/ ] || die "restore failed" detail "no daily backup in $from"
    manual=manual/$(list_folder "$root/manual" --files-only | head -n 1)
    # Names end in their time. Only a person knows whether a newer one by hand is good or was made of the damage.
    if [ "$manual" != manual/ ] && expr "${manual#*/}" \> "${what#*/}" > /dev/null; then
      die "restore refused" detail "there is a newer backup by hand: name the one you want, $manual or $what"
    fi
  fi
  rclone copyto "$root/$what" "$tmp/restore.dump" || die "restore failed" step download file "$what"
  # The backup login can only read. Restoring needs the database's administrator.
  if [ -z "${RESTORE_PASSWORD:-}" ]; then
    printf 'Password of %s: ' "${RESTORE_USER:-the administrator}" >&2
    read -rs RESTORE_PASSWORD
    echo >&2
  fi
  load "$tmp/restore.dump" 2> "$tmp/restore.err" ||
    { tail -n 3 "$tmp/restore.err" >&2; false; } || die "restore failed" step load file "$what"
}
