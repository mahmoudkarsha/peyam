# Libraries

Part of [Tech Stack](index.md).

## TECH-LIB-01 One library per job

For each job, every app of a stack uses the library in this table. Another one needs an ADR.

**Backends**

| Job | NestJS | FastAPI | Spring Boot |
|---|---|---|---|
| Request validation | `class-validator` + `class-transformer` (global `ValidationPipe`) | Pydantic v2 | Jakarta Bean Validation (`@Valid`) |
| Configuration | `@nestjs/config`, validated at start-up | `pydantic-settings` | `@ConfigurationProperties` records, `@Validated` |
| Calling other HTTP APIs | Built-in `fetch`, or the provider's official SDK | httpx (async) | `RestClient` |
| Mapping objects | Hand-written mapper functions | Hand-written mapper functions | MapStruct |
| Uploaded files ([DEP-FILE-02](../../choices/storage/index.md)) | `@aws-sdk/client-s3` | `boto3` | AWS SDK for Java 2.x |
| The type of a file, from its content ([SEC-IO-05b](../security/input-and-output.md)) | `file-type` | `filetype` | Apache Tika (`tika-core`) |
| Saving photos again ([DEP-FILE-16](../../choices/storage/serving.md)) | `sharp` | Pillow | Thumbnailator |
| Looking for viruses ([DEP-SCAN](../../choices/file-scan/index.md)) | Our own small class: the protocol is one command | The same | The same |
| Logging in ([AUTHN-02](../../choices/authentication/index.md)) | Better Auth | The token of the login service | Spring Security |
| Roles and permissions ([AUTHZ-ROLE](../../choices/authorization/roles.md)) | Better Auth | The permissions in the token | Spring Security |
| Timeouts, trying again ([DES-CALL](../design/calls-to-other-systems.md)) | cockatiel | stamina | Spring's `@Retryable`, Resilience4j for a circuit breaker |
| Sending emails ([DES-MAIL](../design/email.md)) | nodemailer | aiosmtplib | `spring-boot-starter-mail` |
| Jobs in Postgres (ASYNC-DB) | pg-boss | Procrastinate | db-scheduler |
| Messages over RabbitMQ (ASYNC-RABBIT) | rabbitmq-client | aio-pika | Spring AMQP |
| Events over Kafka (ASYNC-KAFKA) | @platformatic/kafka | aiokafka | Spring Kafka |
| Calls over gRPC (SYNC-GRPC) | @grpc/grpc-js, ts-proto | grpcio | Spring Boot's gRPC starters |
| Domain events in-process | `@nestjs/event-emitter` | The dispatcher in `shared/events/` | Spring events + Spring Modulith |
| Data access | [Data access](data-access.md) | [Data access](data-access.md) | [Data access](data-access.md) |

**Frontends**

| Job | React | Flutter |
|---|---|---|
| Server state (fetching, caching) | TanStack Query | Riverpod (`AsyncNotifier`, `FutureProvider`) |
| Screen and app state | React state and context; Zustand for state several features share | Riverpod |
| Routing | React Router | go_router |
| Look ([web](../../choices/styling/index.md), [Flutter](../../choices/stack/flutter/styling.md)) | Tailwind CSS, with shadcn on Base UI and lucide icons, or alone | Material 3 from the package `material_ui`, with a `ThemeData` |
| Forms | React Hook Form + Zod | Flutter's `Form`, inside our `AppForm` ([forms](../../choices/stack/flutter/forms.md)) |
| Lists and tables | shadcn's table; TanStack Table when users select rows or change columns | Our `PagedListView` ([lists](../../choices/stack/flutter/lists.md)); Flutter's `DataTable` for short tables |
| Small settings on the device, such as light or dark | `localStorage` | shared_preferences. Never for tokens |
| Calling our APIs | The SDK generated from `contracts/openapi.yaml` ([API-GEN](../api/generated-clients.md)) | The SDK generated from `contracts/openapi.yaml`, on dio |
| Immutable models, JSON | TypeScript `readonly` types | freezed + json_serializable |
| Translations | react-i18next | `flutter_localizations` + gen-l10n (`.arb` files) |

## TECH-LIB-02 Library rules

- **TECH-LIB-02a** No Lombok in Java: records and IDE-generated code cover what it does, without an
  annotation processor that changes the language.
- **TECH-LIB-02b** No `any`-typed HTTP calls in frontends: our APIs are called only through the
  generated SDK, so a contract change breaks the build, not production.
- **TECH-LIB-02c** Utility grab-bags (lodash, Guava, Apache Commons) are not added for one
  function; the standard library or a small function in `shared/` does it.
- **TECH-LIB-02d** Logging, metrics and tracing libraries are set in
  [rules/observability](../observability/index.md). The library for logging in is in the table above, and it also hashes the passwords.
