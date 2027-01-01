# The infra folder

Part of [Infrastructure and Deployment](index.md).

## DEP-INFRA-01 Every project that runs containers has `infra/`

```
<repo>/
├── apps/<app>/Dockerfile          # app images (single-app repo: Dockerfile at the root)
├── infra/
│   ├── README.md                  # how everything runs (DEP-INFRA-06)
│   ├── docker/                    # LOCAL only
│   │   ├── compose.dev.yml        #   dependencies; apps run on the host
│   │   ├── compose.yml            #   full stack from images, behind Caddy
│   │   ├── compose.<overlay>.yml  #   optional add-ons, e.g. compose.observability.yml
│   │   ├── caddy/                 #   Dockerfile and Caddyfile
│   │   ├── postgres/              #   Dockerfile and init.sh (DEP-DB-02)
│   │   ├── postgres-backup/       #   Dockerfile; also mongo-backup/, files-backup/ (DEP-BAK-04)
│   │   ├── backup/                #   what the *-backup images share (DEP-BAK-04)
│   │   └── <service>/             #   one folder per infrastructure service
│   ├── coolify/                   # with deployment: coolify
│   │   └── compose.yml            #   pre-built images only (DEP-SRV-02)
│   └── server/                    # with deployment: compose
│       └── compose.yml            #   the same, for a server without Coolify
├── scripts/                       # dev-up, dev-down, build, push, up, down, verify, …
├── Jenkinsfile                    # with ci: jenkins
├── .dockerignore
└── .env.example
```

What a project doesn't need isn't there: `compose.dev.yml` only with a database or file storage, and `compose.yml` and `caddy/` only
when an app runs on a server of ours. A [prototype](../../choices/tier/index.md) has no full stack.

## DEP-INFRA-02 One folder per infrastructure service

Every infrastructure service (database, cache, file storage, gateway, backups) has its own
folder in `infra/docker/<service>/`, holding its config files, init scripts and entrypoint.
A `Dockerfile` is added only when the stock image needs changes (extensions, baked-in config).
Databases, SeaweedFS and the
backup containers always have one. Services that need no files need no folder.

## DEP-INFRA-03 App Dockerfiles live with the app

An app's `Dockerfile` lives in the app folder (`apps/<app>/Dockerfile`, or the repo root in a
single-app repo), never in `infra/`. `infra/` holds only infrastructure services. `guide update` writes it (DEP-IMG-08).

## DEP-INFRA-04 Compose files have fixed places

- Compose files exist only in `infra/docker/` (local), and `infra/coolify/` or `infra/server/` (servers).
- They are named `compose.yml` or `compose.<name>.yml`, Docker's current naming. No
  `docker-compose*.yml`, and no `compose.yml` at the repo root.

## DEP-INFRA-05 Scripts are the interface

- Everything people and CI run lives in the root `scripts/`: `dev-up.sh`, `dev-down.sh`,
  `seed.sh`, `with-env.sh` (DEP-LOCAL-06), `build.sh`, `push.sh`, `tag-images.sh`, `up.sh`, `down.sh`, `verify.sh` (QUAL-REV-02) and
  `generate-errors.sh`. What they share is in `scripts/lib/`.
- Scripts are bash, run from the repo root, and are safe to run twice. On Windows they run in
  Git Bash or WSL.
- Docs tell people to run a script, not a long `docker compose -f … --env-file …` command.

## DEP-INFRA-06 `infra/README.md` explains how everything runs

`infra/README.md` is copied from [templates/infra-README.md](../../../../infra/README.md) and has
these sections, in this order:

| Heading | What goes in it |
|---|---|
| `## Layout` | The `infra/` tree with one line per file or folder |
| `## Local development` | `scripts/dev-up.sh`, the dependencies and their local addresses |
| `## Full stack` | `scripts/build.sh` and `scripts/up.sh`, start order, local URLs |
| `## Servers` | Where each app is deployed, the environments, domains, where secrets are set |
| `## Environment variables` | Variables used only by infrastructure (app variables are in each app's README) |
| `## Releases and rollback` | How a release goes out and how to roll back (links the runbooks) |
| `## Backups and restore` | What is backed up, where, retention, RPO and RTO, restore runbook |

It is a team doc: it stays in the repo and is never published (DOC-PUB-01).

## DEP-INFRA-07 Other infrastructure tools sit next to `docker/`

Infrastructure as code for other tools (Terraform, Kubernetes) goes in its own folder next to
`docker/` (`infra/terraform/`, `infra/k8s/`), and needs an ADR: the default is Docker Compose.

## DEP-INFRA-08 Enforced in CI

`guide check` ([Enforcement](index.md#enforcement)) fails when the layout above, the
compose file names and places, the scripts or the `infra/README.md` sections are wrong.
