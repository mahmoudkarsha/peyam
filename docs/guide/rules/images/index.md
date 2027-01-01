# Images and registry

**Always applies** to projects that build images.

## How it works

An **image** is an app with everything it needs to run: the language, the packages and our code. It is built once, and the same image runs on
your computer, on staging and in production. A `Dockerfile` is the recipe, and it has two halves:

```mermaid
flowchart LR
  code["The repo"] --> build
  subgraph build["1. Build: thrown away afterwards"]
    direction TB
    fetch["Download the packages"] --> compile["Compile the app"]
  end
  subgraph final["2. The image: what is pushed"]
    direction TB
    base["A small base, with security fixes"] --> app["Only what runs"]
  end
  build -->|"copy the result"| final
```

- **Why two halves.** Compilers and test tools are large, and each is one more thing with security holes. They stay in the first half.
- **Why the packages come first.** Docker keeps the result of every step, and does a step again only when its files changed. The packages change
  rarely, so most builds skip the slowest step.
- **Why not as root.** When somebody breaks into the app, they get a user who may change nothing in the container.

You don't write these files. Create the app with its own tool, then run `guide update`: it adds a `Dockerfile` to every app that runs on a server
of ours. Then `scripts/build.sh` builds them all (DEP-IMG-08).

## DEP-IMG-01 Dockerfile rules

Every deployable app has a `Dockerfile` (DEP-INFRA-03) that:

- uses **multi-stage** builds: build tools stay in the build stage; the final stage has only what
  runs;
- **pins base images** to a version (`node:24.24.0-alpine`, `caddy:2.11.9-alpine`), never `latest` or no tag;
- **runs as a non-root user** (`USER`) in the final stage;
- is built with the **repo root as context** in a monorepo, with one root `.dockerignore` that
  excludes `node_modules`, build output, `.git` and `.env`.

## DEP-IMG-02 Image names

Images are named `${IMAGE_PREFIX}<name>:<tag>`:

- `IMAGE_PREFIX` is everything before the name, **with its last character**. It has the registry and the project:
  `registry.example.com/shop/`, or on Docker Hub `docker.io/acme/shop-`. The project's
  [registry](../../choices/registry/index.md) option says what it looks like;
- the project's part of it, `shop`, is often called the **namespace**. It is always `name` in `project.yml`, so two projects never overwrite each other's `api`. With Forgejo, GitHub and Docker
  Hub, `REGISTRY_OWNER` stands before it: a user or an organization there;
- `<name>` is the app's folder name (`api`, `web`, `docs`), or the service's folder name in
  `infra/docker/` for infrastructure images we build (`postgres`, `postgres-backup`, `seaweedfs`).

`build.sh` builds, `scan.sh` scans and `push.sh` pushes every one of them. An app is built from the repo root, and a service from
its own folder. When a Dockerfile needs another folder, a comment in it says so: `# Build context: infra/docker`.

## DEP-IMG-03 Tags

| Tag | Pushed when | Changes? |
|---|---|---|
| `<git-sha>` (first 12 characters) | Every build of `main` | Never |
| `latest` | Every build of `main` | Moves to the newest `main` build |
| `<version>` (e.g. `1.4.0`) | The git tag `v1.4.0` is pushed | Never |

Only `latest` moves. Every other tag points at one image forever, so a tag always says exactly
what is running. Staging uses `latest`; production never does (DEP-SRV-03).

- **DEP-IMG-03a** A release builds no images. [`scripts/tag-images.sh`](../../../../scripts/tag-images.sh) finds the
  images of the tagged commit in the registry, and gives them the version as a second name. So what goes to
  production is exactly what was tested ([REL-MAKE-03](../releases/making-a-release.md)).
- **DEP-IMG-03b** Every image gets the version, also one that didn't change, and with `versioning: manifest` it is
  the global version. A server then needs only one number, `IMAGE_TAG`.
- **DEP-IMG-03c** A server doesn't notice that `latest` moved. It keeps the image it has until somebody deploys again, and then pulls the new one.
- **DEP-IMG-03d** `latest` is the newest state of `main`, not the newest release. A release doesn't move it.

## DEP-IMG-04 One image for every environment

The same image runs locally, on staging and on production. Images contain no secrets, no
environment-specific URLs and no `.env` files; configuration comes from environment variables at
start (DEP-GW-05 for frontends).

## DEP-IMG-05 Third-party images are pinned

Images we don't build (Redis, observability tools) are pinned to a version in every compose file
(`redis:7.4.9-alpine`), never `latest` or no tag. Updates are an issue of their own, like any change.

## DEP-IMG-06 One private registry

All images go to the registry that `project.yml` names ([registry](../../choices/registry/index.md)), and are private.
Its logins exist only where images are pushed (whoever builds) and pulled (the server). Libraries are not images:
they have their own choice, the [package registry](../../choices/package-registry/index.md).

## DEP-IMG-08 The Dockerfile of each stack

| Stack | Final image | Starts |
|---|---|---|
| NestJS | Node on Alpine, with the packages for production | `node dist/main.js`, port 3000 |
| FastAPI | Python slim, with the app and its packages in `.venv` | `python -m <package>.shared.running.serve <package>.main:app`, port 8000. It is uvicorn with a [clean stop](../production/stopping.md#setup-fastapi) |
| Spring Boot | Eclipse Temurin JRE, with the jar taken apart | `java -jar app.jar`, port 8080 |
| React, docs site | Caddy with the built files and the app's `Caddyfile` ([DEP-GW-04](../infrastructure/gateway-caddy.md)) | Port 8080 |

- **DEP-IMG-08a** They depend on the choices: an app with a database gets its migrations, one that sends telemetry starts with it, and with
  `storage: disk` there is a folder for uploads that the app may write to. When a file that belongs to one of these is missing, such as
  `src/instrumentation.ts`, the build or the start fails and names it.
- **DEP-IMG-08b** In a repo with several apps, an image has only its own app and the packages of the repo that it uses.
- **DEP-IMG-08c** A project MAY change a `Dockerfile`. Then `guide update` leaves it alone, and `guide show apps/api/Dockerfile` prints the guide's
  version, for example to copy a newer base image from.
- **DEP-IMG-08d** FastAPI's `CMD` has the name of the import package in `src/`. The guide writes the app's name, so change it when yours is another.
- **DEP-IMG-08e** TypeScript projects name their pnpm version in the root `package.json` (`packageManager`), and the build uses that one. pnpm also stops when a package wants to run
  a script at its installation and the project hasn't decided about it: `pnpm approve-builds` writes the decision to `pnpm-workspace.yaml`.

- **DEP-IMG-08f** Test tools don't belong in an image that runs in production. A library can bring them in without a word: Better Auth names Vitest as an optional peer, and because the project has Vitest,
  pnpm counts it as needed in production, with Vite and all. A `.pnpmfile.cjs` in the root of the repo takes the name out:

  ```js
  /** Better Auth works without Vitest, which would otherwise be in the production image (DEP-IMG-08f). */
  function readPackage(pkg) {
    if (pkg.name === "better-auth") {
      delete pkg.peerDependencies?.vitest;
      delete pkg.peerDependenciesMeta?.vitest; // both: one alone brings it back
    }
    return pkg;
  }
  module.exports = { hooks: { readPackage } };
  ```

  Run `pnpm install` afterwards. The guide's `Dockerfile` copies the file next to the lockfile, which is refused without it. `pnpm why --prod vitest` no longer names Better Auth when it worked.
  *Tried with Better Auth 1.7.32, Vitest 5.1.2 and pnpm 10.11: the production packages went from 68 to 21 MB.*

- **DEP-IMG-08g** Large files that the build downloads, such as models, belong in a layer **before** the app's own code. After it, every change of the code downloads them again. The versions of the files are
  fixed, and what fetches them needs only the installed packages (`uv sync --no-install-project`), not the app.

## DEP-IMG-07 Enforced in CI

`guide check` fails when a Dockerfile's base image isn't pinned, an app's final stage
doesn't switch to a non-root `USER`, `.dockerignore` is missing, or a compose file uses an
unpinned third-party image.

## Checked with

A sample repo with one small app per stack, and a repo with only a NestJS app, December 2026. Each image was built and started:

| App | Size | What was tried |
|---|---|---|
| NestJS | 274 MB | Read-only file system, health check, a package of the repo, a migration on a real Postgres |
| FastAPI | 314 MB | Read-only file system, health check, the visitor's address behind a proxy, the migrate command |
| Spring Boot | 712 MB | Health check, a memory limit of 512 MB (Java took 384 MB for its heap), the telemetry agent |
| React | 104 MB | Pages, `/config.js`, cached files, source maps only in their own build target |
| Docs site | 106 MB | Pages, and its own page for an unknown address |

In a monorepo with Better Auth (2026-12-25), the image had 630 MB. Better Auth names test tools such as Vitest as optional, and pnpm adds them because the project has them. They aren't used there. All 327 packages had the
versions of the lockfile.

All five run without root, and the three backends stop in under a second. Together with Caddy, Postgres and the two migrations, they also came up
healthy from the project's `compose.yml`, and each answered through Caddy. Not tried: a migration of Spring Boot, and the backup container in that run.

## Templates

| File | Copied to | Rules |
|---|---|---|
| [build.sh](../../../../scripts/build.sh) | `scripts/build.sh` | DEP-IMG-01, 02 |
| [push.sh](../../../../scripts/push.sh) | `scripts/push.sh` | DEP-IMG-03 |
| [tag-images.sh](../../../../scripts/tag-images.sh) | `scripts/tag-images.sh` | DEP-IMG-03 |
| [registry-login.sh](../../../../scripts/registry-login.sh) | `scripts/registry-login.sh` | DEP-REG-05 |
| [images.sh](../../../../scripts/lib/images.sh) | `scripts/lib/images.sh` | What these scripts share |
| [dockerignore](../../../../.dockerignore) | `.dockerignore`, once | DEP-IMG-01 |
| Put together by `guide update` | `Dockerfile` of every app, `Caddyfile` of every website | DEP-IMG-08 |
