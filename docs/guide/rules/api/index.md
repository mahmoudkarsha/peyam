# API and Contracts

How HTTP APIs are designed, described and kept in sync with their clients. The spec in
`contracts/` is written first and is the source of truth (STR-03c); code, clients, mocks, error
constants and the public API reference all come from it.

## Contents

| # | File | Covers | Rules |
|---|---|---|---|
| 1 | [Contract-first](contract-first.md) | Spec before code, where contracts live, what a spec contains | API-CON-* |
| 2 | [Design conventions](design-conventions.md) | URLs, methods, status codes, JSON, lists, retries | API-DES-* |
| 3 | [Versioning](versioning.md) | `/v1`, what is breaking, retiring old versions | API-VER-* |
| 4 | [Error codes](errors.md) | The `ErrorCode` enum in the spec, generated constants | API-ERR-* |
| 5 | [Generated clients](generated-clients.md) | orval, openapi-generator, where clients live | API-GEN-* |
| 6 | [Checks](checks.md) | Lint, catalog, breaking changes, contract tests | API-CHK-* |
| 7 | [Public and internal endpoints](public-and-internal.md) | One API for our apps and customers' programs | API-PUB-* |
| 8 | [Streams and live connections](streaming.md) | Answers in pieces, WebSockets | API-STR-*, API-LIVE-* |

The error catalog itself (`contracts/errors.yaml`) and the Problem Details response are in
[DES-ERR](../design/error-handling.md).

## At a glance

```text
contracts/openapi.yaml ──┬─> backend implements it ──> Schemathesis checks the app matches
contracts/errors.yaml ───┼─> ErrorCode constants (ts, py, java, dart) + public error page
                         ├─> React: types, TanStack Query hooks, MSW mocks (orval)
                         ├─> Flutter: dio client (openapi-generator)
                         └─> public API reference (DOC-PUB-01)
```

## Templates

| Template | Copy to | Does |
|---|---|---|
| [redocly.yaml](../../../../redocly.yaml) | `redocly.yaml` | Lint rules for every spec (API-CHK-01) |
| [send-events.ts](templates/nestjs/streaming/send-events.ts) | `src/shared/streaming/` | Sends a stream of events (API-STR-04), NestJS |
| [contract/](templates/nestjs/contract/contract.int.test.ts) | `test/integration/contract/` | Contract tests with a login (API-CHK-04), NestJS |
| [generate-errors.sh](../../../../scripts/generate-errors.sh) | `scripts/` | Writes `ErrorCode` constants and the error docs page from a catalog (API-ERR-02) |

## Enforcement

Redocly lint, `guide check`, `oasdiff breaking` and the generated-files check run in
`scripts/verify.sh` and in CI on every branch. Schemathesis runs with the
integration tests. What was run while writing this topic is listed in [API-CHK-06](checks.md).
