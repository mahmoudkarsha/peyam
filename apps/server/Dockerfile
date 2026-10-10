# syntax=docker/dockerfile:1.7
# Build from the repo root:  docker build -f apps/server/Dockerfile -t messenger-server .
# One image, two roles:  api (default CMD)  |  worker (`node dist/worker.js`)

FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
RUN npm ci --workspace @messenger/shared --workspace @messenger/server --include-workspace-root=false
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN npm run build -w @messenger/shared && npm run build -w @messenger/server

FROM node:22-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
RUN npm ci --omit=dev --workspace @messenger/shared --workspace @messenger/server --include-workspace-root=false \
  && npm cache clean --force

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /repo
RUN apk add --no-cache tini
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/package.json ./
COPY --from=build /repo/packages/shared/package.json packages/shared/
COPY --from=build /repo/packages/shared/dist packages/shared/dist
COPY --from=build /repo/apps/server/package.json apps/server/
COPY --from=build /repo/apps/server/dist apps/server/dist
WORKDIR /repo/apps/server
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/health/live || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
