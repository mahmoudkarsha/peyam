# Build context: infra/docker (backup/ is shared with the other *-backup images).
FROM alpine:3.25.1
RUN apk upgrade --no-cache && apk add --no-cache curl jq rclone supercronic
COPY --chmod=0755 backup/backup.sh /usr/local/bin/backup
COPY backup/ files-backup/source.sh /usr/local/lib/backup/
ENV BACKUP_NAME=files
ENTRYPOINT ["backup"]
