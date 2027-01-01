# The project file: `project.yml`

Every repo has one file that records what was chosen for it: the project's own settings, and for
each app what it is and how it is built. The options themselves are in choices/;
`rules/` always apply.

- The **tier** decides how strict the rules are ([tier](choices/tier/index.md)).
- The **type** of each app or package turns rule sets on or off: an API needs runbooks, a library
  doesn't ([app type](choices/app-type/index.md)). A monorepo usually holds several types.

Rule IDs on this page start with `CLS-DECL` and `CLS-LIM`; the tiers and types have `CLS-TIER` and
`CLS-TYPE`.

## CLS-DECL-01 Every repo has `project.yml`

Every repo has a `project.yml` at its root, copied from
[templates/project.yml](../../project.yml), that states what was chosen:

```yaml
name: shop
tier: production
versioning: single
storage: none
repository: github
ci: jenkins
code-quality-check: { sonarqube: none }
observability: external
registry: docker-registry
authentication: in-backend
authorization: roles
multitenancy: none
operations-console: no
payments: none

apps:                       # every folder in apps/ and packages/ ("." in a single-app repo)
  apps/api:     { type: backend, stack: nestjs, architecture: layered, domain: rich, database: postgres, deployment: coolify }
  apps/web:     { type: web, stack: react, architecture: feature-layered, styling: tailwind-shadcn, deployment: cloudflare }
  apps/mobile:  { type: mobile, stack: flutter, architecture: flutter-mvvm }
  apps/docs:    { type: docs-site, deployment: github-pages }
  packages/ui:  { type: library, stack: react, architecture: none, package-registry: none }
```

`name` is the project's kebab-case name, unique across all projects. It ends up in many places, so choose it once:

- in the name of every image, such as `registry.example.com/shop/api` ([DEP-IMG-02](rules/images/index.md));
- in the names of the database and its logins, and of the local containers and volumes;
- in telemetry as `service.namespace`, so one Grafana can tell projects apart ([OBS-RES-01](choices/observability/telemetry/traces-and-metrics.md)).

**For the project:**

| Setting | Options (default first) | When it's left out |
|---|---|---|
| `tier` | [`production`, `prototype`](choices/tier/index.md) | An error |
| `adopting` | [`no`, `yes`](choices/adopting/index.md) | `no`. `yes` while an existing project moves to this guide |
| `versioning` | [`single`, `manifest`](choices/versioning/index.md) | `single` |
| `storage` | [`none`, `disk`, `seaweedfs`, `s3`](choices/storage/index.md) | `none` |
| `file-scan` | [`none`, `clamav`](choices/file-scan/index.md) | `none`. Only with storage |
| `repository` | [`github`, `forgejo`](choices/repository/index.md) | `github` |
| `standby` | `none`, `github` | `none`. Only with `repository: forgejo` |
| `ci` | [`jenkins`, `github-actions`, `forgejo-actions`, `local`](choices/ci/index.md) | `jenkins`, or `forgejo-actions` with `repository: forgejo` |
| `code-quality-check` | `{ sonarqube: … }` with `none`, `both`, `ci` or `local`: extras on top of the linters, which always run | `none` |
| `observability` | [`external`, `in-project`, `basic`](choices/observability/index.md) | `external`, or `basic` for a prototype |
| `system` | [`monolith`, `microservices`](choices/system/index.md) | `monolith`. Only with a backend |
| `service-discovery` | [`dns`](choices/service-discovery/index.md) | `dns`. Only with a backend |
| `sync` | `rest`, `grpc` | `rest`. Only with `microservices` |
| `async` | [`{ jobs: …, events: … }`](choices/async/index.md): `jobs` is `none`, `database`, `redis` or `rabbitmq`; `events` is `none`, `rabbitmq` or `kafka` | `none` for both. `events` only with two or more backends |
| `databases` | `{ postgres: shared }`, `database-per-app` or `container-per-app`, for each kind of database | The first that fits: `shared`; for MongoDB, and with `microservices`, `database-per-app`. Only for a database that two or more backends use |
| `db-viewer` | [`none`, `local`, `server`](choices/db-viewer/index.md) | `none`. Only with a database, and `server` only in production projects with an app on a server |
| `attack-detection` | [`none`, `coraza`](choices/attack-detection/index.md) | `none`. Only in production projects with an app on a server |
| `authentication` | [`none`, `in-backend`, `service`](choices/authentication/index.md) | `none`. Only with a backend |
| `authorization` | [`roles`, `custom-roles`, `relations`, `none`](choices/authorization/index.md) | `roles`. Only with a login |
| `multitenancy` | [`none`, `shared-tables`, `schema-per-organization`, `database-per-organization`, `deployment-per-organization`](choices/multitenancy/index.md) | `none`. Only with a login |
| `operations-console` | [`no`, `yes`](choices/operations-console/index.md) | `no`. Only with several customers in one deployment |
| `payments` | [`none`, `by-hand`, `by-card`, `both`](choices/payments/index.md) | `none`. `by-hand` and `both` only with the operations console |
| `registry` | [`docker-registry`, `forgejo`, `ghcr`, `docker-hub`](choices/registry/index.md) | `docker-registry`, or `forgejo` with `repository: forgejo`. Only in production projects with an app on a server |

**For each app or package:**

| Key | Options | Needed for |
|---|---|---|
| `type` | [`backend`, `web`, `mobile`, `library`, `cli`, `docs-site`](choices/app-type/index.md) | Every app |
| `stack` | [`nestjs`, `fastapi`, `spring-boot`, `react`, `flutter`](choices/stack/index.md) | Every type except `docs-site` |
| `architecture` | [`layered`, `hexagonal`, `clean`, `vertical-slice`, `feature-layered`, `flutter-mvvm`, `none`](choices/architecture/index.md) | Every type except `docs-site` |
| `domain` | [`rich`, `ddd`, `simple`](choices/domain/index.md) | The first four architectures |
| `styling` | [`tailwind-shadcn`, `tailwind`](choices/styling/index.md) | `web`. Left out: `tailwind-shadcn` |
| `database` | [`postgres`, `pgvector`, `mongodb`, `timescale`, `valkey`, `redis`, `arcadedb`, `memgraph`, `none`](choices/database/index.md), or several: `[postgres, valkey]` | `backend` |
| `deployment` | [`coolify`, `compose`, `cloudflare`, `github-pages`, `none`](choices/deployment/index.md) | `backend`, `web`, `docs-site`. Left out: `coolify` |
| `access` | [`public`, `private`, `isolated`](choices/access/index.md) | `backend`. Left out: `public`. `isolated` only with `database: none` |
| `worker` | [`in-app`, `own-container`](choices/async/index.md): where the background work runs (ASYNC-RUN-01b) | `backend`. Left out: `in-app` |
| `browser-features` | [`none`, `microphone`, `camera`, `geolocation`, `payment`, `live-connection`](rules/security/http.md), or several: `[microphone, camera]` (SEC-HTTP-02) | `web`. Left out: `none` |
| `package-registry` | [`none`, `forgejo`, `github-packages`, `npm`, `pypi`, `maven-central`, `pub-dev`](choices/package-registry/index.md) | `library`, `cli`. Left out: `none` |
| `distribution` | [`direct`, `store`](choices/distribution/index.md) | `mobile`. Left out: `direct` |

A key that says how an app is built is always written out, even when it is the usual one: the guide never guesses it.

An optional [`limits:`](#limits) block sets each app's coverage gates and size and complexity limits.

## CLS-DECL-02 The checks read it

`guide check` reads `project.yml` first, and checks only what the choices ask for. A prototype skips the
rules it doesn't need ([CLS-TIER-01](choices/tier/index.md)).

## CLS-DECL-03 Changing the tier or a type is a reviewed change

Changing the tier, a type, an architecture or a domain style (which also needs an ADR, DES-ARCH-05c) goes through the normal flow (QUAL-REV-01 … 04), like any other change, so it is reviewed and its
checks run with the new classification.

## CLS-DECL-04 The options come from `choices.yml`

[choices.yml](choices.yml) lists every choice: its question, its options, its default, when it is
asked, what each option needs, and which pages belong to it.

- **CLS-DECL-04a** It is the only list of options. The guide tool reads it, so a new option needs an entry there and a page in
  `choices/`, but no change to the code.
- **CLS-DECL-04b** A project keeps a copy at `docs/guide/choices.yml`, from the same version of the
  guide as its other files. It isn't edited there.
- **CLS-DECL-04c** An option marked `planned` has no rules yet. A project may already set it; the
  checker prints a note.

## CLS-DECL-05 After a change, `guide update`

The guide's files in a project are written for its choices, and `docs/guide/guide-lock.json` remembers which ones. When `project.yml` says something else, the pages and
scripts still belong to the old choice, and an agent would follow the wrong rules. So `guide check` fails until `guide update` has run.

## Limits

The guide's numbers (coverage gates, size and complexity limits) are defaults. Each app sets its
own in `project.yml`, so every check reads them from one place.

### CLS-LIM-01 The `limits:` block, per app

Limits are set **per app**, under the app's path from `apps:`. Every key is optional; a key an
app leaves out uses the guide's default. There are no repo-wide limits.

```yaml
limits:
  apps/api:
    complexity: 10            # stricter than the default 15
    coverage-domain-lines: 95
  apps/web:
    coverage-lines: 70        # looser: needs an ADR (CLS-LIM-02b)
```

The keys and their defaults:

| Key | Default | Rule |
|---|---|---|
| `coverage-lines` | 80 (%) | TEST-COV-01 |
| `coverage-branches` | 70 (%) | TEST-COV-01 |
| `coverage-domain-lines` | 90 (%) | TEST-COV-01 |
| `test-case-lines` | 30 | TEST-SIZE-01 |
| `test-file-lines` | 400 | TEST-SIZE-02 |
| `complexity` | 15 | QUAL-CPLX-01 (cognitive complexity per function) |
| `function-lines` | 50 | QUAL-CPLX-01 |
| `params` | 4 | QUAL-CPLX-01 |
| `duplication` | 3 (%) | QUAL-DUP-01 |
| `memory` | 512 (MB) | PROD-LOAD-01 (what a backend may use on a server) |
| `overload-memory` | 85 (%) | PROD-LOAD-02 (refuses above it) |
| `overload-delay` | 500 (ms) | PROD-LOAD-02 |
| `overload-open-requests` | 200 | PROD-LOAD-02 |
| `slow-job` | 60 (seconds) | PROD-HEAVY-02 |
| `large-result` | 5000 (rows) | PROD-HEAVY-04 |

The last six are about a running backend. What is right depends on the app, so no value of theirs is "looser", and none needs an ADR. `guide update` writes them into the Compose files.

Values are whole numbers; percentages are 0–100. An app's limits MAY also be written on one line:
`apps/web: { coverage-lines: 70 }`.

### CLS-LIM-02 Stricter is free; looser needs an ADR

- **CLS-LIM-02a** A stricter value (higher coverage, lower size or complexity) needs nothing else.
- **CLS-LIM-02b** A looser value needs an ADR in `docs/adr/` that names the key, written as
  `limits.coverage-lines`, and (in a monorepo) the app's path, and says why. Like any deviation
  from the guide, it is a decision on record, not a quiet edit.

### CLS-LIM-03 The linter configs use the same numbers

Linters read only their own config files, so the numbers in an app's config files MUST equal the
app's limits (or the defaults):

| Limit | Where else it is set |
|---|---|
| `complexity` | oxlint `sonarjs/cognitive-complexity`, PMD `CognitiveComplexity` `reportLevel`, `[tool.complexipy] max-complexity-allowed` in `pyproject.toml` |
| `function-lines` | oxlint `max-lines-per-function`, Ruff `max-statements`, Checkstyle `MethodLength` |
| `params` | oxlint `max-params`, Ruff `max-args`, Checkstyle `ParameterNumber` |

- **CLS-LIM-03a** A config file belongs to the app folder it is in. A shared config at the root of
  a monorepo uses the defaults; an app with its own limits has its own config file.
- **CLS-LIM-03b** `guide check` reads `test-file-lines`, the coverage gates and `duplication` from
  `project.yml` directly. It runs jscpd once per app, with that app's limit. So `.jscpd.json` MUST NOT set `threshold`.
- **CLS-LIM-03c** `test-case-lines` is checked in review.

### CLS-LIM-04 Enforcement

`guide check` fails when:

- a limit is set for the whole repo, or for a path not declared under `apps:`;
- a key is unknown, or a value is not a whole number in range;
- a looser value has no ADR in `docs/adr/` naming it (CLS-LIM-02b);
- a linter config uses a different number than its app's limit (CLS-LIM-03). It looks in
  `oxlint.config.ts`, `.oxlintrc.json`, `pyproject.toml`, `checkstyle*.xml` and `*pmd*.xml`;
- `.jscpd.json` sets `threshold`.

A config that doesn't set a rule at all is not reported here; setting up the linters is
QUAL-LINT-01.

Tested on a sample monorepo with oxlint, Ruff, complexipy, Checkstyle and PMD configs in three
apps and a shared oxlint config at the root:

- matching values pass;
- a changed limit is reported in each config of that app that differs, and only there;
- the shared root config is compared with the defaults;
- looser values fail until an ADR names them;
- repo-wide keys, undeclared apps, unknown keys and bad values are reported once each.

The test file, coverage and duplication checks were tested with different limits for two apps in the
same repo, and each app was checked against its own.

## Templates

| File | Copied to | Rules |
|---|---|---|
| [project.yml](../../project.yml) | `project.yml` | CLS-DECL-01 |

## Enforcement

One command, `guide check`, checks a project against the whole guide. It first reads `project.yml`, so it
knows which rules apply, and then runs its checks. For each problem it says what is wrong, how to fix it
and which rule asks for it:

```
Folders         ✖ 1 problem
  apps/jobs is not declared
  → add it under "apps:" in project.yml (CLS-DECL-01)
SonarQube       ✔
Public docs     –  there is no docs app
```

`✔` means nothing is wrong, and `–` that the check has nothing to do in this project. The command fails
(exits with 1) when there is a problem, so CI can use it. It only reads files and never changes them.

| Part (`--only`) | What it checks |
|---|---|
| `project` | The choices, folders, limits, linter configs and versions below |
| `docs` | [READMEs, architecture, ADRs, runbooks, going live, the migration plan, public docs, features](rules/documentation/index.md#enforcement) |
| `infra` | [`infra/`, Compose files, databases, backups, Dockerfiles](rules/infrastructure/index.md#enforcement) |
| `contracts` | [The error catalogs and the API's spec](rules/api/checks.md) |
| `tests` | [Test files: length, name and place](rules/testing/running-tests.md) |
| `coverage` | [How much of the code the tests cover](rules/testing/coverage.md) |
| `todos` | [TODO comments](rules/code-quality/todo-comments.md) |
| `duplication` | [Copied code](rules/code-quality/dead-code-and-duplication.md) |

- `guide check` runs everything. Run the tests with coverage first, because it reads their report.
- `guide check --only docs,infra` runs some parts. The choices are always checked too.
- `guide check --staged` checks only the TODO comments in the files about to be committed. It is for the
  pre-commit hook (QUAL-HOOK-01).
- `guide check --message <file>` checks only the commit message in that file. It is for the commit-msg hook
  ([GIT-MSG-06](rules/git/commit-messages.md)).

`scripts/verify.sh` runs it on your computer, before every merge (QUAL-REV-02). A CI server can't yet (DEP-CI-03c). The `project` part fails when:

- `lefthook.yml` is missing, or once there is code `.jscpd.json`, or once a backend has code `.env.example` (STR-04);
- `project.yml` or `docs/guide/choices.yml` is missing, or the name isn't kebab-case;
- a setting or key is unknown, or its value isn't one of the options;
- something needed is missing, or two choices don't go together (DES-ARCH-02), such as
  `vertical-slice` with `domain: rich`, or SonarQube in CI with `ci: local`;
- an option that needs an ADR has none: every database other than Postgres needs one (DATA-MANY-01), such as `DATA-MONGO-01` for
  `mongodb`;
- one app uses `valkey` and another one `redis` (DATA-MEM-01), or `arcadedb` and `memgraph` (DATA-GRAPH-01);
- `authentication` is `service` without an app `apps/authentication`, or the other way round (AUTHN-SVC-01);
- `operations-console` is `yes` without an app `apps/operations-console`, or the other way round (OPS-01);
- backends have different deployments, and no ADR says how they authenticate to each other (SEC-CALL-02);
- a folder has another name for something with a reserved name, such as `auth/` (STYLE-NAME-10);
- git can see a file with real settings or a signing key, such as `.env.registry` or `key.properties` (SEC-SECRET-02);
- an Android app has no signing key of its own, or an application ID from an example (DEP-SIGN, DEP-APK-02);
- a web app with code has no `theme.css`, or a second style file, or its `DESIGN.md` is missing, incomplete or repeats a colour's value
  (UI-01, 02, 05);
- a Flutter app with code has no theme, a colour or text style outside it, or its `DESIGN.md` is missing, incomplete or repeats a colour's
  value (FLUTTER-UI-01, 03, 06);
- a package could be published somewhere else than its `package-registry` says (DEP-PKG-02);
- a file that SonarQube needs is missing (QUAL-SONAR-02, 03);
- a declared path doesn't exist, a folder in `apps/` or `packages/` isn't declared, or a `flutter` app
  has no `pubspec.yaml`;
- the `limits:` block breaks a rule (CLS-LIM-04);
- there is no `CHANGELOG.md`, or a heading in it isn't a version with its date (REL-LOG-01);
- an app's own file, or `releases.yml`, doesn't have the version of the newest release (REL-VER-05,
  REL-MANIFEST-01). Not checked in a prototype.
