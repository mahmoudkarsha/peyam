# What LiveKit and Egress talk through (ADR 0005). It isn't one of the project's Redis: their logins reach only keys that
# start with the name of an app, and LiveKit's keys don't. It keeps nothing: a restart ends only a recording that runs.
FROM redis:8.12.2-alpine
RUN apk upgrade --no-cache
COPY --chmod=0755 start.sh /project/start.sh
USER redis
ENTRYPOINT ["/project/start.sh"]
CMD []
