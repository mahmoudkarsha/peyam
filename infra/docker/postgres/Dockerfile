# The project's Postgres (DEP-DB-02): a pinned base image plus the first-start script.
# An extension that isn't in the stock image is built here (DEP-DB-02b) and named in DB_EXTENSIONS below.
FROM postgres:17.11-alpine
# Security fixes published since the base image was built.
RUN apk upgrade --no-cache && apk add --no-cache su-exec
# su-exec does gosu's job without gosu's old Go runtime, which fails the image scan (SEC-DEP-02).
# Two steps on purpose: the scanner only sees a file as gone when a layer of its own deletes it.
RUN rm /usr/local/bin/gosu
RUN ln -s /sbin/su-exec /usr/local/bin/gosu
# Extensions to create in every database, separated by spaces: "pg_trgm citext".
ENV DB_EXTENSIONS=""
COPY --chmod=0755 add-app.sh /usr/local/bin/add-app
COPY --chmod=0755 add-viewer.sh /usr/local/bin/add-viewer
COPY --chmod=0755 init.sh /docker-entrypoint-initdb.d/init.sh
