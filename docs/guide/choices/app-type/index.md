# Types

**Choice, per app.** Setting: `type:` of each app in [`project.yml`](../../project-file.md).

## CLS-TYPE-01 Six types

Every app and package has exactly one type, declared under `apps:` in `project.yml` (CLS-DECL-01):

| Type | What it is | Stacks | Ships as |
|---|---|---|---|
| `backend` | An API or background worker | NestJS, FastAPI, Spring Boot | As its [deployment](../deployment/index.md) says |
| `web` | A browser app | React + Vite | As its deployment says |
| `mobile` | A phone app | Flutter | An APK that you send, or in the app stores, as its [distribution](../distribution/index.md) says |
| `library` | Code other projects import, including SDKs | Any | A package, to its [package registry](../package-registry/index.md), or only inside the repo |
| `cli` | A command-line tool | TypeScript, Python, Java | A package, or run from the repo |
| `docs-site` | The public docs app (`apps/docs`) | VitePress | As its deployment says |

Anything else (a desktop app, a browser extension, a data pipeline) needs an ADR that maps it to
these rules.

## CLS-TYPE-02 What each type turns on

At production tier ([CLS-TIER-01](../tier/index.md)):

| Rule set | backend | web | mobile | library | cli | docs-site |
|---|---|---|---|---|---|---|
| Features and layers (STR-05 … 08) | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Feature READMEs (DOC-FEAT-*) | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| App or package README (DOC-APP-*) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Components diagram (DOC-DIA-02) | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Data model diagram | ✅ | — | — | — | — | — |
| Navigation diagram | — | ✅ | ✅ | — | — | — |
| Dockerfile, image, server rules (DEP-IMG-*, DEP-SRV-*) | On a server | On a server | — | — | — | On a server |
| Runbooks (DOC-RUN-*) | ✅ | ✅ | — | — | — | ✅ |
| Migrations and backups (DEP-MIG-*, DEP-BAK-*) | ✅ with a database | — | — | — | — | — |
| Public docs (DOC-PUB-*) | When it has outside API consumers | — | — | When it has outside users | Optional | It is the public docs |
| Published as a package (DEP-PKG-*) | — | — | — | Unless `package-registry: none` | Unless `package-registry: none` | — |
| App store release (DEP-STORE-*) | — | — | With `distribution: store` | — | — | — |

## CLS-TYPE-03 Architecture and layers for each type

Every type except `docs-site` uses features and the layers of its architecture (STR-06). Which
architectures a type may choose is listed in
[DES-ARCH-02](../architecture/index.md). Two types use the
backend architectures in their own way:

| Type | Notes |
|---|---|
| `library` | With business code: a backend architecture, usually only the domain and application layers, plus infrastructure for code that does I/O. The package's public entry point exports what users import; generated SDK code lives in `generated/` (STR-11). Without business code (UI kits, utilities, generated SDKs): `architecture: none`, no features or layers |
| `cli` | The API layer holds the command definitions and argument parsing. One feature per command group |

## CLS-TYPE-04 Libraries are versioned and published

A `library` or `cli` with a [`package-registry`](../package-registry/index.md):

- follows [Semantic Versioning](https://semver.org/): breaking changes bump the major version;
- has its changes in the project's `CHANGELOG.md` ([changelog](../../rules/releases/changelog.md));
- is published from the commit of a release tag `vX.Y.Z`, when its version isn't in the registry yet (DEP-PKG-03).
  Publishing a package is not a deploy, so CI may do it (DEP-CI-06).

One that only its own repo uses has `package-registry: none`, and needs none of this.

## CLS-TYPE-05 Mobile releases

A `mobile` app reaches its users as its [distribution](../distribution/index.md) says: you send an APK, or it is in the app stores. Both need a
[signing key](../distribution/android-signing.md), before the first version goes out.
