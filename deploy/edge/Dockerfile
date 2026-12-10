# syntax=docker/dockerfile:1.7
# Edge = Caddy (TLS, load balancer, static web app).
# Build from the repo root:  docker build -f deploy/edge/Dockerfile -t peyam-edge .

FROM node:22-alpine AS web
WORKDIR /repo
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @peyam/shared --workspace @peyam/web --include-workspace-root=false
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN npm run build -w @peyam/shared && npm run build -w @peyam/web

FROM caddy:2-alpine
COPY deploy/edge/Caddyfile /etc/caddy/Caddyfile
COPY --from=web /repo/apps/web/dist /srv/web
