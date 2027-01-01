# Runs the backups at their time, in the foreground, until the container stops.

start_schedule() { # start_schedule "<cron>"
  schedule=$1
  check_monitoring
  # A copy on the same server is lost with the server (DEP-BAK-02), so it takes a decision to have no other (DEP-BAK-11).
  switched_off REMOTE_BACKUP_OFF || case ",${OTEL_RESOURCE_ATTRIBUTES:-}," in
    *,deployment.environment.name=production,*)
      [ -n "$(printf '%s' "$destinations" | sed 's/ local\b//g; s/ //g')" ] ||
        die "backup is misconfigured" detail "production needs a destination off the server, not only local" ;;
  esac
  targets=''
  for dest in $destinations; do targets="$targets --to $dest"; done
  printf '%s backup run%s\n17 * * * * backup report%s\n' "$schedule" "$targets" "$targets" > "$tmp/crontab"
  # One container per server watches the disk (PROD-DISK-02).
  [ "${DISK_WATCH:-no}" != yes ] || echo '7 * * * * backup disk' >> "$tmp/crontab"
  supercronic -test "$tmp/crontab" > "$tmp/cron.err" 2>&1 ||
    die "backup is misconfigured" detail "bad --schedule '$schedule'"
  log INFO "backup scheduled" schedule "$schedule" destinations "${destinations# }"
  # What an interrupted backup left behind, when the container was stopped in the middle.
  find /tmp -mindepth 1 -maxdepth 1 -name 'tmp.*' ! -path "$tmp" -exec rm -rf {} +
  [ "${DISK_WATCH:-no}" != yes ] || watch_disk
  # A destination without any backup gets one right away instead of waiting for the schedule. The others are left
  # alone: on a new server, the database is still empty and they hold the good backups.
  empty=''
  for dest in $destinations; do
    status=0
    marker=$(rclone cat "$(root_of "$dest")/last-success" 2> /dev/null) || status=$?
    case "$status:$marker" in 0: | 3: | 4:) empty="$empty --to $dest" ;; esac
  done
  [ -z "$empty" ] || backup run $empty || true
  mv "$tmp/crontab" /tmp/crontab
  rm -rf "$tmp"
  exec supercronic -passthrough-logs -quiet /tmp/crontab
}
