# syntax=docker/dockerfile:1
# The image of operations-console (DEP-IMG-01). scripts/build.sh builds it, and it can copy from the whole repo.

FROM node:24.24.0-alpine AS build
# Uses the pnpm version of "packageManager" in package.json.
# Downloads are kept in a cache on the computer that builds (--mount), so the next build needs only what is new. The setting
# has two names: pnpm 10 reads the first one, and pnpm 11 the second.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    npm_config_store_dir=/pnpm-store pnpm_config_store_dir=/pnpm-store
RUN corepack enable
WORKDIR /repo
# Downloads the packages. This step is only done again when the lockfile changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* .pnpmfile.cjs* ./
RUN --mount=type=cache,target=/pnpm-store pnpm fetch
COPY . .
# Git's hooks are for developers, and there is no Git in here.
RUN npm pkg delete scripts.prepare
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --prefer-offline --filter "{./apps/operations-console}..."
RUN pnpm --filter "{./apps/operations-console}..." build
# Source maps for GlitchTip: every script and its map get the same ID (OBS-FE-05). No server is contacted here.
RUN cd "./apps/operations-console" && SENTRY_URL=http://localhost pnpm exec glitchtip-cli sourcemaps inject ./dist

# What the CI uploads: docker build --target sourcemaps
FROM scratch AS sourcemaps
COPY --from=build /repo/apps/operations-console/dist /

# What visitors get has no maps.
FROM build AS site
RUN find "./apps/operations-console/dist" -name '*.map' -delete

# Caddy 2.11.9, built again with a newer Go and two newer libraries: the official image still has known vulnerabilities (HIGH), and
# strangers can reach some of them. Remove this stage and its two lines below when scripts/scan.sh images accepts a newer official
# image. The stage is the same in every Dockerfile with Caddy, so Docker builds it once: change all five together.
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
COPY apps/operations-console/Caddyfile /etc/caddy/Caddyfile
COPY --from=site /repo/apps/operations-console/dist /srv
USER nobody
EXPOSE 8080
