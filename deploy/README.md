# Deploying Messenger

The production stack runs on Docker Compose (`deploy/docker-compose.prod.yml`):

| Service | Role | Scales |
|---|---|---|
| `edge` | Caddy: automatic HTTPS, serves the web app, load-balances `/api` and `/socket.io` across api replicas (sticky cookie for Socket.IO polling) | 1 |
| `api` | NestJS REST + Better Auth + Socket.IO gateway (stateless) | N (`API_REPLICAS` or `--scale api=N`) |
| `worker` | BullMQ consumers: email, Web Push, call ring timeouts, presence sweep, org purge | M |
| `mongo` | MongoDB replica set (single node by default) | see HA below |
| `redis` | Socket.IO adapter, presence, rate limits, session cache, queues | 1 (or managed Redis) |
| `s3` | SeaweedFS S3 gateway for files (replace with AWS S3 / R2 by setting `S3_ENDPOINT`) | — |
| `coturn` | TURN relay for calls across NATs (profile `turn`, host networking) | separate host is fine |

## 1. Prepare the server

- A Linux host with Docker Engine 24+ and the compose plugin.
- DNS: an `A`/`AAAA` record for your domain pointing to the host.
- Firewall:
  - for the web app: 80/tcp, 443/tcp and 443/udp
  - for TURN: 3478/tcp+udp, 5349/tcp and 49160–49200/udp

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
