# infra

Locally, everything runs from `infra/docker/`. On a server, Coolify runs `infra/coolify/compose.yml` from the images that were pushed.

## Layout

```
infra/
├── docker/
│   ├── compose.dev.yml             what the apps need on this computer: scripts/dev-up.sh
│   ├── compose.yml                 the whole project on this computer: scripts/up.sh
│   ├── compose.calls.yml           + the media server for group calls: scripts/up.sh calls
│   ├── compose.relay.yml           + the relay for calls between two people: scripts/up.sh relay
│   ├── compose.recording.yml       + recording, which needs calls too: scripts/up.sh calls recording
│   ├── compose.e2e.yml             + what the browser tests change: scripts/e2e.sh calls e2e
│   ├── compose.observability.yml   + logs, traces and metrics: scripts/up.sh observability
│   ├── caddy/                      the gateway
│   ├── postgres/                   PostgreSQL and its logins
│   ├── redis/                      Redis with one login for each app
│   ├── seaweedfs/                  the file storage, and the login that can only write recordings
│   ├── livekit/                    the media server
│   ├── livekit-redis/              what the media server and Egress talk through
│   ├── coturn/                     the relay
│   ├── postgres-backup/ redis-backup/ files-backup/
│   └── backup/                     what the backups share
└── coolify/
    └── compose.yml                 everything on a server
```

ClamAV, the mail catcher and LiveKit Egress are the images of their makers. Their settings are in the Compose files.

## Local development

```sh
scripts/dev-up.sh
scripts/dev-down.sh
```

| Service             | Address                                 |
| ------------------- | --------------------------------------- |
| PostgreSQL          | `127.0.0.1:5432`                        |
| Redis for the cache | `127.0.0.1:6379`                        |
| Redis for jobs      | `127.0.0.1:6479`                        |
| Files (S3)          | [127.0.0.1:8333](http://127.0.0.1:8333) |
| Emails              | [127.0.0.1:8025](http://127.0.0.1:8025) |
| Database viewer     | [127.0.0.1:8120](http://127.0.0.1:8120) |
| Redis viewer        | [127.0.0.1:8121](http://127.0.0.1:8121) |

With `COMPOSE_PROFILES` in `.env` also the media server (`127.0.0.1:7880`, media on 7881 and 7882) and the relay (`127.0.0.1:3478`).

The local stacks are called `peyam-v2` and `peyam-v2-dev`. `peyam-dev` belongs to the old version of this project, and `scripts/dev-down.sh` would take it down.

## Full stack

```sh
scripts/build.sh
scripts/up.sh
scripts/down.sh
```

First the databases start. `migrate` then brings PostgreSQL up to date and `storage-init` makes the bucket, and both stop. After them come the apps. One image, `api`, runs four times: as `migrate`, `api`, `api-realtime` and `api-worker`. Only `api-worker` does the jobs (`RUNS_RECEIVERS`). Caddy sends the live connection (`/v1/live`) of the API's address to `api-realtime`, as a WebSocket or as normal requests.

| App                | Address                                                          |
| ------------------ | ---------------------------------------------------------------- |
| API                | [localhost:8101](http://localhost:8101)                          |
| Web                | [localhost:8102](http://localhost:8102)                          |
| Operations console | [localhost:8103](http://localhost:8103), and its part of the API |
| Files              | [localhost:8100](http://localhost:8100)                          |
| Joining a call     | `localhost:8104`, only with `scripts/up.sh calls`                |
| Emails             | [localhost:8125](http://localhost:8125)                          |

For the browser tests, `scripts/up.sh calls e2e` starts the same images without ClamAV, and with a stand-in for the recorder ([e2e/README.md](../e2e/README.md)).

ClamAV gets its signatures first. Until then it isn't healthy, for up to ten minutes the first time, and uploaded files wait.

## Networks

Each container is only in the networks it needs, so that who breaks into one of them doesn't stand beside the database.

```mermaid
flowchart LR
  subgraph websites
    web
    console["operations-console"]
  end
  subgraph default
    api["api, api-realtime, api-worker"]
    data[("postgres, redis-store, redis-cache, seaweedfs")]
    backups["migrate and the backups"]
  end
  subgraph scan["virus-scan"]
    clamav
  end
  subgraph calls
    livekit
  end
  subgraph recording
    egress
    livekit-redis
  end
  subgraph relay
    coturn
  end
  caddy["caddy, the only way in"] --> web & console & api & data
  caddy --> livekit
  api --> data
  backups --> data
  api --> clamav
  api --> livekit
  livekit --> livekit-redis
  egress --> livekit-redis & livekit & data
```

- `caddy` is in `default`, `websites` and `calls`, because it passes requests on to all three. Of `default` it needs the API and the storage, and reaches the databases too.
- The API is in `default`, `virus-scan` and `calls`. ClamAV needs the internet for its signatures, so `virus-scan` isn't closed to the outside.
- `seaweedfs` is in `default` and `recording`: `egress` writes there, and reaches no database. Its key only writes below `recordings/`: it can't read, list or delete. It could write over a recording whose name it knows.
- The API, the websites, the media server, the relay and Egress run without any right of the system (`cap_drop: [ALL]`, `no-new-privileges`).

**On a server with Coolify this holds only in part.** Coolify puts every service of a Compose file into one more network, which all of them share ([ACCESS-05](../docs/guide/choices/access/index.md#access-05-an-app-that-opens-what-strangers-send)). There the passwords of the databases and the missing rights protect, not the networks. That Coolify does so was read, not tried.

## Servers

The new version isn't on a server yet. Before it goes there, this section gets the environments, the address of the server, the domains, and who has the secrets.

Coolify takes `infra/coolify/compose.yml` and gives each address to `caddy`. It ends TLS, so the `…_HOST` variables start with `http://` and the `…_ORIGIN` ones with `https://`.

### Ports that are open to the internet

| Port             | For                      | Why it can't be closed                                                                      | With    |
| ---------------- | ------------------------ | ------------------------------------------------------------------------------------------- | ------- |
| 80, 443 TCP      | Coolify's proxy, `caddy` | Everything else: pages, API, files, joining a call                                          | always  |
| 7882 UDP         | `livekit`                | Sound and picture of group calls. No web server passes UDP on                               | `calls` |
| 7881 TCP         | `livekit`                | The same, for networks that block UDP                                                       | `calls` |
| 3478 UDP and TCP | `coturn`                 | Asking for the relay, with a login of the API that is valid for two minutes                 | `relay` |
| 49160–49239 UDP  | `coturn`                 | What the relay passes on: one port for each connection, about twenty calls at the same time | `relay` |

- **These ports pass UFW.** Docker opens published ports past it. That is wanted here, and the reason why nothing else may publish one. The firewall of the server's provider comes before Docker: there they have to be opened by hand, UDP and TCP one by one.
- **Everything else is closed**: the media server's own address (7880, which can also make rooms and start recordings), the databases, the storage, and the API without the gateway.
- `guide check` reports these five published ports (DEP-SRV-02). [ADR 0009](../docs/adr/0009-calls-have-ports-of-their-own.md) says why they stay.

### Switches

All are off when nothing is set. Without them everything else runs, and the apps don't offer what is missing.

| Switch      | What it adds                                                   | In `COMPOSE_PROFILES` | What it also needs                                                                                       |
| ----------- | -------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------- |
| The relay   | Calls between two people where a network blocks the direct way | `relay`               | `SERVER_PUBLIC_IP`, `TURN_URLS`, `TURN_SECRET`                                                           |
| Group calls | Calls with more than two people                                | `calls`               | `SERVER_PUBLIC_IP`, `CALLS_HOST`, `CALLS_ORIGIN`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`                |
| Recording   | Records calls. Needs `calls` too                               | `recording`           | `RECORDING_ENABLED=true`, `RECORDING_S3_ACCESS_KEY`, `RECORDING_S3_SECRET_KEY`, `LIVEKIT_REDIS_PASSWORD` |

An example with all three. The secrets are made with `openssl rand -hex 32`:

```sh
COMPOSE_PROFILES=calls,relay,recording
SERVER_PUBLIC_IP=<the address of the server>
CALLS_HOST=http://calls.example.com
CALLS_ORIGIN=https://calls.example.com
TURN_URLS=turn:calls.example.com:3478?transport=udp,turn:calls.example.com:3478?transport=tcp
RECORDING_ENABLED=true
```

`COMPOSE_PROFILES` starts the containers. The other settings tell the apps. **Set both**: a container without its settings doesn't start and says which one is missing, and the apps offer something that isn't there when only the settings are set.

**Notifications** are two switches without a container. Both are off until their settings are there, and the apps then don't offer them:

| Switch                 | What it also needs                                                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| For browsers           | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. `pnpm --filter api exec web-push generate-vapid-keys` makes the pair. The subject is `mailto:<address>` or `https://<page>`, where a push service reaches you |
| For the apps on phones | `FCM_SERVICE_ACCOUNT`: the JSON file of a service account from the Firebase console, in one line: `base64 -w0 <file>`                                                                                                   |

Each installation has keys of its own. **Keep the pair**: with another one, every browser has to subscribe again. The API opens connections to the push services of Google, Mozilla, Apple and Microsoft, and to `fcm.googleapis.com` and `oauth2.googleapis.com`, all on port 443.

`REMOTE_BACKUP_OFF` and `MONITORING_OFF` are switches too. A server must set each to `true` or `false`.

### How large the server has to be

These sizes are a judgement. They come from the limits below and from what was measured at rest on a computer, not from a server with people.

| What runs on it                             | Processors | Memory | Disk                                                                                |
| ------------------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------- |
| Everything without calls, or with the relay | 2          | 8 GB   | 40 GB, and what people upload, **twice**: `BACKUP_DIR` holds a copy                 |
| With group calls                            | 4          | 8 GB   | The same                                                                            |
| With recording too                          | 8          | 16 GB  | The same, and about 1 to 2 GB for an hour that is recorded (an estimate), **twice** |

Instead of eight processors for everything, recording can have a server of its own. That isn't built yet.

At rest, without people and right after the start, on a computer with Docker Desktop: each of the three API containers took 50 to 75 MB, `egress` 150, `livekit` 20 (110 after the first joins), `coturn` 10 to 30, `seaweedfs` 10 to 150, and every other one less than 25. ClamAV is the large one: 0.9 GB at rest and 1.3 GB while it loads its signatures, which took 80 seconds. The databases grow with use, up to their limits.

The limits that count, added up. Not everything needs its limit at the same time, and the backups run at night:

| What runs on it                | Without the backups | With the three backups |
| ------------------------------ | ------------------- | ---------------------- |
| Everything without calls       | 7.3 GB              | 8.8 GB                 |
| With the relay                 | 7.6 GB              | 9.1 GB                 |
| With the relay and group calls | 8.6 GB              | 10.1 GB                |
| With recording too             | 12.7 GB             | 14.2 GB                |

| Service                                               | Limit                           |
| ----------------------------------------------------- | ------------------------------- |
| `clamav`                                              | 3 GB                            |
| `egress`                                              | 4 GB, 4 processors              |
| `postgres`                                            | 1 GB                            |
| `livekit`                                             | 1 GB, 2 processors              |
| `api`, `api-realtime`, `api-worker`                   | 512 MB each                     |
| `redis-cache`, `redis-store`, `seaweedfs`             | 512 MB each                     |
| The three backups                                     | 512 MB each, used only at night |
| `coturn`                                              | 256 MB, 1 processor             |
| `caddy`, `web`, `operations-console`, `livekit-redis` | 160, 96, 96 and 128 MB          |

**What the limits of Egress do.** It has 4 processors and 4 GB. It counts three processors for one recording and takes at most 80 % of what it has, so it does **one recording at a time**, and refuses a second one. With a limit below 3.75 processors it refuses every recording. On a server with fewer than 4 processors Docker doesn't start it at all. While it records, everything else on the server gets what is left. The file is written into the container first, and goes to the storage when the call ends: about 1 to 2 GB for an hour of video (an estimate), which the disk needs twice for a moment.

Measured with two cameras, on a computer with 6 processors: 1.2 to 1.75 processors and up to 1.1 GB while it records, and the file was there 2 seconds after the call. When `egress` dies during a call, what it recorded until then is lost. The API notices it within about a minute and tells the owners.

### Trials by hand

`scripts/e2e.sh` runs without ClamAV, Egress and the relay: they are too large, or need a browser with a special setting. Do these again when one of their images gets a new version. All of them worked on 1 January 2027. With less than 4 GB for Docker, do one at a time.

- **ClamAV** (`scripts/up.sh`): send a file, and one with the [EICAR test text](https://www.eicar.org/download-anti-malware-testfile/). Make that text in the page's memory, or the virus program of your own computer takes the file away. The first arrives after about 2 seconds, and a file of 100 MB after 9. The sender of the second reads "The file did not pass the virus check.", and nobody else sees it. Then stop `clamav` and send a file: it waits, and arrives some minutes after ClamAV is back.
- **Recording** (`scripts/up.sh calls recording`, 4 processors): switch recording on as an owner, and hold a group call of 20 seconds with two browsers, started with `--use-fake-device-for-media-stream` and `--use-fake-ui-for-media-stream`. The owner can play it under Recordings, with picture and sound, and its size counts in the storage of the plan. Then hold another one and run `docker kill` on `egress`: the owner reads within about a minute that a call could not be recorded.
- **The relay** (`scripts/up.sh relay`): hold a call between two people, in browsers where a script that runs before the page replaces `RTCPeerConnection` by one with `iceTransportPolicy: "relay"`. In `getStats()`, both candidates of the chosen pair are `relay`, and `framesDecoded` grows. With `log-min-level=info` in a trial's `turnserver.conf`, coturn says how many bytes it passed on.

What the relay does, seen there:

- A call goes on after its login has ended. With a login of 2 minutes it still ran after 13, and the browsers had renewed their places 7 minutes after the end.
- A browser took 2 to 4 places for one call: one over UDP and one over TCP for each network of the computer. `user-quota` counts them for the person, over all their logins.
- A browser that is closed during a call keeps its UDP places for 10 minutes. With a quota of 4, that person then got no new one (`486`). So it is 8: a call that broke off, and a new one. The total is ten times that, so that one person can't take the whole relay. Tried with the finished image: the ninth place of a person is refused, and ten people get eight each.

### What only a real server proves

Everything below was only read or tried on a computer.

- **UDP through Coolify.** Its code passes `ports:` on to Docker as they are, and its documentation doesn't name UDP. A call with a phone outside shows it.
- **Switches in Coolify.** Its code gives all variables to `docker compose --env-file`, and there `COMPOSE_PROFILES` works. Not tried: whether a container goes away when its name is taken out again (`docker ps`), and whether Coolify calls the app unhealthy because of it.
- **`SERVER_PUBLIC_IP` with a second network.** Coolify adds one. Docker leads the published ports into one network, and the way out can be in the other. The relay listens in both, which worked here in every order.
- **The firewall of the provider**, and whether media still gets through after a redeploy: Docker sometimes keeps the old way of a UDP connection.
- **Whether people with strict networks can call.** Where only 80 and 443 lead out, nothing does yet.
- **Who really needs the relay**, and whether 80 ports are enough.
- **Recording beside everything else**, on the processors of that server.
- **A redeploy during a call**: Coolify starts every changed container again, and calls through that one end.
- **ClamAV's memory** when it loads new signatures.

## Environment variables

| Variable                                                                          | Default                               | Used by                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `IMAGE_PREFIX`, `IMAGE_TAG`                                                       | `local/newstarters-talk/`, the commit | Every service                                                                                               |
| `COMPOSE_PROFILES`                                                                | none                                  | Docker Compose: which [switches](#switches) are on. Not with `scripts/up.sh`, which takes their names       |
| `PLATFORM_NAME`                                                                   |                                       | The API, web and the operations console: what the platform is called                                        |
| `CONTACT_EMAIL`, `CONTACT_PHONE`                                                  | none                                  | The API: whom a customer asks for another plan, shown on the page of the own plan                           |
| `DB_NAME`                                                                         | `peyam`                               | PostgreSQL, its logins, its backup                                                                          |
| `POSTGRES_PASSWORD`, `DB_OWNER_PASSWORD`, `DB_APP_PASSWORD`, `DB_BACKUP_PASSWORD` |                                       | PostgreSQL. `migrate` is the owner                                                                          |
| `POSTGRES_SLOW_QUERY_MS`                                                          | `-1`: off                             | PostgreSQL: queries that take longer are logged                                                             |
| `MEMORY_API_PASSWORD`, `MEMORY_ADMIN_PASSWORD`, `MEMORY_BACKUP_PASSWORD`          |                                       | Both Redis services                                                                                         |
| `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`                                     |                                       | SeaweedFS, the apps, the backup of files                                                                    |
| `<APP>_HOST`, `<APP>_ORIGIN`                                                      |                                       | Caddy: the domain of `API`, `WEB`, `OPERATIONS_CONSOLE`, `FILES` and `CALLS`                                |
| `SERVER_PUBLIC_IP`                                                                | locally `127.0.0.1`                   | `livekit` and `coturn`: where browsers send their media                                                     |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`                                           |                                       | The apps, `livekit`, `egress`. The secret has at least 32 characters                                        |
| `LIVEKIT_URL`                                                                     | `http://livekit:7880`                 | The apps: only for a media server on another server                                                         |
| `TURN_URLS`, `TURN_SECRET`                                                        |                                       | The apps, and `coturn` only the secret. At least 32 characters                                              |
| `RECORDING_ENABLED`                                                               | `false`                               | The apps and `livekit`                                                                                      |
| `RECORDING_S3_ACCESS_KEY`, `RECORDING_S3_SECRET_KEY`                              |                                       | `egress`, and `seaweedfs`, which makes this login                                                           |
| `LIVEKIT_REDIS_PASSWORD`                                                          |                                       | `livekit`, `egress`, `livekit-redis`                                                                        |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`                          | empty: off                            | The apps: notifications of browsers. All three, or none                                                     |
| `FCM_SERVICE_ACCOUNT`                                                             | empty: off                            | The apps: notifications of phones                                                                           |
| `BACKUP_DIR`, `BACKUP_ENCRYPTION_PASSWORD`, `BACKUP_S3_…`                         |                                       | The backups                                                                                                 |
| `DISK_WARN_PERCENT`, `DISK_URGENT_PERCENT`                                        | `80`, `90`                            | The backups, and the apps the second one: from there on no call starts that must be recorded                |
| `REMOTE_BACKUP_OFF`                                                               | locally `true`                        | The backups: `true` leaves out the copy in the bucket, and `BACKUP_S3_…` isn't needed                       |
| `MONITORING_OFF`                                                                  |                                       | Every app and the backups: `true` sends nothing to Grafana and GlitchTip, and their addresses aren't needed |

What the API reads is in [its README](../apps/api/README.md#configuration). The mail server isn't a variable: a super admin stores it in the operations console ([ADR 0008](../docs/adr/0008-the-mail-server-is-set-in-the-console.md)). Locally every email goes to the mail catcher (`MAIL_CATCHER`), until one is stored.

## Releases and rollback

Jenkins builds the images of a version, scans them and pushes them. It runs no tests, so `scripts/verify.sh` runs on your own computer before every push to `main` ([ADR 0007](../docs/adr/0007-tests-on-the-developers-computer.md)). A release is the new `IMAGE_TAG` on the server: `migrate` runs first, and the apps start when it is done. To go back, set the tag of the version before. Migrations are written so that the version before still works. When production is down: [production-down.md](../docs/runbooks/production-down.md).

**A deploy that changes `livekit` ends every group call, and one that changes `egress` or `livekit-redis` ends the recording that runs.** Do it when few people talk.

## Backups and restore

Every night at three (UTC), PostgreSQL, the Redis with the jobs, and the files are each saved by a container of their own: locally in `BACKUP_DIR`, and on a server with `REMOTE_BACKUP_OFF=false` also in a bucket somewhere else. The copies in the bucket are encrypted with `BACKUP_ENCRYPTION_PASSWORD`, which must also be kept outside the server. **The local ones aren't encrypted.**

`livekit`, `livekit-redis`, `coturn` and `egress` keep nothing, so they have no backup. ClamAV gets its signatures again.

- **RPO:** up to 24 hours of changes can be lost.
- **RTO:** not measured yet. It is written down here after the first practice on a server, before anybody uses it. With hardly any data, on a computer, and with the images there already, the steps with the data took one and a half minutes ([server-lost.md](../docs/runbooks/server-lost.md#practise-it)).

How to restore: [PostgreSQL](../docs/runbooks/postgres-restore.md), [Redis](../docs/runbooks/redis-restore.md), [a lost server](../docs/runbooks/server-lost.md). How to change a password or a key: [secrets](../docs/runbooks/secret-rotation.md).

### Who can read recordings

In the product only the owners of the organization ([ADR 0006](../docs/adr/0006-recordings-belong-to-the-organization.md)). Recordings are files below `recordings/` in the storage, and they are in the backup of the files like every other file. There they aren't listed one by one, and no log names them. But they aren't encrypted for the customer. So these can read them, outside of the product:

| Who                                                                           | Why                                              |
| ----------------------------------------------------------------------------- | ------------------------------------------------ |
| Whoever can log in to the server, or to Coolify                               | The storage, its keys and `BACKUP_DIR` are there |
| Whoever has the key of the backup bucket **and** `BACKUP_ENCRYPTION_PASSWORD` | The copies outside the server                    |

Super admins of the platform don't belong to them, unless they are one of these people too. `egress` can write recordings, and can't read, list or delete them. Keep the list of these people short, and tell the customers that it exists.

A recording that a customer deletes, or that is deleted because its time is over, stays in the backups for 30 more days.
