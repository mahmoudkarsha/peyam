# The relay for calls between two people (ADR 0005): coturn with the project's settings in it.
FROM coturn/coturn:4.19.2-r0-alpine
USER root
# Security fixes published since the base image was built (SEC-DEP-02).
RUN apk upgrade --no-cache
# The program carries the right to use ports below 1024. It needs none of them, and with that right it doesn't start in a
# container without privileges (cap_drop: ALL). A copy doesn't have it.
RUN cp /usr/bin/turnserver /tmp/turnserver && mv /tmp/turnserver /usr/bin/turnserver
COPY turnserver.conf /project/turnserver.conf
COPY --chmod=0755 start.sh /project/start.sh
USER nobody:nogroup
ENTRYPOINT ["/project/start.sh"]
CMD []
