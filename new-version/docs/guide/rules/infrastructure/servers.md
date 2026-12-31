# Servers

Part of [Infrastructure](index.md). For every app that runs on a server: `deployment: coolify` or `compose`.

## How it works

A server gets one Compose file from the project, and images from the registry. Nothing is built there, and no source
code is copied to it. The file says **which services** the project has. Environment variables say **what is different**
here: the version, the addresses and the secrets.

```mermaid
flowchart LR
  file["The project's Compose file"] --> server
  registry["Registry: the images"] --> server
  env["Environment variables:<br/>version, hosts, secrets"] --> server
  subgraph server["Server"]
    caddy["caddy"] --> apps["apps"]
    apps --> data["databases, files"]
    data --> backups["backup containers"]
  end
```

So staging and production run the same file, and moving the project to another server means giving that server the same
three things, plus a backup to restore. The rules on this page are the same for every kind of server. The page of the
[deployment](../../choices/deployment/index.md) option adds where the file is and how to start a new version.

## DEP-SRV-01 Two environments

| Environment | `IMAGE_TAG` | Purpose |
|---|---|---|
| staging | `latest` | The newest `main` build, for checking before release |
| production | A pinned `<version>` | What users use |

They share nothing: each has its own database, files, secrets and backup folder.

## DEP-SRV-02 One Compose file, images only

| `deployment` | File |
|---|---|
| `coolify` | `infra/coolify/compose.yml` |
| `compose` | `infra/server/compose.yml` |

It holds every app with that deployment and everything those apps need. A service has the name of its app's folder (`api` for
`apps/api`). With several backends, each can have its own job for migrations: `migrate-<app>`. The file:

- has **no `build:`**: every image we build, apps and data services alike, is
  `${IMAGE_PREFIX}<name>:${IMAGE_TAG}`;
- has **no published `ports:`** except those of `caddy`, when the option allows them: everything else is reached
  through the project's [gateway](gateway-caddy.md), or only from inside;
- has the same health checks, one-shot `migrate` job and start order as the local full stack
  (DEP-LOCAL-04, [database migrations](../migrations/index.md));
- pins every third-party image (DEP-IMG-05);
- contains the project's database ([databases](../../choices/database/index.md)), file storage
  ([file storage](../../choices/storage/index.md)) and backup containers ([backups](../backups/index.md)).

`guide update` writes the file (DEP-LOCAL-09). This is the part for one backend:

```yaml
services:
  migrate:
    image: ${IMAGE_PREFIX}api:${IMAGE_TAG}
    command: ["node", "dist/db/migrate.js"]
    restart: "no"
    environment:
      DATABASE_URL: postgresql://${DB_NAME:?}_owner:${DB_OWNER_PASSWORD:?}@postgres:5432/${DB_NAME:?}

  api:
    image: ${IMAGE_PREFIX}api:${IMAGE_TAG}
    environment:
      DATABASE_URL: postgresql://${DB_NAME:?}_app:${DB_APP_PASSWORD:?}@postgres:5432/${DB_NAME:?}
    depends_on:
      migrate:
        condition: service_completed_successfully
    healthcheck:
      test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/health/ready"]  # OBS-HEALTH-04
      interval: 10s
      timeout: 3s
      start_period: 30s
      retries: 3
    logging: { driver: local }     # DEP-SRV-08
```

## DEP-SRV-03 Production is always pinned

Production's `IMAGE_TAG` is the version of a release, never `latest`, so starting it again can't pick up an
untested image by accident. With `versioning: manifest`, it is the global version.

## DEP-SRV-04 Deploys are done by hand

1. The release was checked on staging and has its git tag
   ([REL-MAKE-02](../releases/making-a-release.md)).
2. If it has migrations, take a backup first (DEP-BAK-07).
3. Set production's `IMAGE_TAG` to the new version, and start it as the option says.
4. Check the health checks and the app.

A rollback is steps 3 and 4 with the previous version (DEP-ROLL-01).

## DEP-SRV-05 Settings and secrets are environment variables

- What differs per environment comes in as environment variables, and the secrets among them are never in git.
  Where they are stored depends on the option. `.env.example` lists every variable: with a development value, or as a comment
  when only a server needs it. A password in it has only letters and digits, because it becomes part of an address.
- A copy of production's variables is in the password manager (DEP-BAK-01).
- **DEP-SRV-05a** `ENVIRONMENT` tells every app where it runs: `local`, `staging` or `production`. The guide's Compose files and `.env.example` set it. An app that is stricter on a server
  reads this name, and treats a missing or unknown one as `production`. `NODE_ENV` can't answer the question: the image is the same everywhere (DEP-IMG-04), so it says `production` on a developer's computer too.
- **DEP-SRV-05b** On staging and production, apps SHOULD refuse to start when a required variable is missing or still has its
  `.env.example` development value. With `ENVIRONMENT=local` they MUST accept it, or `scripts/up.sh` can't start them.
- **DEP-SRV-05c** A setting of the project's own has four places. The guide writes only the settings that [belong to a choice](../structure/where-files-come-from.md#str-file-03-where-a-service-gets-its-settings-from):

  | Place | What is there |
  |---|---|
  | The app's config module (SEC-SECRET-05a) | Its name, its default, and what is allowed |
  | `## Configuration` in the app's README (DOC-APP-04) | Whether it is required, and what it does |
  | The Compose files: `environment:` of the app | `MAX_ORDERS: ${MAX_ORDERS:-50}`, or `${MAX_ORDERS:?}` when somebody must set it |
  | `.env.example` | A value for a developer's computer, or `# MAX_ORDERS=` as a comment |

  Without the third place, a value from `.env` or the server never reaches the app. A required setting then stops it at the start, but an optional one silently keeps its default. When a setting must not be
  used on a server, a comment in the server's Compose file names it and says why.

## DEP-SRV-06 Addresses are settings

The project never contains its own domain. Caddy gets the hosts from environment variables (DEP-GW-03), and staging uses
its own subdomains (`staging.api.example.com`), never production's.

## DEP-SRV-08 Logs can't fill the disk

Docker keeps everything a container prints, by default without any limit, until the disk is full and every app on the
server stops. So every service that keeps running has:

```yaml
    logging: { driver: local }
```

This log driver of Docker deletes the oldest lines after 100 MB per container. `docker logs` works as usual. With
the driver `json-file`, set `max-size` and `max-file` instead.

## DEP-SRV-07 Enforced in CI

`guide check` fails when an app's deployment needs a Compose file that isn't there, or when such a file has a
`build:`, publishes a port it may not, uses an image of ours without `${IMAGE_TAG}`, has a service with neither a
`healthcheck` nor `restart: "no"`, or one whose log has no limit (DEP-SRV-08).

It also fails when a backend's setting is missing in one of its places (DEP-SRV-05c). It takes the names from the app's README, and with NestJS from `src/config/env.schema.ts` too. With
FastAPI and Spring Boot, a setting that is only in the code isn't noticed. It doesn't ask for the guide's own fine-tuning, such as `LOG_LEVEL` or `OVERLOAD_DELAY_MS`, whose defaults fit.
