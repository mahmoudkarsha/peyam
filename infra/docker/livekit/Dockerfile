# The media server for group calls and recorded calls (ADR 0005): LiveKit with a script that writes its settings.
FROM livekit/livekit-server:v1.14.1
# Security fixes published since the base image was built (SEC-DEP-02).
RUN apk upgrade --no-cache
COPY --chmod=0755 start.sh /project/start.sh
USER nobody
ENTRYPOINT ["/project/start.sh"]
CMD []
