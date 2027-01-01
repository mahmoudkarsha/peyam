# How full the disk is, and what follows from it (PROD-DISK-02, PROD-DISK-03).
#
#   watch_disk                    tells how full it is: a log line, a metric or a heartbeat. Once an hour
#   has_room <folder> <bytes>     fails, and says why, when there isn't that much space
#   local_copy_fits <root>        may this run write to the local folder?
#
# The disk is the one that holds /backups. That is normally the server's own disk, with the databases on it.

DISK_WARN_PERCENT=${DISK_WARN_PERCENT:-80}
DISK_URGENT_PERCENT=${DISK_URGENT_PERCENT:-90}

for var in DISK_WARN_PERCENT DISK_URGENT_PERCENT; do
  case "$(env_value "$var")" in [1-9] | [1-9][0-9]) ;; *) die "backup is misconfigured" detail "$var is a number from 1 to 99" ;; esac
done

# Without a local destination, it is the disk that Docker works on.
if [ -d /backups ]; then disk=/backups; else disk=/; fi

# The last columns of "df" are: free, used in percent, folder. The first ones can have spaces in them.
used_percent() { df -Pk "$disk" | awk 'NR == 2 { print $(NF - 1) + 0 }'; }
free_bytes() { df -Pk "$1" | awk 'NR == 2 { printf "%.0f\n", $(NF - 2) * 1024 }'; }
as_mb() { echo "$(($1 / 1048576)) MB"; }

has_room() {
  free=$(free_bytes "$1")
  [ "$free" -ge "$2" ] && return 0
  echo "not enough space on the disk: $(as_mb "$(($2 + 1048575))") needed, $(as_mb "$free") free" >&2
  return 1
}

# From the urgent limit on, only the remote copy is written: the last space is for the database.
# "used" is from before the run, because the run itself needs space for a while.
local_copy_fits() {
  if [ "$used" -ge "$DISK_URGENT_PERCENT" ]; then
    echo "the disk is $used% full, so no local copy is written" >&2
    return 1
  fi
  has_room /backups "$(space_for "$1")"
}

watch_disk() {
  used=$(used_percent)
  if [ "$used" -ge "$DISK_URGENT_PERCENT" ]; then
    log ERROR "the disk is almost full" event.name disk.almost_full usedPercent "$used" free "$(as_mb "$(free_bytes "$disk")")"
  elif [ "$used" -ge "$DISK_WARN_PERCENT" ]; then
    log WARN "the disk fills up" event.name disk.filling usedPercent "$used" free "$(as_mb "$(free_bytes "$disk")")"
  fi
  # The limits go along, so that the alerts in Grafana use the same ones.
  send_metrics "$(jq -nc --arg used "$used" --arg warn "$DISK_WARN_PERCENT" --arg urgent "$DISK_URGENT_PERCENT" '
    def gauge($name; $value): { name: $name, unit: "%",
      gauge: { dataPoints: [{ timeUnixNano: (now | floor | tostring + "000000000"), asInt: $value }] } };
    [gauge("disk.used.percent"; $used), gauge("disk.warn.percent"; $warn), gauge("disk.urgent.percent"; $urgent)]')"
  # Silence is the alarm: the outside service warns when this call stops coming.
  if [ "$used" -lt "$DISK_WARN_PERCENT" ]; then heartbeat DISK_PING_URL; fi
}
