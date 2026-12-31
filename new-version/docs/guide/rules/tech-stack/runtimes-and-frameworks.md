# Runtimes and Frameworks

Part of [Tech Stack](index.md).

## TECH-FW-01 The stacks

| Type | Stack | Runtime | Framework | Build and packages | Monorepo tool |
|---|---|---|---|---|---|
| `web` | TypeScript | Node.js (active LTS) for tooling | React + Vite | pnpm | pnpm workspaces + Turborepo |
| `backend` | TypeScript | Node.js (active LTS) | NestJS | pnpm | pnpm workspaces + Turborepo |
| `backend` | Python | CPython (latest stable minor) | FastAPI | uv | None: each app is its own project ([STR-03](../structure/index.md)) |
| `backend` | Java | JDK (latest LTS, Eclipse Temurin) | Spring Boot | Gradle (Kotlin DSL) | None: each app is its own build |
| `mobile` | Dart | Flutter (stable channel) | Flutter + Riverpod | pub | None: each app is its own package |
| `docs-site` | TypeScript | Node.js (active LTS) | VitePress | pnpm | pnpm workspaces |

- **TECH-FW-01a** A new app uses one of these stacks. Another language or framework needs an ADR.
- **TECH-FW-01b** React apps are built with Vite only: no Next.js, Create React App or other
  bundlers.
- **TECH-FW-01c** Each runtime's version is pinned in one place per app, and the Docker base image
  uses the same version (DEP-IMG-01):

| Stack | Where the version is pinned |
|---|---|
| Node.js | `.nvmrc` and `"engines"` in `package.json`; pnpm in `"packageManager"` |
| Python | `.python-version` and `requires-python` in `pyproject.toml` |
| Java | Gradle toolchain (`java { toolchain { languageVersion = JavaLanguageVersion.of(…) } }`) |
| Flutter | `environment:` in `pubspec.yaml`, and the Flutter version in `.fvmrc` or the CI image |

## TECH-FW-02 The database

- **TECH-FW-02a** PostgreSQL is the database for every backend, in the version pinned in
  `infra/` (DEP-IMG-05) and used by the tests (TEST-TOOL-02a). Another database replaces it, or stands
  next to it, only with an ADR ([the options](../../choices/database/index.md)).
- **TECH-FW-02b** A cache or broker (Redis, RabbitMQ) is added only when a feature needs it, with
  an ADR. Postgres covers queues and caching for small loads first ([`async`](../../choices/async/index.md)).

## TECH-FW-03 Upgrades

- **TECH-FW-03a** Runtimes move to a new LTS or stable version within six months of its release.
  A version past its end of life is not allowed.
- **TECH-FW-03b** Framework major upgrades get their own branch and issue, never mixed with
  feature work (QUAL-REV-01).
