# Infrastructure

The `infra/` folder, the local environment and the Caddy gateway.

## The flow

From a laptop to production. What CI is (`ci:`) and what runs on the server (`deployment:`) are choices; the flow
is the same:

```mermaid
flowchart LR
  dev["Developer"] -->|git push| git["Git server"]
  git --> ci["CI: lint, test, checks, build"]
  ci -->|"push &lt;sha&gt;, latest, &lt;version&gt;"| registry["Image registry"]
  registry -->|"pull, when a person deploys"| server["Server"]
  server --> staging["staging: latest"]
  server --> production["production: pinned IMAGE_TAG"]
```

- **Locally**, `infra/docker/` runs the dependencies (and, to test images, the full stack behind
  Caddy).
- **On servers**, only pre-built images run, from one Compose file ([servers](servers.md)). Apps that are only
  files can go to another place, such as Cloudflare ([deployment](../../choices/deployment/index.md)).
- CI builds and pushes; it never deploys (DEP-CI-06). A person does.

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [The infra folder](infra-folder.md) | Layout of `infra/`, `scripts/`, Dockerfiles, `infra/README.md` | DEP-INFRA-* |
| 2 | [Local environment](local-environment.md) | `infra/docker/`: dev dependencies, full stack, overlays, scripts | DEP-LOCAL-* |
| 3 | [Gateway: Caddy](gateway-caddy.md) | Routing, headers, serving frontends, runtime config | DEP-GW-* |
| 4 | [Servers](servers.md) | The server's Compose file, environments, versions, settings and secrets | DEP-SRV-* |

The rest of the `DEP-*` rules:

| Always | Choices |
|---|---|
| [Images and tags](../images/index.md) (DEP-IMG) | [CI](../../choices/ci/index.md) (DEP-CI) |
| [Migrations](../migrations/index.md) (DEP-MIG) | [Deployment](../../choices/deployment/index.md) (DEP-RUN) |
| [Backups](../backups/index.md) (DEP-BAK) | [Database](../../choices/database/index.md) (DEP-DB) |
| [Rollback](../releases/rollback.md) (DEP-ROLL) | [File storage](../../choices/storage/index.md) (DEP-FILE) |

## Templates

| File | Copied to | Rules |
|---|---|---|
| [infra-README.md](../../../../infra/README.md) | `infra/README.md` | DEP-INFRA-06 |
| [docker/caddy/Dockerfile](../../../../infra/docker/caddy/Dockerfile) | `infra/docker/caddy/Dockerfile` | DEP-GW-02 |
| [dev-up.sh](../../../../scripts/dev-up.sh), [dev-down.sh](../../../../scripts/dev-down.sh), [up.sh](../../../../scripts/up.sh), [down.sh](../../../../scripts/down.sh), [lib/compose.sh](../../../../scripts/lib/compose.sh) | `scripts/` | DEP-LOCAL-01, 02, 07 |

The Compose files, the `Caddyfile` and `.env.example` have no template to copy: `guide update` puts them together from the project's
apps and choices (DEP-LOCAL-09).

## Enforcement

The `infra` part of [`guide check`](../../project-file.md#enforcement) runs in every project that has an app
with a `Dockerfile`. It checks the layout of `infra/` and `scripts/`,
compose file names and places, the `infra/README.md` sections, Dockerfiles (pinned base images,
non-root user), the rules for each compose file (published ports, health checks, images only on
servers, pinned third-party images, a limit for logs (DEP-SRV-08)), that a server's Compose file has every app that is deployed
there and has a `Dockerfile`, with `caddy`, its database and the `migrate` job (DEP-SRV-02, DEP-GW-07, DEP-MIG-01), that databases and files have the images and backup containers
they need (DEP-DB-07, DEP-FILE-08, DEP-BAK-08), and what the [observability option](../../choices/observability/index.md)
asks for (OBS-OWN-01, OBS-BASIC-03). In every project, it checks that the [CI](../../choices/ci/index.md) has its file, and
that there is only one CI.
