# References

External standards and tools this guide relies on.

## What gets listed here

A reference is listed only when at least one rule in this guide **adopts** it: the rule says
"follow X", uses X's format, or depends on X's tool. Each entry names the rules that use it.

Not listed: articles we merely agree with, alternatives we rejected, background reading. If no
rule uses a reference any more, remove it.

## Adopted

| Reference | What we use from it | Used by |
|---|---|---|
| [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) | The meaning of MUST, SHOULD and MAY | Every rule ([README](README.md#how-to-read-this-guide)) |
| [Flutter app architecture guide](https://docs.flutter.dev/app-architecture) and its Compass sample app | MVVM roles, folder layout, optional use cases | DES-MVVM-* |
| [Test sizes](https://testing.googleblog.com/2010/12/test-sizes.html) (Google Testing Blog) | Small, medium and large tests | TEST-LVL-01 |
| [Google API Improvement Proposals](https://google.aip.dev/) | Resource-oriented URLs, standard methods, pagination | API-DES-* |
| [Zalando RESTful API Guidelines](https://opensource.zalando.com/restful-api-guidelines/) | JSON naming, money, lists, compatibility rules | API-DES-*, API-VER-02 |
| [Redocly CLI](https://redocly.com/docs/cli/) | Linting the specs | API-CON-05, API-CHK-01 |
| [CloudEvents 1.0](https://cloudevents.io/) | The fields of a message | ASYNC-MSG-02 |
| [microservices.io](https://microservices.io/patterns/): transactional outbox, idempotent consumer, saga, database per service | How services stay independent and lose no message | SYS-MICRO-*, SYS-SAGA-*, ASYNC-MSG-03, 04 |
| [RabbitMQ: quorum queues](https://www.rabbitmq.com/docs/quorum-queues) | Counted tries with a pause, failed messages | ASYNC-RABBIT-* |
| [Kafka documentation](https://kafka.apache.org/documentation/), [@platformatic/kafka](https://github.com/platformatic/kafka) | Topics, keys, groups; moving on only after the work | ASYNC-KAFKA-* |
| [BullMQ](https://docs.bullmq.io) | Jobs in Valkey or Redis, inside a NestJS app | ASYNC-REDIS-* |
| [gRPC guides](https://grpc.io/docs/guides/), [buf](https://buf.build/docs) | Deadlines, retries, load balancing; checking `.proto` files | SYNC-GRPC-* |
| [pg-boss](https://timgit.github.io/pg-boss/), [Procrastinate](https://procrastinate.readthedocs.io/), [db-scheduler](https://github.com/kagkarlsson/db-scheduler) | Jobs in Postgres | ASYNC-DB-* |
| [nodemailer](https://nodemailer.com), [aiosmtplib](https://aiosmtplib.readthedocs.io) | Sending emails over SMTP | DES-MAIL-01, 02 |
| [Mailpit](https://mailpit.axllent.org) | Catching emails on a developer's computer | DES-MAIL-06, TEST-E2E-03 |
| [Better Auth](https://www.better-auth.com/docs) | Logins, sessions, signed tokens, roles | AUTHN-IN-02, REACT-LOGIN-01, AUTHN-SVC-02, AUTHN-KEY-01, AUTHZ-ROLE-02, AUTHZ-CUST-01 |
| [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) | Closed by default, a check on every request and every single thing | AUTHZ-02, AUTHZ-03, AUTHZ-06 |
| [Postgres: row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) | Customers in the same tables that never see each other's rows | TENANT-SHARED-* |
| [OpenFGA](https://openfga.dev/docs) | Sharing between users, teams and folders | AUTHZ-REL-* |
| [Server-Sent Events](https://html.spec.whatwg.org/multipage/server-sent-events.html) (WHATWG) | Streams of events, connecting again with `Last-Event-ID` | API-STR-* |
| [AsyncAPI](https://www.asyncapi.com/docs/reference) | Describing the messages of a live connection | API-LIVE-02 |
| [oasdiff](https://www.oasdiff.com/) | Detecting breaking changes | API-CHK-03 |
| [orval](https://orval.dev/) | React and TypeScript clients with TanStack Query and MSW | API-GEN-02 |
| [OpenAPI Generator](https://openapi-generator.tech/) | Dart and Java clients | API-GEN-02 |
| [datamodel-code-generator](https://datamodel-code-generator.koxudaxi.dev/) | Types for a Python client, from the contract | API-GEN-02 |
| [Schemathesis](https://schemathesis.readthedocs.io/) | Contract tests against the spec | API-CHK-04, TEST-TOOL-01d |
| [RFC 9745](https://www.rfc-editor.org/rfc/rfc9745) and [RFC 8594](https://www.rfc-editor.org/rfc/rfc8594) | `Deprecation` and `Sunset` headers | API-VER-04 |
| [MongoDB schema validation](https://www.mongodb.com/docs/manual/core/schema-validation/) | `$jsonSchema` validators | DATA-MONGO-04 |
| [NestJS: MongoDB](https://docs.nestjs.com/techniques/mongodb) and [Mongoose](https://mongoosejs.com/) | Mongo access in NestJS | DATA-MONGO-05, 06 |
| [migrate-mongo](https://github.com/seppevs/migrate-mongo) | Mongo migrations in Node | DATA-MONGO-05, 06 |
| [OpenTelemetry](https://opentelemetry.io/docs/) | Traces, metrics and the logs bridge in every backend | OBS-* |
| [pino](https://getpino.io/) and [nestjs-pino](https://github.com/iamolegga/nestjs-pino) | NestJS logging | OBS-LOG-01, 07 |
| [Spring Boot structured logging](https://docs.spring.io/spring-boot/reference/features/logging.html#features.logging.structured) | JSON logs in Spring Boot | OBS-LOG-07 |
| [Prometheus](https://prometheus.io/docs/), [Loki](https://grafana.com/docs/loki/latest/), [Tempo](https://grafana.com/docs/tempo/latest/) and [Grafana](https://grafana.com/docs/grafana/latest/) | Storing, showing and watching telemetry | OBS-OWN, OBS-ALERT |
| [GlitchTip](https://glitchtip.com/documentation) with the [Sentry SDKs](https://docs.sentry.io/platforms/) | Frontend and mobile error tracking, source maps | OBS-FE-* |
| [gitleaks](https://github.com/gitleaks/gitleaks) | Finding secrets in commits and history | SEC-SECRET-03 |
| [Trivy](https://trivy.dev/) | Vulnerability and license scanning of lockfiles and images | SEC-DEP-* |
| [GDPR, Articles 4, 5, 9, 15–20, 33, 34](https://eur-lex.europa.eu/eli/reg/2016/679/oj) | Definition of personal data, principles, special categories, rights of the person, telling about a leak | SEC-PII-*, PROD-DOWN-05 |
| [Coraza](https://coraza.io/) with [coraza-caddy](https://github.com/corazawaf/coraza-caddy), and the [OWASP Core Rule Set](https://coreruleset.org/docs/) | Attack detection at the gateway: the engine, the rules, their scores | ATTACK-* |
| [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html) | AES-GCM field encryption, key handling | SEC-PII-03 |
| [Testcontainers](https://testcontainers.com/) | Real databases and brokers in integration tests | TEST-LVL-03, TEST-TOOL-02 |
| [NestJS: SWC with Vitest](https://docs.nestjs.com/recipes/swc#vitest) | Running Nest tests with Vitest | TEST-TOOL-03 |
| [FastAPI: async tests](https://fastapi.tiangolo.com/advanced/async-tests/) | httpx `AsyncClient` with `ASGITransport`, anyio | TEST-TOOL-04 |
| [Spring Boot: Testcontainers service connections](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html) | `@ServiceConnection` | TEST-TOOL-05 |
| [Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/) (Alistair Cockburn) | Ports, driving and driven adapters | DES-HEX-* |
| [The Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html) (Robert C. Martin) | The dependency rule, use cases with input and output models, presenters, gateways | DES-CLEAN-* |
| [Vertical Slice Architecture](https://www.jimmybogard.com/vertical-slice-architecture/) (Jimmy Bogard) | One folder per use case, slices don't share code | DES-VSA-* |
| *Domain-Driven Design* (Eric Evans), [Effective Aggregate Design](https://www.dddcommunity.org/library/vernon_2011/) (Vaughn Vernon) | Bounded contexts, context map, ubiquitous language, aggregates | DES-DDD-* |
| [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457) | The format of every error response | DES-ERR-05 |
| [SOLID](https://en.wikipedia.org/wiki/SOLID), [Law of Demeter](https://en.wikipedia.org/wiki/Law_of_Demeter) | Design principles | DES-PRIN-01 … 05, DES-PRIN-09 |
| [Fowler: Anemic Domain Model](https://martinfowler.com/bliki/AnemicDomainModel.html), [Transaction Script](https://martinfowler.com/eaaCatalog/transactionScript.html) | What the `rich` style avoids, and what the `simple` style is | DES-DOM-02, DES-DOM-03, DES-PRIN-14 |
| [Spring Modulith](https://docs.spring.io/spring-modulith/reference/) | Treats each top-level package as a module and verifies module boundaries in a test | JAVA-STR-01, JAVA-STR-06, JAVA-STR-09, JAVA-LAY-04, JAVA-LAY-05, JAVA-DDD-* |
| [ArchUnit](https://www.archunit.org/) | Tests for layer directions inside a Java feature | JAVA-STR-09, JAVA-LAY-05, JAVA-HEX-05, JAVA-CLEAN-05, JAVA-VSA-05 |
| [eslint-plugin-boundaries](https://github.com/javierbrea/eslint-plugin-boundaries) | Lint rules for layer and feature boundaries in TypeScript | REACT-STR-09, REACT-FLAY-03, NEST-STR-09, NEST-LAY-05, NEST-HEX-05, NEST-CLEAN-05, NEST-VSA-05, NEST-DDD-03 |
| [Tailwind CSS](https://tailwindcss.com/docs) and [shadcn/ui](https://ui.shadcn.com/docs) on [Base UI](https://base-ui.com/) | Classes, theme names, components | UI-*, UI-SHADCN-* |
| [DESIGN.md format](https://github.com/google-labs-code/design.md) (Google Labs) | The parts of `DESIGN.md` | UI-05, FLUTTER-UI-06 |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), level AA | What an accessible app does; contrast | REACT-A11Y-*, UI-06, FLUTTER-UI-05, FLUTTER-A11Y-* |
| [axe-core](https://github.com/dequelabs/axe-core), also [in Playwright](https://playwright.dev/docs/accessibility-testing) | Finds accessibility mistakes in tests | REACT-A11Y-08, TEST-TOOL-01 |
| [eslint-plugin-better-tailwindcss](https://github.com/schoero/eslint-plugin-better-tailwindcss) | Lint rules for classes | UI-03 |
| [React Router](https://reactrouter.com/), data mode | Routes and layouts | REACT-PAGE-* |
| [material_ui](https://pub.dev/packages/material_ui) and [Material 3](https://m3.material.io/) | Widgets and theme of Flutter apps; from which width a rail replaces the bar | FLUTTER-LIB-01, FLUTTER-UI-*, FLUTTER-SCREEN-01 |
| [go_router](https://pub.dev/packages/go_router) | Routes and layouts in Flutter | FLUTTER-SCREEN-* |
| [Riverpod](https://riverpod.dev/) with riverpod_lint | State, and loading again after errors | FLUTTER-STR-03, FLUTTER-SCREEN-05, FLUTTER-LIST-01 |
| [Flutter: accessibility testing](https://docs.flutter.dev/ui/accessibility/accessibility-testing) | The guidelines that widget tests check | FLUTTER-A11Y-07 |
| [React Hook Form](https://react-hook-form.com/) and [Zod](https://zod.dev/) | Forms and their checks | REACT-FORM-* |
| [i18next](https://www.i18next.com/) and [react-i18next](https://react.i18next.com/) | Texts and translations, with types | REACT-I18N-* |
| [TanStack Query](https://tanstack.com/query) | Data from the API, lists with pages | REACT-LIST-02 |
| [Acyclic Dependencies Principle](https://en.wikipedia.org/wiki/Acyclic_dependencies_principle) (Robert C. Martin) | No circles between parts | STR-DEP-* |
| [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | Finds circles between features in TypeScript | STR-DEP-04 |
| [import-linter](https://import-linter.readthedocs.io/) | Contracts for layer and feature boundaries in Python | PY-STR-09, PY-LAY-05, PY-HEX-05, PY-CLEAN-05, PY-VSA-04, PY-DDD-03 |
| [Google Java Style Guide](https://google.github.io/styleguide/javaguide.html) | Javadoc rules; underscores in test method names (§5.2.3) | DOC-CODE-01…08, JAVA-DOC-*, TEST-NAME-02 |
| [Google Python Style Guide](https://google.github.io/styleguide/pyguide.html) | Docstring format and sections | DOC-CODE-01…08, PY-DOC-* |
| [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html) | Which TypeScript symbols get doc comments | DOC-CODE-01…08 |
| [TSDoc](https://tsdoc.org/) | Doc comment syntax for TypeScript | REACT-DOC-*, NEST-DOC-* |
| [Effective Dart: Documentation](https://dart.dev/effective-dart/documentation) | Doc comment style for Dart | FLUTTER-DOC-* |
| [eslint-plugin-jsdoc](https://github.com/gajus/eslint-plugin-jsdoc), [eslint-plugin-tsdoc](https://tsdoc.org/pages/packages/eslint-plugin-tsdoc/) | Lint for missing and malformed doc comments | REACT-DOC-03, NEST-DOC-03 |
| [Ruff](https://docs.astral.sh/ruff/) (`D` rules) | Lint for missing and malformed docstrings | PY-DOC-05 |
| [Checkstyle](https://checkstyle.org/) (Google config) | Lint for missing and malformed Javadoc | JAVA-DOC-04 |
| [C4 model](https://c4model.com/) | Context, container and component diagram levels | DOC-DIA-02, DOC-DIA-03 |
| [Mermaid](https://mermaid.js.org/) | The only diagram format (C4, ER, flowchart, sequence, state) | DOC-DIA-01 … DOC-DIA-08 |
| [mermaid-cli](https://github.com/mermaid-js/mermaid-cli) | Fails CI on Mermaid syntax errors | DOC-DIA-08 |
| [MADR 4.0.0](https://adr.github.io/madr/) | The ADR template, copied unchanged into `rules/documentation/templates/adr.md` | DOC-ADR-03 … DOC-ADR-06 |
| [Standard Readme](https://github.com/RichardLitt/standard-readme) | Section names and order for every README | DOC-REPO-01, DOC-APP-01 … DOC-APP-06 |
| [VitePress](https://vitepress.dev/) | The public docs app | DOC-PUB-02 |
| [vitepress-plugin-mermaid](https://github.com/emersonbottero/vitepress-plugin-mermaid) | Renders Mermaid diagrams in VitePress | DOC-PUB-02, DOC-PUB-09 |
| [Diátaxis](https://diataxis.fr/) | Tutorials, how-to, reference, explanation | DOC-PUB-03 |
| [TypeDoc](https://typedoc.org/), [pdoc](https://pdoc.dev/), [Javadoc](https://docs.oracle.com/en/java/javase/21/javadoc/), [dartdoc](https://dart.dev/tools/dart-doc) | Generated SDK reference per language | DOC-PUB-04 |
| [Google developer documentation style guide](https://developers.google.com/style) | Writing style for public docs | DOC-PUB-08 |
| [Docker Compose](https://docs.docker.com/compose/) | Local stack and server deployments; `compose.yml` naming | DEP-INFRA-04, DEP-LOCAL-*, DEP-SRV-02 |
| [Caddy](https://caddyserver.com/) | Gateway and static file server | DEP-GW-* |
| [Jenkins](https://www.jenkins.io/) (declarative pipeline) | The CI option `jenkins` | DEP-JENKINS-* |
| [Coolify](https://coolify.io/) | The deployment option `coolify` | DEP-COOLIFY-* |
| [Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/) | The deployment option `cloudflare` | DEP-CLOUDFLARE-* |
| [GitHub Pages](https://docs.github.com/en/pages), [gh-pages](https://github.com/tschaub/gh-pages) | The deployment option `github-pages` | DEP-PAGES-* |
| [Postgres image](https://hub.docker.com/_/postgres), [MongoDB image](https://hub.docker.com/_/mongo) | First-start scripts, data folders | DEP-DB-* |
| [SeaweedFS](https://github.com/seaweedfs/seaweedfs) | Self-hosted S3 storage | DEP-FILE-04 |
| [ClamAV](https://docs.clamav.net/) | The file scan option `clamav`: its container, limits and protocol | DEP-CLAMAV-* |
| [EICAR test file](https://www.eicar.org/download-anti-malware-testfile/) | The harmless text that every scanner finds | DEP-SCAN-05 |
| [rclone](https://rclone.org/) | Copying, mirroring and encrypting backups | DEP-BAK-* |
| [supercronic](https://github.com/aptible/supercronic) | Cron for containers | DEP-BAK-04 |
| [Flyway](https://documentation.red-gate.com/flyway), [Alembic](https://alembic.sqlalchemy.org/) | Migration tools for Java and Python | DEP-MIG-05 |
| [Semantic Versioning](https://semver.org/) | Version numbers | REL-VER-*, CLS-TYPE-04 |
| [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) | The format of `CHANGELOG.md` | REL-LOG-01 |
| [Android: version your app](https://developer.android.com/studio/publish/versioning) | The build number on phones and its limit | REL-VER-05b |
| [Android: sign your app](https://developer.android.com/studio/publish/app-signing), [Flutter: Android release](https://docs.flutter.dev/deployment/android) | The signing key, and Play App Signing | DEP-SIGN-* |
| [Google Play Console help](https://support.google.com/googleplay/android-developer), [App Store Connect help](https://developer.apple.com/help/app-store-connect/), [Flutter: iOS release](https://docs.flutter.dev/deployment/ios) | Accounts, test tracks, reviews and rollouts | DEP-STORE-* |
| [Android developer verification](https://developer.android.com/developer-verification) | Who may send out Android apps. Its dates still change | DEP-APK-06 |
| [Forgejo](https://forgejo.org/docs/latest/) | The options `forgejo` for the repository, and `forgejo-actions` for the CI | REPO-*, DEP-CI-FORGEJO-* |
| [Forgejo packages](https://forgejo.org/docs/latest/user/packages/) | The options `forgejo` for images and libraries | DEP-REG-FORGEJO-*, DEP-PKG-FORGEJO-* |
| [CNCF Distribution](https://distribution.github.io/distribution/) | The registry option `docker-registry` | DEP-REG-OWN-* |
| [GitHub Packages](https://docs.github.com/en/packages) | The registry option `ghcr`, the package option `github-packages` | DEP-REG-GHCR-*, DEP-PKG-GITHUB-* |
| [Docker Hub](https://docs.docker.com/docker-hub/) | The registry option `docker-hub` | DEP-REG-HUB-* |
| [pgweb](https://github.com/sosedoff/pgweb), [mongo-express](https://github.com/mongo-express/mongo-express), [Redis Insight](https://redis.io/docs/latest/operate/redisinsight/), [Memgraph Lab](https://memgraph.com/docs/memgraph-lab) | The database viewers | DEP-VIEW-* |
| [npm](https://docs.npmjs.com/), [PyPI](https://docs.pypi.org/), [Maven Central](https://central.sonatype.org/), [pub.dev](https://dart.dev/tools/pub/publishing) | Public package registries | DEP-PKG-* |
| [Prettier](https://prettier.io/) | TypeScript, JSON, YAML, Markdown formatter | STYLE-FMT-01, STYLE-FMT-04 |
| [Ruff formatter](https://docs.astral.sh/ruff/formatter/) | Python formatter | STYLE-FMT-01 |
| [google-java-format](https://github.com/google/google-java-format), [Spotless](https://github.com/diffplug/spotless) | Java formatter and the Gradle plugin that runs it | STYLE-FMT-01 |
| [dart format](https://dart.dev/tools/dart-format) | Dart formatter | STYLE-FMT-01 |
| [PEP 8](https://peps.python.org/pep-0008/) | Python naming | STYLE-NAME-01 |
| [oxlint](https://oxc.rs/docs/guide/usage/linter) | The TypeScript linter | QUAL-LINT-01, QUAL-LINT-07 |
| [typescript-eslint](https://typescript-eslint.io/users/configs/#strict-type-checked), `strict-type-checked` | Which strict rules are on | QUAL-LINT-01 |
| [TypeScript 7](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) | Versions 6 and 7 side by side | QUAL-LINT-08 |
| [eslint-plugin-sonarjs](https://github.com/SonarSource/SonarJS/tree/master/packages/jsts/src/rules) | Cognitive complexity and names for TypeScript | QUAL-CPLX-02, STYLE-NAME-09 |
| [complexipy](https://github.com/rohaquinlop/complexipy) | Cognitive complexity for Python | QUAL-CPLX-02 |
| [PMD](https://pmd.github.io/) | Java static analysis, cognitive complexity | QUAL-LINT-01, QUAL-CPLX-02 |
| [mypy](https://mypy-lang.org/) | Python type checking | QUAL-LINT-02 |
| [flutter_lints](https://pub.dev/packages/flutter_lints) | Dart and Flutter lint preset | QUAL-LINT-01 |
| [SonarQube](https://www.sonarsource.com/products/sonarqube/), [SonarQube for IDE](https://www.sonarsource.com/products/sonarlint/) | Optional quality gate, editor plugin | QUAL-SONAR-* |
| [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf) (G. Ann Campbell, SonarSource) | Definition of the metric | QUAL-CPLX-01 |
| [Google engineering practices: code review](https://google.github.io/eng-practices/review/) | What a reviewer checks | QUAL-REV-03 |
| [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) | The format of commit messages | GIT-MSG-* |
| [Lefthook](https://lefthook.dev/) | Git hooks for every language | QUAL-HOOK-*, GIT-MSG-06 |
| [knip](https://knip.dev/), [vulture](https://github.com/jendrikseipp/vulture), [deptry](https://deptry.com/), [dependency-analysis](https://github.com/autonomousapps/dependency-analysis-gradle-plugin), [dependency_validator](https://pub.dev/packages/dependency_validator) | Unused code and dependencies | QUAL-DEAD-01 |
| [jscpd](https://github.com/kucherenko/jscpd) | Copy-paste detection, all languages | QUAL-DUP-01, CLS-LIM-03 |
