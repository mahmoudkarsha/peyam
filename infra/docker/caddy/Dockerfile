# The project's gateway: Caddy with the project's Caddyfile in it, so a change to a route goes out like any release.
# Caddy 2.11.9, built again with a newer Go and two newer libraries: the official image still has known vulnerabilities (HIGH), and
# strangers can reach some of them. Remove this stage and its two lines below when scripts/scan.sh images accepts a newer official
# image. The stage is the same in every Dockerfile with Caddy, so Docker builds it once: change all three together.
FROM caddy:2.11.9-builder-alpine AS xcaddy
FROM golang:1.27.5-alpine AS caddy
COPY --from=xcaddy /usr/bin/xcaddy /usr/bin/xcaddy
RUN CGO_ENABLED=0 xcaddy build v2.11.9 --output /caddy \
  --replace golang.org/x/net=golang.org/x/net@v0.64.0 \
  --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2

FROM caddy:2.11.9-alpine
# Security fixes published since the base image was built.
RUN apk upgrade --no-cache
COPY --from=caddy /caddy /usr/bin/caddy
# As in the official image: Caddy may use the ports 80 and 443 without being root. Only "p": with "ep" it doesn't start in a
# container without privileges (cap_drop: ALL).
RUN setcap cap_net_bind_service=+p /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
