# syntax=docker/dockerfile:1
# The image of api (DEP-IMG-01). scripts/build.sh builds it, and it can copy from the whole repo.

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
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --prefer-offline --filter "{./apps/api}..."
RUN pnpm --filter "{./apps/api}..." build
# Only the packages that run in production, with the repo's own packages among them, in the versions of the lockfile. pnpm
# wants a setting for that, which would make daily work slower, so only this image has it. Never use --legacy: it ignores the
# lockfile and takes the newest versions.
RUN --mount=type=cache,target=/pnpm-store \
    sed -i 's/^settings:$/settings:\n  injectWorkspacePackages: true/' pnpm-lock.yaml && \
    pnpm --filter "./apps/api" --config.inject-workspace-packages=true deploy --prod /app

FROM node:24.24.0-alpine
# Security fixes published since the base image was built. The package managers of the base image are never used here, and
# npm brings faults of its own that only a new base image would fix.
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
              /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /repo/apps/api/migrations ./migrations
COPY --from=build /repo/apps/api/dist ./dist
USER node
EXPOSE 3000
# With --import, and not --require: the code is ES modules, and the traces start before the first of them is loaded.
CMD ["node", "--enable-source-maps", "--import", "./dist/instrumentation.js", "dist/main.js"]
