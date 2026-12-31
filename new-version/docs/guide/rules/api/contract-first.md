# Contract-First

Part of [API and Contracts](index.md).

## API-CON-01 The spec comes first

Every HTTP API is described in an OpenAPI 3.1 spec that is written **before** the code:

1. The endpoint is added to the spec on the issue's branch.
2. The owner reviews the spec diff: names, status codes, errors, breaking changes (API-VER-02).
3. Clients are generated from it (API-GEN), so frontend work starts against generated mocks while
   the backend is built.
4. The backend implements it. The contract tests (API-CHK-04) fail until the app matches the spec.

The spec is the brief for whoever implements it, person or AI agent. Code that differs from the
spec is a bug in the code, not a reason to edit the spec afterwards.

## API-CON-02 Where contracts live

| Repo | Spec | Error catalog |
|---|---|---|
| One API | `contracts/openapi.yaml` | `contracts/errors.yaml` |
| Several APIs | `contracts/<app>/openapi.yaml` (`contracts/api-billing/openapi.yaml`) | `contracts/<app>/errors.yaml` |

`<app>` is the app's folder name (STR-03d). An API another team owns is copied into
`contracts/external/<name>/` at a tagged version and never edited.

## API-CON-03 What the spec contains

- **API-CON-03a** Every operation has an `operationId` (camelCase verb + noun: `getOrder`,
  `cancelOrder`), a `summary`, a `description` and one tag: the feature it belongs to (`orders`).
- **API-CON-03b** Every operation lists every status it can return, including its 4xx errors, with
  `application/problem+json` and the `Problem` schema (DES-ERR-05).
- **API-CON-03c** Request and response bodies are named schemas in `components/schemas`, not inline
  objects, so generated clients get readable type names.
- **API-CON-03d** Descriptions are written for the client developer, because the public API
  reference is generated from them (DOC-PUB-01).
- **API-CON-03e** The spec has `info.version` (the API's version) and the security scheme it uses.
- **API-CON-03f** Every object in a **request** body has `additionalProperties: false`, also an object inside another one, because the app refuses unknown fields
  ([SEC-IO-01c](../security/input-and-output.md)). Objects in responses don't have it: a new field in an answer must not break a client. So what is in both, such as an amount of money, is two schemas.
- **API-CON-03g** The limits of a request aren't copied into responses. When a price is at most 100,000, the total of an order may still be more.

## API-CON-04 Big specs are split by feature

A spec over about 1,500 lines is split: `openapi.yaml` keeps `info`, `servers` and `$ref`s to one
file per feature (`contracts/paths/orders.yaml`, `contracts/schemas/orders.yaml`). The tools read
`openapi.yaml` and follow the references.

## API-CON-05 The spec is linted

Redocly CLI lints every spec with [templates/redocly.yaml](../../../../redocly.yaml) at the repo root:
the `recommended` rules plus the conventions of this topic (kebab-case paths, `/v1/` prefix,
camelCase `operationId` and fields, `UPPER_SNAKE` enum values, a 4xx response and `x-internal` on every operation).
