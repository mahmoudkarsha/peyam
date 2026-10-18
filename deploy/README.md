# Deploying Messenger

The production stack runs on Docker Compose (`deploy/docker-compose.prod.yml`):

| Service | Role | Scales |
|---|---|---|
| `edge` | Caddy: automatic HTTPS, serves the web app, load-balances `/api` and `/socket.io` across api replicas (sticky cookie for Socket.IO polling) | 1 |
| `api` | NestJS REST + Better Auth + Socket.IO gateway (stateless) | N (`API_REPLICAS` or `--scale api=N`) |
| `worker` | BullMQ consumers: email, Web Push, call ring timeouts, presence sweep, org purge, recording finalize/notices/retention | M |
| `mongo` | MongoDB replica set (single node by default) | see HA below |
| `redis` | Socket.IO adapter, presence, rate limits, session cache, queues | 1 (or managed Redis) |
| `s3` | SeaweedFS S3 gateway for files (replace with AWS S3 / R2 by setting `S3_ENDPOINT`) | — |
| `coturn` | TURN relay for calls across NATs (profile `turn`, host networking); also handed to SFU clients by LiveKit | separate host is fine |
| `livekit` | LiveKit SFU (profile `sfu`): group calls, recorded calls, moderation, screen sharing | separate hosts (multi-node through Redis) |
| `egress` | LiveKit Egress (profile `recording`): records calls to S3 | by CPU (2-4 cores per concurrent recording) |

## 1. Prepare the server

- A Linux host with Docker Engine 24+ and the compose plugin.
- DNS: an `A`/`AAAA` record for your domain pointing to the host.
- Firewall:
  - for the web app: 80/tcp, 443/tcp and 443/udp
  - for TURN: 3478/tcp+udp, 5349/tcp and 49160–49200/udp
  - for the SFU (LiveKit): 7881/tcp and 7882/udp (signaling goes through Caddy on 443)

## 2. Configure

```bash
cp deploy/.env.example deploy/.env
# edit: APP_DOMAIN, APP_URL, every secret (openssl rand -base64 48), SMTP_*, PUBLIC_IP
npx web-push generate-vapid-keys   # put the keys into VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
```

Every variable is documented in `deploy/.env.example`. All `api` and `worker` replicas receive the same values. In particular, `BETTER_AUTH_SECRET` must be identical across replicas, or sessions break.

## 3. Start

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env --profile turn up -d coturn

# create the platform admin (emails a set-password link to PLATFORM_ADMIN_EMAIL)
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env run --rm api node dist/scripts/bootstrap-admin.js
```

Open `https://<APP_DOMAIN>`, set the admin password from the email, and create the first organization under **Platform admin**.

Prebuilt images: CI pushes `ghcr.io/<owner>/<repo>/server` and `.../edge` on every push to `main`. Set `REGISTRY` and `TAG` in `.env` and run `pull` instead of `--build`.

## Group calls, screen sharing and recording (LiveKit)

1:1 calls work peer-to-peer (with coturn) out of the box. Group calls, every call of an org
that records calls, and server-side moderation go through the LiveKit SFU:

```bash
# deploy/.env: LIVEKIT_URL=http://livekit:7880, LIVEKIT_PUBLIC_URL=wss://<APP_DOMAIN>,
#              LIVEKIT_API_KEY / LIVEKIT_API_SECRET (docker run --rm livekit/livekit-server:v1.13.7 generate-keys)
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env --profile sfu --profile turn up -d livekit coturn
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d api worker   # pick up the env
```

- **Signaling** (`wss://<APP_DOMAIN>/rtc`) is proxied by Caddy to `livekit:7880`. Caddy's CSP `connect-src` includes `RTC_CONNECT_SRC` (default `wss://<APP_DOMAIN>`); set it if LiveKit runs on another host (e.g. `wss://rtc.example.com`, then point `LIVEKIT_PUBLIC_URL` there too).
- **Media** uses one UDP port (`7882/udp`, UDP mux) plus `7881/tcp` as fallback. LiveKit advertises `PUBLIC_IP` (or discovers it with STUN). Clients behind strict firewalls fall back to the coturn TURN service (LiveKit hands out credentials from the same `TURN_SECRET`), so run the `turn` profile too.
- **Webhooks:** LiveKit posts room/participant/track/egress events to `http://api:3000/api/calls/livekit/webhook`, signed with the API key. Any api replica can handle them.
- **Redis:** LiveKit and Egress use DB 1 of the stack's Redis for routing (multi-node).
- **Separate hosts:** run `livekit-server` on hosts with public UDP, all pointing at the same Redis and keys, with `webhook.urls` reaching the api (through Caddy, `https://<APP_DOMAIN>/api/calls/livekit/webhook`). Set `LIVEKIT_URL` to one node's (or a load balancer's) HTTP API and `LIVEKIT_PUBLIC_URL` to the public signaling URL.
- **Sizing:** an SFU node forwards media without decoding; budget about 1 vCPU per ~100 forwarded video tracks and measure with `lk load-test` (see `deploy/loadtest/`).

### Recording

When an org owner turns on **Record calls**, every call in that org goes through the SFU and is recorded by Egress (one mixed mp4, speaker layout) straight into `S3_BUCKET` under `orgs/<orgId>/recordings/<yyyy>/<mm>/<callId>.mp4`. Only the org owner (`/admin` → Recordings) and the platform admin can play recordings; every access is logged and shown to the owner.

```bash
# deploy/.env: EGRESS_ENABLED=true (owners can't enable recording without it: RECORDING_UNAVAILABLE)
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env --profile sfu --profile recording up -d livekit egress
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d api worker
```

- Egress runs a headless Chrome per recording: plan **2-4 CPU cores per concurrent recording** (`EGRESS_CPUS` limits the container). Scale it on separate hosts (same Redis and keys) before enabling recording for a large org.
- Egress uploads with `EGRESS_S3_*` (defaults to `S3_*`). With a provider that supports it, give Egress a key limited to the `orgs/*/recordings/` prefix.
- Egress must reach LiveKit's media ports: on one host this works through the public IP (hairpin NAT); if your provider blocks hairpin traffic, run Egress on another host.
- Retention: owners can set `recordingRetentionDays`; a daily worker job deletes older recordings.

### Local development

`deploy/docker-compose.dev.yml` runs `livekit` in `--dev` mode (keys `devkey`/`secret`, config in `deploy/livekit/livekit.dev.yaml`, webhooks to the api on `host.docker.internal:3000`). Egress is opt-in: `--profile recording up -d egress`, with `EGRESS_ENABLED=true` and `EGRESS_S3_ENDPOINT=http://s3:8333` in `.env`. LiveKit advertises its container IP (for Egress) and a loopback candidate (for browsers on this machine), so recording works locally without extra settings. To test with phones on your LAN, add `'--node-ip', '<LAN IP>'` to the `livekit` command; on Docker Desktop, Egress can't reach that address, so local recording stops working while it is set.

## 4. Scale

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --scale api=4 --scale worker=2
```

Replicas share no memory. Delivery across nodes goes through Redis, files through S3, and background jobs through BullMQ. Caddy discovers new api replicas through Docker DNS within 5 seconds and only routes to replicas whose `/api/health/ready` (Mongo, Redis and S3 reachable) is green.

The same images run unchanged on Docker Swarm or Kubernetes:
- Point the load balancer at the api service with cookie affinity.
- Use `/api/health/live` for liveness and `/api/health/ready` for readiness.

### Local multi-replica test

```bash
SITE_ADDRESS=http://localhost:8080 API_REPLICAS=2 docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
# with "ports: 8080:8080" on edge, or keep 80 and use SITE_ADDRESS=http://localhost
```

## High availability

- **MongoDB:** run a 3-member replica set (or MongoDB Atlas) and set `MONGO_URI` in the `x-app-env` block. All indexes start with `orgId`, so the data is ready for sharding by `orgId`.
- **Redis:** use a managed Redis or Sentinel. The Socket.IO streams adapter also supports Redis Cluster.
- **Storage:** use a managed S3 bucket with versioning.
- **TURN:** run coturn on one or more separate hosts, and point `TURN_URLS` and `STUN_URLS` at them.

## Backups

Mongo: run a nightly dump and keep the archives off-host.

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec -T mongo \
  sh -c 'mongodump -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip' \
  > backup-$(date +%F).archive.gz
# restore
docker compose ... exec -T mongo sh -c 'mongorestore -u ... -p ... --authenticationDatabase admin --archive --gzip --drop' < backup.archive.gz
```

Files: back up the bucket, for example with `rclone sync` or `aws s3 sync` against `S3_ENDPOINT`, or enable bucket replication at your provider. Redis contains only transient data (presence, queues, caches); AOF is enabled so queued jobs survive restarts.

## Operations

- **Logs** are structured JSON on stdout, rotated by Docker (20 MB × 5). Request ids appear as `req.id`, and cookies and authorization headers are redacted.
- **Health:** `GET /api/health/live` and `GET /api/health/ready`.
- **Graceful shutdown:** on SIGTERM, api replicas stop accepting connections and sockets reconnect to other replicas. `stop_grace_period` is 20 s.
- **Upgrades:** `docker compose ... pull && docker compose ... up -d` replaces replicas one by one. Socket.IO clients reconnect and sync automatically.
- **Load testing:** see `deploy/loadtest/` (k6 script) to size the number of replicas.
