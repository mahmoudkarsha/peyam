# The project's Redis (DEP-DB-02, only with an ADR: DATA-MEM-01). The same image is the cache and the store.
FROM redis:8.12.2-alpine
RUN apk upgrade --no-cache
ENV MEMORY_SERVER=redis-server MEMORY_USER=redis
COPY --chmod=0755 start.sh /usr/local/bin/start
ENTRYPOINT ["start"]
CMD []
