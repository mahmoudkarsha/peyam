# Messenger

Multi-tenant SaaS chat, voice and video for organizations.

- **Web app** (React, PWA) with chat, groups, channels, files, voice notes, replies, 1:1 voice/video calls, presence, read receipts and push notifications.
- **Admin consoles**: `/admin` for organization owners and admins, and `/platform` for the system admin.
- **Backend**: NestJS, MongoDB, Redis and S3-compatible storage. It is stateless and scales horizontally: run any number of `api` replicas plus `worker` replicas.
- **Languages**: Kurmanji, Arabic (RTL), Turkish and English.

```
apps/server      NestJS api + worker (Better Auth, Socket.IO, BullMQ)
apps/web         React + Vite PWA (chat, /admin, /platform)
packages/shared  zod schemas + Socket.IO event contract (TypeScript)
docs/api         openapi.json + asyncapi.json (contract for non-TS clients, e.g. Flutter)
deploy/          docker compose (dev infra, production), Caddy edge, coturn
```

## Quick start (development)

Requirements: Node 22+, Docker.

```bash
npm install
cp .env.example .env                       # set a random BETTER_AUTH_SECRET
docker compose -f deploy/docker-compose.dev.yml up -d   # Mongo (replica set), Redis, S3 (SeaweedFS), Mailpit
npm run build:shared

# create the platform (system) admin
npm run bootstrap-admin:dev -w @messenger/server -- --password 'Admin12345!'

# run (3 terminals)
npm run dev:server     # api on :3000
npm run dev:worker     # background jobs (email, push, call timeouts, presence sweep)
npm run dev:web        # web on http://localhost:5173 (proxies /api and /socket.io)
```

Sign in as `admin@example.com` at http://localhost:5173. Then:
1. Open **Platform admin → Organizations** and create an organization with an owner email.
2. The owner receives a "set your password" email. Read it in Mailpit at http://localhost:8025.
3. The owner invites members from **Organization admin → Invitations**.

## How it works

- **Tenancy.** Organizations share one database. Every document carries `orgId`, and every query and socket room is scoped by it. Users can belong to several organizations and switch between them.
- **Auth.** [Better Auth](https://www.better-auth.com) handles this with the organization, admin and bearer plugins.
  - Sign-up is disabled: the platform admin creates organizations, and members join by invitation.
  - The web app uses httpOnly cookies; mobile clients use bearer tokens.
  - Owners can enable the **single-device** policy: a new login signs out the user's other devices.
- **Realtime.** Socket.IO uses the Redis streams adapter, so events reach users on any replica.
  - Messages carry a per-conversation sequence number. Sends are idempotent, since each message has a client-generated `uid`.
  - Receipts are delivered/read watermarks per member.
- **Files.** Uploads stream through the API into S3 (nothing is written to local disk) and are checked by their magic bytes.
- **Calls.** 1:1 WebRTC with signaling state in Redis and TURN credentials from coturn.
- **Background work.** BullMQ workers send email and Web Push, and handle ring timeouts, presence sweeps and org purges.

## Tests

```bash
npm run lint && npm run typecheck
# end-to-end tests against 2 running api replicas (+ worker) and the dev infrastructure:
PORT=3001 npm run dev:server &   # second replica
npm run test:e2e -w @messenger/server
```

## API contract

`docs/api/openapi.json` (REST) and `docs/api/asyncapi.json` (Socket.IO events) are generated:

```bash
npm run api-docs -w @messenger/server
```

In development, Swagger UI is available at http://localhost:3000/api/docs.

## Deployment

See [deploy/README.md](deploy/README.md). It covers Docker Compose with automatic HTTPS (Caddy), scaling replicas, TURN, and backups.
