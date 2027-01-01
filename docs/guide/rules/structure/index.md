# Repository Structure

How a repository is laid out: which shape to pick, which files sit at the root, and how code is
organized into features and layers. These rules apply to every stack. Each stack's exact layout
is in its own file under [choices/stack/](../../choices/stack/index.md).

## 1. Repo shapes

### STR-01 Pick the repo shape by how parts change

| Shape | Use when | Example |
|---|---|---|
| **Single-app repo** | One deployable thing, or a library with its own release cycle | A FastAPI service, a Flutter app |
| **Monorepo** | Two or more parts that MUST change together to stay correct | Web + API + SDKs sharing one API contract |

A repository MUST be a monorepo when an API and its clients are developed by the same people and
released together. Otherwise it SHOULD be a single-app repo. Don't start a monorepo "in case we
need it later": moving code into one later is cheap; untangling one is not.

### STR-02 Single-app repo layout

```
<project>/
├── .github/                  # only with ci: github-actions
├── docs/                     # architecture.md, adr/, runbooks/  (see rules/documentation/)
├── infra/                    # docker/ (local), coolify/ or server/  (see rules/infrastructure/)
├── <source root>/            # src/ or lib/, laid out as the stack file says
├── <test root>/              # where the stack puts tests (some stacks put tests next to code)
├── scripts/                  # dev-up, build, up, …: everything people and CI run
├── .dockerignore
├── .editorconfig
├── .env.example
├── .gitignore
├── .jscpd.json
├── knip.json                 # TypeScript only
├── AGENTS.md
├── CLAUDE.md
├── CHANGELOG.md
├── Dockerfile                # deployable services only
├── Jenkinsfile               # with ci: jenkins
├── lefthook.yml
├── project.yml               # tier and app types (see project-file.md)
├── README.md
└── <build files>             # package.json, pyproject.toml, build.gradle.kts, pubspec.yaml
```

### STR-03 Monorepo layout

```
<project>/
├── apps/                     # things you RUN or DEPLOY, any language
│   ├── web/                  #   React
│   ├── mobile/               #   Flutter
│   └── api/                  #   NestJS, FastAPI or Spring Boot
├── packages/                 # things that are IMPORTED: shared UI, config presets, SDKs
├── contracts/                # API specs (openapi.yaml), source of truth between apps
├── infra/                    # docker/ (local), coolify/ or server/: how things run
├── docs/                     # team docs, ADRs, runbooks
├── scripts/
├── .github/
└── <root files from STR-02> + workspace files
```

- **STR-03a** Apps MUST NOT import code from other apps. Shared code goes in `packages/`.
- **STR-03b** Packages MUST NOT import from apps.
- **STR-03c** Apps talking over the network MUST share a contract in `contracts/`, not
  hand-copied types. Clients use generated SDKs or types (see [rules/api](../api/index.md)).
- **STR-03d** App and package folders are named in kebab-case after what they are (`web`,
  `admin-web`, `mobile`, `api`). When there is more than one of the same kind, add the
  purpose or language: `api-billing`, `api-python`.
- **STR-03e** Each app MUST be buildable, testable and deployable on its own from the repo root.
  Its `Dockerfile` lives in the app folder.

Workspace tooling per language:

| Language | Workspace tool |
|---|---|
| TypeScript | pnpm workspaces + Turborepo (orchestrates every app, see below) |
| Java | None: each app is its own Gradle build, with its own `settings.gradle.kts`, wrapper and `gradle.lockfile` |
| Python | None: each app is its own uv project, with its own `uv.lock` |
| Dart/Flutter | None: each app is its own package, with its own `pubspec.lock` |

- **STR-03f** Java, Python and Dart apps have no `package.json`. The root's `test` script is `turbo run test --filter=!e2e`: it covers the TypeScript ones, and leaves out the E2E tests, which need the whole stack
  (TEST-RUN-02). [`scripts/verify.sh`](../../../../scripts/verify.sh) runs the own tool of
  each other app (Gradle, uv, flutter). With both, every check would run twice.
- **STR-03g** A Java, Python or Dart app uses shared code from `packages/` by its path: `includeBuild("../../packages/money")` in `settings.gradle.kts`,
  `money = { path = "../../packages/money" }` under `[tool.uv.sources]`, or `path: ../../packages/money` in `pubspec.yaml`. The Dockerfiles of Java and Python copy only
  the app's folder, so add `COPY packages/money /packages/money` before the step that downloads the libraries: there, the app is in `/app`, and the path leads to that place.

## 2. Root files

### STR-04 Every repo has the standard root files

| File | Rule | Purpose |
|---|---|---|
| `README.md` | MUST | What it is, how to run it, where the docs are (see rules/documentation/) |
| `package.json`, `pnpm-workspace.yaml`, `turbo.json` | MUST in a TypeScript monorepo | [The workspace](workspace.md) |
| `project.yml` | MUST | Tier, and the type, architecture and domain style of every app and package (CLS-DECL-01) |
| `AGENTS.md` | MUST | Tells AI agents to read `docs/guide/` and which checks to run, plus the project's own instructions. `guide update` rewrites only its marked block |
| `CLAUDE.md` | MUST | One line, `@AGENTS.md`: Claude Code reads `CLAUDE.md`, other agents read `AGENTS.md` |
| `.editorconfig` | MUST | Line endings (LF), charset, indentation, for every editor |
| `.gitignore` | MUST | Includes `.env`, build output, IDE folders |
| `.env.example` | MUST if the app reads environment variables | Every variable, with a safe example value and a comment |
| `.env.coolify.example` | MUST when the project runs in Coolify | The login for `guide coolify` and `guide deployments`, without values (DEP-COOLIFY-04) |
| `.env.registry.example`, `.env.packages.example` | MUST when the project pushes images or publishes packages | The logins to the registries, without values (DEP-REG-05, DEP-PKG-06) |
| `.env.glitchtip.example` | MUST with `ci: local`, a web app on a server and GlitchTip | The login for uploading source maps, without values (OBS-FE-05) |
| `docs/` | MUST | At least `architecture.md`, and `adr/` from the first decision on; `docs/guide/` holds the parts of this guide that apply, written by `guide init` |
| `CHANGELOG.md` | MUST in production projects | What changed, written for users (REL-LOG-01) |
| `releases.yml` | MUST with `versioning: manifest` | The version of every app in each release (REL-MANIFEST-01) |
| `LICENSE` | MUST for public repos | |
| `.github/` | MUST with `ci: github-actions` (DEP-CI-01) | `workflows/` and `actions/`. Any project on GitHub MAY have `dependabot.yml` (TECH-DEP-03d), and `CODEOWNERS` when a team joins (QUAL-REV-05) |
| `.forgejo/` | MUST with `ci: forgejo-actions` (DEP-CI-01) | `workflows/` and `actions/` |
| `lefthook.yml` | MUST | Pre-commit hook (QUAL-HOOK-01), commit message hook (GIT-MSG-06) |
| `.jscpd.json` | MUST | Shared duplication-check settings, without `threshold` (QUAL-DUP-01) |
| `knip.json` | MUST with TypeScript | Where the search for unused code begins (QUAL-DEAD-01) |
| `DESIGN.md` | MUST for web and mobile apps in production projects | When to use which colour and component (UI-05, FLUTTER-UI-06). In a monorepo it lives in the app folder, or in `packages/ui/` |
| `Dockerfile` | MUST for apps on a server | Lives in the app folder in a monorepo |
| `.dockerignore`, `infra/` | MUST for apps on a server | See rules/infrastructure/ |
| `Jenkinsfile` | MUST with `ci: jenkins` | DEP-JENKINS-01 |
| `e2e/` | MUST when a web app has E2E tests | Playwright journeys, its own package (TEST-STR-03) |
| `.gitattributes` | SHOULD | `* text=auto eol=lf`, so Windows checkouts don't break shell scripts |

- **STR-04a** Nothing else goes at the root except build and tool config files the tools require
  there. Scripts go in `scripts/`, compose files in `infra/`
  (DEP-INFRA-04), not at the root.

- **STR-04b** Many of these files are written by the `guide` tool. [Where the files come from](where-files-come-from.md) says which ones, and which of them you may change.

## 3. Inside an app: features and layers

### STR-05 Group code by feature first

Source code is grouped by **feature** (a business capability: `orders`, `payments`, `authentication`),
not by technical type.

```
✅ features/orders/…            ✅ features/payments/…
❌ controllers/  services/  repositories/  components/  hooks/
```

- **STR-05a** A feature folder is named after the business capability, never a technical
  concept: `orders`, not `order-crud` or `data`.
- **STR-05b** Feature folders use the stack's folder casing: kebab-case (TypeScript),
  snake_case (Python, Dart), lowercase without separators (Java packages).

### STR-06 Every feature uses the layers of its architecture

Inside a feature, code MUST be split into the layer folders of the app's architecture, declared
in `project.yml` ([DES-ARCH-01](../../choices/architecture/index.md)). Only those layer names
are allowed.

| Architecture | Layers | Rules |
|---|---|---|
| `layered` (backend default) | `api/`, `application/`, `domain/`, `infrastructure/` | DES-LAY-01 |
| `hexagonal` | `domain/`, `application/` (with `ports/`), `adapters/driving/<x>/`, `adapters/driven/<x>/` | [DES-HEX-01](../../choices/architecture/hexagonal/index.md) |
| `clean` | `domain/`, `application/<use-case>/` and `application/gateways/`, `adapters/controllers/`, `adapters/presenters/`, `adapters/gateways/` | DES-CLEAN-01 |
| `vertical-slice` | One folder per use case, plus `data/`, `rules/`, `clients/` | DES-VSA-01 |
| `feature-layered` (frontend default) | `data/`, `domain/`, `presentation/` | [DES-FLAY-01](../../choices/architecture/feature-layered/index.md) |
| `flutter-mvvm` | No `features/` folder: `ui/<feature>/` (view models, widgets), with app-wide `domain/` and `data/` | [DES-MVVM-01](../../choices/architecture/flutter-mvvm/index.md) |

- **STR-06a** Create a layer folder only when it has something in it. A feature with no
  persistence has no `infrastructure/`.
- **STR-06b** The feature root contains only the feature's public entry point, its wiring
  (for example `index.ts`, `orders.module.ts`, `__init__.py`) and its `README.md`
  (see DOC-FEAT-01 in rules/documentation/feature-docs.md). All other code lives in a layer.
- **STR-06c** Inside a layer, files sit flat until there are about 10; then group them into
  sub-folders by concept (`presentation/components/`, `domain/pricing/`).

### STR-07 Layer dependencies point inwards

Each architecture sets its own directions: for example DES-LAY-02
for `layered` and [DES-FLAY-02](../../choices/architecture/feature-layered/index.md) for `feature-layered`. These hold
for every architecture:

- **STR-07a** `domain/` MUST NOT import any other layer, the web framework, or the ORM.
- **STR-07b** Persistence models (JPA entities, SQLAlchemy models, MikroORM entities, Drizzle tables) live in
  the architecture's persistence folder (`infrastructure/`, `adapters/driven/`,
  `adapters/gateways/`, or `data/` in vertical-slice). With `domain: rich` or `ddd`, they are
  mapped to domain objects, and domain objects are never ORM models.
- **STR-07c** Wiring (dependency injection modules, providers, app factory) MAY import from every
  layer; that's its job.
- **STR-07d** Every stack MUST enforce these rules with a tool in CI, not only in code review.
  The tool for each stack is named in its stack file.

### STR-08 Features only meet through public entry points

- **STR-08a** A feature MAY import another feature only through its public entry point
  (`index.ts`, the Nest module's `exports`, the root package in Java, `__init__.py`, the
  feature's barrel file in Dart). Never a file inside another feature's layers.
- **STR-08b** Features MUST NOT depend on each other in a circle, not even through a third one. Why, how to break a circle and which tool finds it
  are in [dependencies](dependencies.md).
- **STR-08c** Keep the public entry point small: export what other features need, nothing else. That is IDs, values and small
  result types, never entities or ORM models.

### STR-09 App wiring and shared code have fixed homes

Every app has the same four top-level parts:

| Part | Frontends (React, Flutter) | Backends (NestJS, FastAPI, Spring Boot) |
|---|---|---|
| Entry point | `main.tsx` / `main.dart` | `main.ts` / `main.py` / `Application.java` |
| Wiring and configuration | `app/` (router, providers, theme, DI) | `config/` (settings, env validation, DI, security setup) |
| Shared code | `shared/` | `shared/` |
| Features | `features/<feature>/` | `features/<feature>/` (Java: feature packages directly under the base package, see its stack file) |

- **STR-09a** `shared/` holds only code that two or more features use. Code used by one feature
  lives in that feature until a second feature needs it.
- **STR-09b** `shared/` is split into sub-folders by purpose (`shared/http/`, `shared/errors/`,
  `shared/ui/`). Folders named `utils/`, `helpers/`, `misc/` or `common/` MUST NOT be created.
- **STR-09c** `shared/` MUST NOT import from `features/`.
- **STR-09d** With `domain: ddd`, `features/` sits inside bounded contexts:
  `contexts/<context>/features/<feature>/` ([DES-DDD-01](../../choices/domain/ddd/index.md)).

## 4. Other code

### STR-10 Tests mirror the source

Tests follow the stack's convention (next to the code for TypeScript, a mirrored tree for
Python, Java and Dart). Either way, the path of a test MUST make it obvious which source file it
tests. Exact rules are in [rules/testing](../testing/structure-and-naming.md).

### STR-11 Generated code is isolated

- **STR-11a** Generated code (SDKs, API clients, ORM clients, `*.g.dart`, `*.freezed.dart`) lives
  in a folder or file pattern that marks it as generated, and is never edited by hand.
- **STR-11b** Each project decides once whether generated code is committed or generated at build
  time, and writes it in the README. Mobile (Dart code generation) SHOULD commit it, so a fresh
  clone builds without running generators; SDKs generated from `contracts/` SHOULD be generated
  in the build.

### STR-12 Assets, migrations and scripts

| What | Where |
|---|---|
| Database migrations | Location set by the stack file; always versioned and in the repo |
| Static assets (images, fonts) | `public/` or `src/assets/` (React), `assets/` (Flutter) |
| Translations | `src/locales/` (React), `lib/l10n/` (Flutter) |
| Scripts (developers and CI) | `scripts/` at the repo root (DEP-INFRA-05) |
| Infrastructure services, compose files | `infra/docker/`, `infra/coolify/`, `infra/server/` (DEP-INFRA-01) |

## 5. Anti-patterns

| Don't | Do instead |
|---|---|
| `src/controllers/`, `src/services/`, `src/components/` at the top level | `features/<feature>/<layer>/` (STR-05, STR-06) |
| `utils.ts`, `helpers.py`, `common/` that grow forever | `shared/<purpose>/` (STR-09b) |
| Importing `features/orders/infrastructure/order.repository` from `payments` | Import from `features/orders` (STR-08a) |
| `payments` importing `orders`, which already imports `payments` | An event, or the code moves to its owner (STR-DEP-02) |
| Annotating domain classes with `@Entity` or extending a SQLAlchemy `Base` | ORM model in `infrastructure/`, mapped to the domain (STR-07b) |
| Copying API types between frontend and backend | Generate them from `contracts/` (STR-03c) |
| A monorepo "for later" | A single-app repo until two parts must change together (STR-01) |

## 6. Checklist

- [ ] Repo shape matches STR-01
- [ ] All required root files exist (STR-04)
- [ ] Code is under `features/<feature>/<layer>/`, with only allowed layer names (STR-05, STR-06)
- [ ] Layer and feature boundaries are enforced by a tool in CI (STR-07d)
- [ ] No circles between features or packages, and a tool checks it (STR-DEP-04)
- [ ] `shared/` contains only code used by two or more features, grouped by purpose (STR-09)
- [ ] Generated code is isolated and its commit policy is in the README (STR-11)

## Templates

| File | Copied to | What it is |
|---|---|---|
| [common.sh](../../../../scripts/lib/common.sh) | `scripts/lib/common.sh` | What the scripts share: messages, questions, `--skip` options, settings files |
| [dependency-cruiser.cjs](../../../../.dependency-cruiser.cjs) | `.dependency-cruiser.cjs` | Finds circles between features, in TypeScript projects (STR-DEP-04) |
