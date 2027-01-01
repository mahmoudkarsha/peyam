# Where backups go: the folder /backups ("local"), or an rclone remote, always encrypted.
#
#   switched_off <variable>         is this switch "true"?
#   without_remotes                 leaves only the local folder, when REMOTE_BACKUP_OFF=true (DEP-BAK-11)
#   prepare <destination>           checks its settings; a remote gets an encrypted layer
#   root_of <destination>           the folder of this backup there
#   list_folder <folder> <options>  the names in it, newest first

env_value() { eval "printf '%s' \"\${$1:-}\""; }
upper() { printf '%s' "$1" | tr 'a-z' 'A-Z'; }

# Anything but true and false is a mistake that would otherwise go unnoticed.
switched_off() {
  case "$(env_value "$1")" in
    true) return 0 ;;
    '' | false) return 1 ;;
    *) die "backup is misconfigured" detail "$1 is true or false" ;;
  esac
}

without_remotes() {
  case " $destinations " in
    *" local "*) destinations=' local' ;;
    *) die "backup is misconfigured" detail "REMOTE_BACKUP_OFF is true, and there is no local destination either" ;;
  esac
}

check_name() {
  case "$1" in '' | *[!a-z0-9]*) die "backup is misconfigured" detail "'$1' is not a destination name (a-z, 0-9)" ;; esac
}

# Checks a destination's settings and, for a remote, adds the encrypted layer "<name>enc:".
prepare() {
  check_name "$1"
  if [ "$1" = local ]; then
    [ -d /backups ] || die "backup is misconfigured" detail "destination local needs a volume at /backups"
    return 0
  fi
  up=$(upper "$1")
  needed="RCLONE_CONFIG_${up}_TYPE BACKUP_${up}_PATH BACKUP_ENCRYPTION_PASSWORD"
  if [ "$(env_value "RCLONE_CONFIG_${up}_TYPE")" = s3 ]; then
    needed="$needed RCLONE_CONFIG_${up}_ENDPOINT RCLONE_CONFIG_${up}_ACCESS_KEY_ID RCLONE_CONFIG_${up}_SECRET_ACCESS_KEY"
  fi
  for var in $needed; do
    [ -n "$(env_value "$var")" ] ||
      die "backup is misconfigured" detail "destination $1 needs $var. Without a copy outside this server: REMOTE_BACKUP_OFF=true"
  done
  secret=$(printf '%s' "$BACKUP_ENCRYPTION_PASSWORD" | rclone obscure -)
  export "RCLONE_CONFIG_${up}ENC_TYPE=crypt" \
    "RCLONE_CONFIG_${up}ENC_REMOTE=$1:$(env_value "BACKUP_${up}_PATH")" \
    "RCLONE_CONFIG_${up}ENC_PASSWORD=$secret" \
    "RCLONE_CONFIG_${up}ENC_FILENAME_ENCRYPTION=off" \
    "RCLONE_CONFIG_${up}ENC_DIRECTORY_NAME_ENCRYPTION=false"
}

root_of() { if [ "$1" = local ]; then echo "/backups/$NAME"; else echo "$1enc:$NAME"; fi; }

# Names in a folder, newest first; nothing when the folder doesn't exist yet.
list_folder() {
  status=0
  rclone lsf "$1" $2 > "$tmp/list" 2> "$tmp/list.err" || status=$?
  case "$status" in
    0) sort -r "$tmp/list" ;;
    3) ;;
    *) cat "$tmp/list.err" >&2; return 1 ;;
  esac
}
