# What the backup tells the outside: logs, metrics and the heartbeat.
#
#   log <INFO|WARN|ERROR> <message> [<field> <value>]...   a JSON line on stdout (OBS-LOG-02), and to the Collector
#   die <message> [<field> <value>]...                     an ERROR, and the end
#   report                                                 when each destination last got a good backup
#   send_metrics <JSON list of metrics>                    to the Collector
#   heartbeat <variable>                                   tells the outside service at this address that all is well
#   check_monitoring                                       stops when it is on, and has no address to report to
#
# With MONITORING_OFF=true nothing leaves the server: only the lines on stdout stay (OBS-CHOICE-02).

# Not switched_off: that one ends in "die", which logs, which asks here again.
is_monitored() { [ "${MONITORING_OFF:-false}" != true ]; }

resource() {
  jq -nc --arg name "${OTEL_SERVICE_NAME:-$NAME-backup}" --arg attrs "${OTEL_RESOURCE_ATTRIBUTES:-}" '
    { attributes: ([{ key: "service.name", value: { stringValue: $name } }]
      + ($attrs | split(",") | map(select(contains("=")) | split("=")
          | { key: .[0], value: { stringValue: (.[1:] | join("=")) } }))) }'
}

# post <logs|metrics> <json file>. Never fails a backup: telemetry problems are only printed.
post() {
  is_monitored || return 0
  [ -n "${OTEL_EXPORTER_OTLP_ENDPOINT:-}" ] || return 0
  # Headers go through a file, so the token isn't in the process list.
  printf '%s\n' "${OTEL_EXPORTER_OTLP_HEADERS:-}" | tr ',' '\n' | sed 's/%20/ /g' |
    sed -n 's/^\([^=]*\)=\(.*\)$/header = "\1: \2"/p' > "$tmp/curl.conf"
  curl -sS --fail --max-time 10 --retry 2 -K "$tmp/curl.conf" -H 'Content-Type: application/json' \
    --data-binary @"$2" -o /dev/null "${OTEL_EXPORTER_OTLP_ENDPOINT%/}/v1/$1" 2> "$tmp/curl.err" ||
    jq -nc --arg detail "$(tail -n 1 "$tmp/curl.err")" --arg signal "$1" \
      '{ timestamp: (now | todate), level: "WARN", message: "telemetry not sent", signal: $signal, detail: $detail }'
}

# log <INFO|WARN|ERROR> <message> [<field> <value>]...
log() {
  level=$1 message=$2
  shift 2
  fields=$(jq -nc '$ARGS.positional as $a | [range(0; $a | length; 2) | { key: $a[.], value: ($a[. + 1] | if test("^[0-9]+$") then tonumber else . end) }] | from_entries' --args "$@")
  jq -nc --arg level "$level" --arg message "$message" --arg name "${OTEL_SERVICE_NAME:-$NAME-backup}" \
    --argjson fields "$fields" \
    '{ timestamp: (now | todate), level: $level, message: $message, "service.name": $name } + $fields'
  jq -nc --arg level "$level" --arg message "$message" --argjson fields "$fields" --argjson resource "$(resource)" '
    { resourceLogs: [{ resource: $resource, scopeLogs: [{ scope: { name: "backup" }, logRecords: [{
      timeUnixNano: (now | floor | tostring + "000000000"),
      severityText: $level, severityNumber: ({ INFO: 9, WARN: 13, ERROR: 17 }[$level]),
      body: { stringValue: $message },
      attributes: ($fields | to_entries | map({ key: .key, value: (if .value | type == "number" then { intValue: (.value | tostring) } else { stringValue: .value } end) })) }] }] }] }' \
    > "$tmp/logs.json"
  post logs "$tmp/logs.json"
}

die() {
  log ERROR "$@"
  exit 1
}

# Sends when each destination last got a good backup. Hourly, so the age keeps growing in Grafana
# when backups stop working. 0 means "never". An unreachable destination is not reported, so its
# last known time ages and the alert fires (OBS-ALERT-01, BackupTooOld).
report() {
  points='[]'
  for dest in $destinations; do
    status=0
    marker=$(rclone cat "$(root_of "$dest")/last-success" 2> "$tmp/cat.err") || status=$?
    case "$status" in
      0) [ -n "$marker" ] || marker="0 0" ;;
      3 | 4) marker="0 0" ;;
      *) log WARN "backup destination unreachable" destination "$dest" detail "$(head -n 1 "$tmp/cat.err")"; continue ;;
    esac
    points=$(printf '%s' "$points" | jq -c --arg dest "$dest" --arg time "${marker%% *}" --arg size "${marker##* }" \
      '. + [{ dest: $dest, time: $time, size: $size }]')
  done
  [ "$points" != '[]' ] || return 0
  send_metrics "$(printf '%s' "$points" | jq -c '. as $points |
    def gauge($name; $unit; field): { name: $name, unit: $unit, gauge: { dataPoints: ($points | map({
      timeUnixNano: (now | floor | tostring + "000000000"), asInt: field,
      attributes: [{ key: "backup.destination", value: { stringValue: .dest } }] })) } };
    [gauge("backup.last_success.timestamp"; "s"; .time), gauge("backup.last_success.size"; "By"; .size)]')"
}

send_metrics() {
  jq -nc --argjson metrics "$1" --argjson resource "$(resource)" \
    '{ resourceMetrics: [{ resource: $resource, scopeMetrics: [{ scope: { name: "backup" }, metrics: $metrics }] }] }' \
    > "$tmp/metrics.json"
  post metrics "$tmp/metrics.json"
}

# Tells an outside service that all is well (observability: basic, OBS-BASIC-03). When this call stops
# coming, the service warns somebody.
heartbeat() { # heartbeat <BACKUP_PING_URL | DISK_PING_URL>
  is_monitored || return 0
  address=$(env_value "$1")
  [ -n "$address" ] || return 0
  # The address is a secret, so it goes through a file and never into the log.
  printf 'url = "%s"\n' "$address" > "$tmp/ping.conf"
  curl -s --fail --max-time 10 --retry 3 -o /dev/null -K "$tmp/ping.conf" ||
    log WARN "heartbeat not sent" detail "the service at $1 didn't answer"
}

# Nobody notices monitoring that sends nothing, so an address that is missing stops the container at its start.
check_monitoring() {
  # A Compose file from before this switch demands the addresses itself.
  [ -n "${MONITORING_OFF:-}" ] || return 0
  ! switched_off MONITORING_OFF || return 0
  missing=''
  if [ -n "${OTEL_EXPORTER_OTLP_PROTOCOL:-}" ]; then
    [ -n "${OTEL_EXPORTER_OTLP_ENDPOINT:-}" ] || missing="$missing OTEL_EXPORTER_OTLP_ENDPOINT"
    [ -n "${OTEL_EXPORTER_OTLP_HEADERS:-}" ] || missing="$missing OTEL_EXPORTER_OTLP_HEADERS"
  else
    [ -n "${BACKUP_PING_URL:-}" ] || missing="$missing BACKUP_PING_URL"
    [ "${DISK_WATCH:-no}" != yes ] || [ -n "${DISK_PING_URL:-}" ] || missing="$missing DISK_PING_URL"
  fi
  [ -z "$missing" ] || die "monitoring is misconfigured" detail "missing:$missing. Without monitoring: MONITORING_OFF=true"
}
