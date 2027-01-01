# Build context: infra/docker (backup/ is shared with the other *-backup images).
FROM alpine:3.25.1
# postgresql17-client: the same major version as infra/docker/postgres/Dockerfile (DEP-BAK-04).
RUN apk upgrade --no-cache && apk add --no-cache curl jq postgresql17-client rclone supercronic
COPY --chmod=0755 backup/backup.sh /usr/local/bin/backup
COPY backup/ postgres-backup/source.sh /usr/local/lib/backup/
ENV BACKUP_NAME=postgres
ENTRYPOINT ["backup"]
