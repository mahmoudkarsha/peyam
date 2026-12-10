# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

**Messenger** is a multi-tenant SaaS chat, voice and video system for organizations. It was rebuilt in Oct 2026 from an abandoned Electron/Express prototype; that legacy code is deleted but remains in git history before commit `16d3b61`. `Plan.md` records the decisions and roadmap.

npm workspaces monorepo:

| Path | What |
|---|---|
| `apps/server` | NestJS 12 (ESM, TypeScript). One codebase, two processes: `api` (`src/main.ts`: REST + Better Auth + Socket.IO gateway) and `worker` (`src/worker.ts`: BullMQ consumers) |
| `apps/web` | React 19 + Vite 8 PWA (react-router 8, zustand, TanStack Query, Dexie cache, i18next). Contains the chat app, `/admin` (org owners/admins) and `/platform` (system admin) |
| `packages/shared` | zod schemas, enums and the Socket.IO event contract shared by server and web. **Build it (`npm run build:shared`) after changing it** |
| `docs/api` | Generated `openapi.json` and `asyncapi.json`: the contract for non-TS clients (a Flutter mobile app is planned) |
| `deploy/` | `docker-compose.dev.yml` (dev infra), `docker-compose.prod.yml`, `edge/` (Caddy + web build), `coturn/`, `loadtest/` |

## Commands

```bash
npm install && npm run build:shared
cp .env.example .env                                     # dev config (repo root)
docker compose -f deploy/docker-compose.dev.yml up -d    # Mongo rs0, Redis, SeaweedFS S3 (:8333), Mailpit (:8025)
npm run bootstrap-admin:dev -w @messenger/server -- --password 'Admin12345!'   # platform admin admin@example.com
npm run dev:server      # api :3000 (SWC via @swc-node/register; tsx is NOT used: Nest DI needs decorator metadata)
npm run dev:worker
npm run dev:web         # :5173, proxies /api and /socket.io to :3000 (same-origin cookies)

npm run lint && npm run typecheck
npm run test:e2e -w @messenger/server   # vitest; needs infra + api on :3000 AND :3001 (2 replicas) + worker
npm run test:e2e -w @messenger/web      # Playwright; needs the above + vite. PW_CHANNEL=chrome to use installed Chrome
npm run api-docs -w @messenger/server   # regenerate docs/api (CI fails if stale)
```

On this Windows machine, `docker compose up` sometimes hangs at "Starting". Running `docker start <container>` individually works.

## Architecture rules (do not break)

1. **Tenancy.** Every app document has `orgId`; every query and socket room is scoped by it.
   - Identity (`userId`, `orgId`) comes **only** from the authenticated session: `@Org()` / `OrgContext` over HTTP, `socket.data` on sockets. Never take it from a request or socket payload.
2. **Horizontal scaling.** The backend is stateless; run N `api` and M `worker` replicas.
   - No correctness-relevant in-process state.
   - Shared state goes in Redis: presence ZSETs, call state, rate limits, the Better Auth session cache, BullMQ.
   - Cross-node emits go through `RealtimeService` (Redis streams emitter) to **rooms** (`rooms.*` in shared), never to stored socket references. The emitter and the adapter must use the same stream (`SOCKET_STREAM`).
   - Files go to S3 through `StorageService` (streamed; never local disk).
   - Scheduled and background work runs as BullMQ jobs in the worker (never `@nestjs/schedule` on api).
   - Writes are idempotent: messages are unique on `(orgId, uid)`.
3. **Auth** is Better Auth (`src/auth/auth.factory.ts`) with the `organization`, `admin` and `bearer` plugins, mounted at `/api/auth` via `@thallesp/nestjs-better-auth`.
   - Its global guard protects every route; mark public routes `@AllowAnonymous()`.
   - `ChatGateway` is `@AllowAnonymous()` on purpose: the guard reads only handshake headers, so it would reject every event from mobile (bearer token in the Socket.IO `auth`). Sockets are authenticated once by the handshake middleware in `afterInit`.
   - Sign-up is disabled. New users exist only via platform-created orgs (`POST /api/platform/orgs`) or invitation links (`/api/invitations/:token/*`, random tokens, hashed in Mongo).
   - Session hooks live in `auth.hooks.ts` (`@DatabaseHook` provider): default active org, the per-org single-device policy, and socket disconnect on revoke.
   - Better Auth collections (`user`, `session`, `member`, `organization`, `invitation`, …) store ids as ObjectId. Read them via `AuthDbService` (use `oid()`), and write them through `auth.api` / `$context.internalAdapter`.
4. **Messages** use a per-conversation `seq` (atomic `$inc` on the conversation).
   - Receipts are member watermarks (`deliveredSeq`, `readSeq`), not per-message rows.
   - History: `GET /conversations/:id/messages?beforeSeq=` pages backwards; `?updatedSince=` is the incremental sync after reconnect.
5. **Validation.** Use zod schemas from `@messenger/shared` with `ZBody`, `ZQuery` and `ApiZod*` (`src/common/zod.ts`). Annotate params as `z.infer<typeof X>` and never with a bare `X`: under SWC, a type with the same name as its schema breaks Swagger metadata.
6. **Socket events** are defined in `packages/shared/src/events.ts`.
   - Gateway handlers validate with zod and return `{ ok, data | error, code }` acks.
   - Hot-path membership checks use `socket.rooms`.
   - When an event changes, update `export-api-docs.ts` (the AsyncAPI payloads) if needed and regenerate `docs/api`.

## Web conventions

- All strings go through `t()`. `src/locales/en.json` is the source; keep `ku.json` (Kurmanji, **Latin script**, informal "tu"), `ar.json` (RTL, 6 plural forms) and `tr.json` complete.
  - The dayjs "ku" locale is the custom Kurmanji one in `src/lib/dayjs-kmr.ts`; dayjs's own "ku" is Sorani.
- UI is **Tailwind CSS v4 + shadcn/ui** (Radix, `components.json`, style `radix-nova`, RTL on). Theme tokens (light and `.dark`) live in `src/styles/app.css`; there is no other stylesheet.
  - `src/components/ui/*` are shadcn components: add more with `npx shadcn@latest add <name>` (from `apps/web`). Keep their visible strings going through i18n (`i18n.t`).
  - App-level building blocks are in `src/components/app/` (`UserAvatar`, `AppDialog`/`ConfirmDialog`, `ConsoleShell` for /admin and /platform, `AppProviders`, `useDir`). Icons are `lucide-react`; toasts are sonner via `toast()` in `stores/toasts.ts`.
  - Use logical utilities (`ms-*`, `pe-*`, `start-*`, `text-start`, `rtl:` variants) so RTL works; mirror directional icons with `rtl:-scale-x-100`. Flip a Sheet or Sidebar `side` with `useDir()`.
  - Dark mode is the `.dark` class on `<html>`, set by `lib/theme.ts` (system / light / dark).
  - e2e tests select by `data-testid` / `data-action` / roles, never by Tailwind classes.
- Voice notes: `features/chat/voice/` (hold-to-record gestures, live waveform, pause and preview, waveform playback computed in the browser).
- zustand v5: selectors that build new arrays or objects must use `useShallow`.
- eslint-plugin-react-hooks v7 (React Compiler rules) is on: no `setState` in effect bodies, and no impure calls during render.
- Never use `innerHTML`. Render user text as React text (`linkify` in `features/chat/helpers.tsx`).
- `stores/chat.ts` is the realtime data store; Dexie (`lib/db.ts`, one database per user) is only a cache and outbox. The server is the source of truth.

## Deployment

See `deploy/README.md`. In short:
- Images: `apps/server/Dockerfile` (api/worker) and `deploy/edge/Dockerfile` (Caddy + web).
- Caddy load-balances `api` replicas through Docker DNS with cookie affinity and health checks on `/api/health/ready`.
- Config is all env (`deploy/.env.example`), identical across replicas.
