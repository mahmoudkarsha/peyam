# The project's gateway: Caddy with the project's Caddyfile in it, so a change to a route goes out like any release.
FROM caddy:2.11.9-alpine
# Security fixes published since the base image was built.
RUN apk upgrade --no-cache
COPY Caddyfile /etc/caddy/Caddyfile
