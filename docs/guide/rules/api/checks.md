# Checks

Part of [API and Contracts](index.md).

Every check runs in `scripts/verify.sh` and in CI on every branch.

## API-CHK-01 Lint

```sh
npx @redocly/cli lint contracts/openapi.yaml
```

`redocly.yaml` at the repo root, from [the template](../../../../redocly.yaml), adds this topic's
conventions to Redocly's `recommended` rules.

## API-CHK-02 Error catalog

The `contracts` part of [`guide check`](../../project-file.md#enforcement) fails when a
catalog entry misses a field or has a status that isn't an HTTP status, a code isn't `UPPER_SNAKE`,
a shared code is missing (DES-ERR-02, 03), or the spec's `ErrorCode` enum differs from the catalog
(API-ERR-01).

## API-CHK-03 Breaking changes

`verify.sh` takes `contracts/` as it was in the last release (the newest git tag) and compares each spec with it:

```sh
oasdiff breaking <the released spec> contracts/openapi.yaml --fail-on ERR
```

It fails on a breaking change (API-VER-02). Adding fields or endpoints passes. A spec that isn't in the last release is
skipped, and before version `1.0.0` breaking changes are only shown.

## API-CHK-04 Contract tests

[Schemathesis](https://schemathesis.readthedocs.io) reads the spec, makes some hundred requests from it, right and wrong ones, and fails when an answer doesn't match: a status that isn't in
the spec, a missing field, a valid request that is refused, or an error code that the `ErrorCode` enum doesn't list. It works the same for every backend stack.

- **API-CHK-04a** It is one of the integration tests, `test/integration/contract/`. So the command of [TEST-RUN-01](../testing/running-tests.md) runs it, `scripts/verify.sh` before a push, and CI on every
  branch. No script of its own starts it.
- **API-CHK-04b** The test starts the real app on a free port, with the test database, and then Schemathesis as a command: `uvx schemathesis==<version>`. `uvx` is part of [uv](https://docs.astral.sh/uv/), so uv must be
  installed, also in CI. `spawn uvx ENOENT` means that it isn't. Templates for NestJS: [templates/nestjs/contract/](templates/nestjs/contract/contract.int.test.ts). They use the `startApp()` of [TEST-TOOL-03](../testing/tools.md).
- **API-CHK-04c** It has a **login that may do everything**, such as an administrator's. Without one, every answer is `401`, and nothing behind the login is tested. `fail-on = ["missing_auth"]` in
  [schemathesis.toml](templates/nestjs/contract/schemathesis.toml) makes that a failure.
- **API-CHK-04d** The login is set under `[auth.openapi.<scheme>]`, with the scheme's name in the spec, and never as a header. Only then does Schemathesis know which requests must be refused.
- **API-CHK-04e** With a session in a cookie, it also sends the web app's `Origin`. Without it, every change is refused as one from another website ([SEC-HTTP-06](../security/http.md)).
- **API-CHK-04f** `seed` is a fixed number, so a failure comes back until it is repaired. `max-examples` keeps it below half a minute.

What it finds in a new project is nearly always the spec: an object in a request without `additionalProperties: false`, or a limit that is in the code only (API-CON-03f, 03g).

## API-CHK-05 Generated files are up to date

```sh
scripts/generate.sh && git diff --exit-code
```

`verify.sh` does the same, but also works while you have changes that aren't committed. It fails when a committed generated file (the error constants, API-ERR-02a) doesn't match the
contracts.

## API-CHK-06 What was tested

- The Redocly config was run with Redocly CLI 2.98: a valid spec passes, and a spec breaking
  five conventions (path without `/v1/`, non-kebab-case path, snake_case `operationId` and field,
  lowercase enum value) fails with one error each.
- `oasdiff` 1.46 passed an added optional field and failed a removed required field and a removed
  endpoint.
- `guide check` passed a valid catalog and reported each kind of problem in a broken one.
- `generate-errors.sh` output was compiled or analysed: TypeScript (`tsc --strict`), Python
  (imported), Java (`javac`), Dart (`dart analyze`, no issues).
- orval 8.55 generated the React Query hooks, MSW handlers and the `ErrorCode` constant from a
  sample spec; openapi-generator 7.28 generated a `dart-dio` client from it. The generated clients
  were not compiled here.
- Schemathesis 4.36.5 with the templates, against a NestJS app with 7 endpoints (2026-12-25): about 600 requests in 12 seconds, and 27 for the whole test. It found an amount of money without
  `additionalProperties: false`, a limit that didn't fit the total of an order, and passed after both were corrected in the spec. A login that doesn't work made it fail. Not tried: tokens, FastAPI and Spring Boot.
