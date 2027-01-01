# Guide for newstarters-talk

The parts of Harness, the software project guide (version 0.3.0) that apply to this project,
picked by the choices in its `project.yml`. Don't edit this folder: change `project.yml` and run
`guide update`.

## For the whole project

- [Core principles](principles.md): read these first, they help when no rule fits
- [Project file](project-file.md): every setting in `project.yml`
- [Repository Structure](rules/structure/index.md)
- [Code Style and Naming](rules/naming/index.md)
- [Design](rules/design/index.md)
- [Code Quality](rules/code-quality/index.md)
- [Testing](rules/testing/index.md)
- [Documentation](rules/documentation/index.md)
- [Security](rules/security/index.md)
- [Observability](rules/observability/index.md)
- [Tech Stack](rules/tech-stack/index.md)
- [Git](rules/git/index.md)
- [Releases](rules/releases/index.md)
- [Running in production](rules/production/index.md)
- [Backups](rules/backups/index.md)
- [Tiers](choices/tier/index.md)
- [Adopting the guide](choices/adopting/index.md)
- [Look, discuss, plan](choices/adopting/plan.md)
- [Tests first](choices/adopting/tests-first.md)
- [Module by module](choices/adopting/modules.md)
- [The replacement](choices/adopting/replacement.md)
- [Expected problems](choices/adopting/expected-problems.md)
- [Versioning](choices/versioning/index.md)
- [Versioning: one version](choices/versioning/single.md)
- [File Storage](choices/storage/index.md)
- [Storage: Uploads](choices/storage/uploads.md)
- [Storage: Showing Files](choices/storage/serving.md)
- [Storage: SeaweedFS](choices/storage/seaweedfs/index.md)
- [File Scan](choices/file-scan/index.md)
- [File Scan: ClamAV](choices/file-scan/clamav.md)
- [Repository](choices/repository/index.md)
- [Repository: GitHub](choices/repository/github.md)
- [CI](choices/ci/index.md)
- [CI: Jenkins](choices/ci/jenkins.md)
- [Image registry](choices/registry/index.md)
- [Image registry: your own registry:3](choices/registry/docker-registry.md)
- [Observability](choices/observability/index.md)
- [Observability: `external`](choices/observability/external.md)
- [What is collected](choices/observability/telemetry/index.md)
- [Traces and Metrics](choices/observability/telemetry/traces-and-metrics.md)
- [Frontend and Mobile Errors](choices/observability/telemetry/frontend-errors.md)
- [The stack](choices/observability/telemetry/stack.md)
- [Alerts](choices/observability/telemetry/alerts.md)
- [Authentication](choices/authentication/index.md)
- [Authentication in the Backend](choices/authentication/in-backend.md)
- [API Keys](choices/authentication/api-keys.md)
- [Authorization](choices/authorization/index.md)
- [Policies: is this one theirs?](choices/authorization/policies.md)
- [Roles](choices/authorization/roles.md)
- [The First Administrator](choices/authorization/first-administrator.md)
- [Custom Roles](choices/authorization/custom-roles.md)
- [Multitenancy](choices/multitenancy/index.md)
- [Shared Tables](choices/multitenancy/shared-tables.md)
- [Other Databases](choices/multitenancy/other-databases.md)
- [Operations Console](choices/operations-console/index.md)
- [Customers and the Audit Log](choices/operations-console/tables.md)
- [Setting Up the Console](choices/operations-console/setup.md)
- [Customers](choices/operations-console/customers.md)
- [Switches](choices/operations-console/switches.md)
- [Payments](choices/payments/index.md)
- [Plans and Limits](choices/payments/plans-and-limits.md)
- [By Hand](choices/payments/by-hand.md)
- [System](choices/system/index.md)
- [Monolith](choices/system/monolith.md)
- [Service Discovery](choices/service-discovery/index.md)
- [DNS](choices/service-discovery/dns.md)
- [Async](choices/async/index.md)
- [Jobs](choices/async/jobs/index.md)
- [Jobs in Valkey or Redis](choices/async/jobs/redis.md)
- [Database Viewers](choices/db-viewer/index.md)
- [Attack Detection](choices/attack-detection/index.md)

## apps/api

backend, nestjs, hexagonal, ddd, postgres, redis, coolify, public, own-container. Also applies:

- [API and Contracts](rules/api/index.md)
- [Data and Persistence](rules/data/index.md)
- [Database migrations](rules/migrations/index.md)
- [Infrastructure](rules/infrastructure/index.md)
- [Images and registry](rules/images/index.md)
- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: NestJS (TypeScript)](choices/stack/nestjs.md)
- [Architecture](choices/architecture/index.md)
- [Hexagonal Architecture (Ports and Adapters)](choices/architecture/hexagonal/index.md)
- [Hexagonal Architecture: NestJS](choices/architecture/hexagonal/nestjs.md)
- [Domain Models](choices/domain/index.md)
- [DDD Domain Style](choices/domain/ddd/index.md)
- [DDD: NestJS](choices/domain/ddd/nestjs.md)
- [Databases](choices/database/index.md)
- [PostgreSQL](choices/database/postgres/index.md)
- [Several Databases in One Backend](choices/database/several.md)
- [In-Memory: Valkey and Redis](choices/database/in-memory/index.md)
- [Deployment](choices/deployment/index.md)
- [Deployment: Coolify](choices/deployment/coolify.md)
- [Access](choices/access/index.md)

## apps/web

web, react, feature-layered, tailwind-shadcn, coolify, microphone, camera, live-connection. Also applies:

- [API and Contracts](rules/api/index.md)
- [Infrastructure](rules/infrastructure/index.md)
- [Images and registry](rules/images/index.md)
- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: React + Vite (TypeScript)](choices/stack/react/index.md)
- [Architecture](choices/architecture/index.md)
- [Feature-Layered Architecture (Frontends)](choices/architecture/feature-layered/index.md)
- [Feature-Layered Architecture: React](choices/architecture/feature-layered/react.md)
- [Styling](choices/styling/index.md)
- [Tailwind with shadcn](choices/styling/tailwind-shadcn.md)
- [React: pages, layouts and routes](choices/stack/react/pages.md)
- [React: forms](choices/stack/react/forms.md)
- [React: lists and tables](choices/stack/react/lists.md)
- [React: logging in](choices/stack/react/login.md)
- [React: texts and translations](choices/stack/react/translations.md)
- [React: accessibility](choices/stack/react/accessibility.md)
- [Deployment](choices/deployment/index.md)
- [Deployment: Coolify](choices/deployment/coolify.md)

## apps/operations-console

web, react, feature-layered, tailwind-shadcn, coolify, none. Also applies:

- [API and Contracts](rules/api/index.md)
- [Infrastructure](rules/infrastructure/index.md)
- [Images and registry](rules/images/index.md)
- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: React + Vite (TypeScript)](choices/stack/react/index.md)
- [Architecture](choices/architecture/index.md)
- [Feature-Layered Architecture (Frontends)](choices/architecture/feature-layered/index.md)
- [Feature-Layered Architecture: React](choices/architecture/feature-layered/react.md)
- [Styling](choices/styling/index.md)
- [Tailwind with shadcn](choices/styling/tailwind-shadcn.md)
- [React: pages, layouts and routes](choices/stack/react/pages.md)
- [React: forms](choices/stack/react/forms.md)
- [React: lists and tables](choices/stack/react/lists.md)
- [React: logging in](choices/stack/react/login.md)
- [React: texts and translations](choices/stack/react/translations.md)
- [React: accessibility](choices/stack/react/accessibility.md)
- [Deployment](choices/deployment/index.md)
- [Deployment: Coolify](choices/deployment/coolify.md)

## apps/mobile

mobile, flutter, flutter-mvvm, store. Also applies:

- [API and Contracts](rules/api/index.md)
- [Types](choices/app-type/index.md)
- [Flutter: styling](choices/stack/flutter/styling.md)
- [Flutter: screens, layouts and routes](choices/stack/flutter/screens.md)
- [Flutter: forms](choices/stack/flutter/forms.md)
- [Flutter: lists](choices/stack/flutter/lists.md)
- [Flutter: accessibility](choices/stack/flutter/accessibility.md)
- [Stack](choices/stack/index.md)
- [Stack: Flutter (Dart)](choices/stack/flutter/index.md)
- [Architecture](choices/architecture/index.md)
- [Flutter MVVM Architecture](choices/architecture/flutter-mvvm/index.md)
- [Flutter MVVM Architecture: Flutter](choices/architecture/flutter-mvvm/flutter.md)
- [Distribution](choices/distribution/index.md)
- [Signing an Android app](choices/distribution/android-signing.md)
- [Distribution: store](choices/distribution/store.md)

## packages/authorization

library, nestjs, none, none. Also applies:

- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: NestJS (TypeScript)](choices/stack/nestjs.md)
- [Package registry](choices/package-registry/index.md)

## packages/sdk-api-ts

library, nestjs, none, none. Also applies:

- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: NestJS (TypeScript)](choices/stack/nestjs.md)
- [Package registry](choices/package-registry/index.md)

## packages/sdk-api-dart

library, flutter, none, none. Also applies:

- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: Flutter (Dart)](choices/stack/flutter/index.md)
- [Package registry](choices/package-registry/index.md)

## packages/ui

library, react, none, none. Also applies:

- [Types](choices/app-type/index.md)
- [Stack](choices/stack/index.md)
- [Stack: React + Vite (TypeScript)](choices/stack/react/index.md)
- [Package registry](choices/package-registry/index.md)

## How to read this guide

Rules use these words (from [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119)):

| Word | Meaning |
|---|---|
| **MUST** / **MUST NOT** | Required. Breaking it needs an ADR (see below). |
| **SHOULD** / **SHOULD NOT** | The default. Breaking it is fine when a code comment or the commit message says why. |
| **MAY** | Optional; use your judgement. |

Every rule has an ID (`STR-03`, `DOC-APP-02`, `REACT-STR-02`, …) so it can be quoted in code reviews,
PR comments and AI-agent instructions: *"violates STR-02: imports another feature's internals"*.

The examples use an imaginary online shop, with features such as `orders`, `payments` and `customers`. They show where things go
and how they are named. Put your project's own features in their place, and never create these because the guide shows them.

## Breaking a rule

A project MAY break any rule when it has a good reason. It MUST record the decision as an
Architecture Decision Record in its own `docs/adr/` folder, naming the rule ID it breaks and why.
If the same rule gets broken in several projects, the rule is wrong: change it in the guide.

To find a rule by its ID, search for it: `grep -rn "DOC-REPO-01" docs/guide`.
