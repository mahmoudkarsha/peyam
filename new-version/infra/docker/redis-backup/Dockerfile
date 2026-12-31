# Build context: infra/docker (backup/ is shared with the other *-backup images).
# The same version as infra/docker/redis/Dockerfile: an older one can't read the backups of a newer one.
FROM redis:8.12.2-alpine
RUN apk upgrade --no-cache && apk add --no-cache curl jq rclone supercronic
COPY --chmod=0755 backup/backup.sh /usr/local/bin/backup
COPY backup/ redis-backup/source.sh /usr/local/lib/backup/
ENV BACKUP_NAME=redis-store
ENTRYPOINT ["backup"]
