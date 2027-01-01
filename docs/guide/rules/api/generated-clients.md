# Generated Clients

Part of [API and Contracts](index.md).

## API-GEN-01 Clients are generated, never written by hand

Any app that calls one of our APIs uses a client generated from the spec (STR-03c, TECH-LIB-02b).
Request and response types are never copied or written by hand.

## API-GEN-02 The generators

| Client | Generator | Produces |
|---|---|---|
| React | orval, `client: "react-query"`, `httpClient: "fetch"`, `mock: true` | Types, fetch functions, TanStack Query hooks (`useGetOrder`, `useCancelOrder`), MSW handlers with fake data |
| NestJS (calling another of our APIs) | orval, `client: "fetch"` | Types and fetch functions |
| Flutter | openapi-generator, `dart-dio`, `serializationLibrary=json_serializable` | Types, an API class per tag (`OrdersApi`) on dio |
| FastAPI (calling another of our APIs) | datamodel-code-generator, `TypedDict`s | Types. The calls are a small `httpx` client of our own |
| Spring Boot (calling another of our APIs) | openapi-generator, `java` with `library=restclient` | Types and an API class per tag |

openapi-generator's own client for Python isn't used: version 7.29 refuses a code or an event type that it doesn't know, against API-VER-02, and sends every field that was left out as `null`.

The React app's MSW handlers come from the same spec as the hooks, so the tests' fake API always
matches the real one (TEST-TOOL-03).

React (`orval.config.ts` in the SDK package):

```ts
import { defineConfig } from "orval";

export default defineConfig({
  shop: {
    input: "../../contracts/openapi.yaml",
    output: {
      target: "./src/generated/shop.ts",
      client: "react-query",
      httpClient: "fetch",
      mock: true, // needs the dev dependencies msw and @faker-js/faker
      override: {
        mutator: { path: "./src/api-fetch.ts", name: "apiFetch" }, // API-GEN-05
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  },
  shopSchemas: {
    input: "../../contracts/openapi.yaml",
    output: { target: "./src/generated/shop.zod.ts", client: "zod" }, // API-GEN-06
  },
});
```

## API-GEN-03 Where clients live

| Repo | Where |
|---|---|
| Monorepo | One package per API and language: `packages/sdk-<api>-ts`, `packages/sdk-<api>-dart` |
| Single-app repo | `src/shared/http/generated/` (TypeScript), `lib/shared/http/generated/` (Dart) |

In TypeScript, the same files stand next to each other in both places, `packages/sdk-api-ts/src/` or `src/shared/http/`:

| File | What it is |
|---|---|
| `generated/` | What orval writes |
| [`api-fetch.ts`](../../choices/stack/react/templates/http/api-fetch.ts), [`load-again.ts`](../../choices/stack/react/templates/http/load-again.ts) | From the React templates (API-GEN-05) |
| `index.ts` | `export * from "./generated/shop";`<br>`export { ApiError } from "./api-fetch";`, with a login also `apiFetch`<br>`export { loadAgain } from "./load-again";` |
| `schemas.ts` | `export * from "./generated/shop.zod";` (API-GEN-06). Apart from `index.ts`, so that Zod isn't in the first download |

- **API-GEN-03a** Generated clients are not committed; they are generated in the build (STR-11b) by the package's `generate` script.
  Dart is the exception: its generated files are committed ([FLUTTER-STR-07](../../choices/stack/flutter/index.md)), because pub publishes the folder as it is.
- **API-GEN-03b** The package also has a `build` script that does the same. The app's image is made with `pnpm --filter "{./apps/web}..." build`, which runs
  `build` in every package that the app needs, and nothing else. Without it, the image is built without a client.
- **API-GEN-03c** In a React app of a monorepo, `src/shared/http/` has two files that pass the package on, and everything else imports from there. So the
  app's code and the guide's templates are the same in both kinds of repo:

```ts
// apps/web/src/shared/http/index.ts
export * from "@shop/sdk-api";

// apps/web/src/shared/http/schemas.ts
export * from "@shop/sdk-api/schemas";
```

```json
{
  "name": "@shop/sdk-api",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./schemas": "./src/schemas.ts"
  },
  "scripts": {
    "generate": "orval --config orval.config.ts",
    "build": "pnpm generate"
  }
}
```

## API-GEN-04 One command generates everything

`scripts/generate.sh` runs every generator of the repo in order: the error constants
(API-ERR-02), then the clients. Developers and agents run it after changing anything in
`contracts/`; CI runs it before the build and fails if a committed generated file changed
(API-CHK-05).

## API-GEN-05 A failed call throws

`fetch` doesn't treat a 404 or a 500 as an error, and neither does the client that orval generates: `useCreateOrder` would report a refused order as
created. In React, every call therefore goes through [`apiFetch`](../../choices/stack/react/templates/http/api-fetch.ts). It returns the body of a good answer, and throws an `ApiError` for
everything else, with `status`, `code`, `errors` and `traceId` (DES-ERR-08a). When no answer came, the code is `NO_CONNECTION`.

- **API-GEN-05a** `apiFetch` is set as orval's `mutator`, and `includeHttpResponseReturnType` is `false`. The generated types then say that errors are `ApiError`s.
- **API-GEN-05b** Nothing else in the app calls `fetch` for our API. The one client that isn't generated is Better Auth's, for `/api/auth/`, which isn't in the
  contract. It sends its requests through `apiFetch` too ([REACT-LOGIN-01](../../choices/stack/react/login.md)).
- **API-GEN-05c** What all calls need, such as a header, is added in `apiFetch`.
- **API-GEN-05d** In Flutter, dio throws by itself. [`ApiErrorInterceptor`](../../choices/stack/flutter/templates/lib/shared/errors/api_error.dart) turns its
  `DioException` into an `ApiError` with `code`, `fields` and `traceId`. The dio of every generated client has it, and `hasNoAnswer` says that no
  answer came.
- **API-GEN-05e** The address is `window.__CONFIG__.apiUrl` ([DEP-GW-05](../infrastructure/gateway-caddy.md)), and the paths come from the spec, which has the `/v1` in them
  (API-VER-01). So `orval.config.ts` has no `baseUrl`: with one, calls would go to `/v1/v1/orders`.
- **API-GEN-05f** `apiFetch` sends the login cookie along (`credentials: "include"`), because the API is on another address than the web app. The API must allow
  that ([SEC-HTTP-04e](../security/http.md)).
- **API-GEN-05g** An answer with text that isn't JSON is an error, also with status 200. With a wrong address, the web app's own server answers every path with
  `index.html`, and that must not look like an empty list.

## API-GEN-06 The web app gets the API's checks too

orval's `zod` client writes a schema for every request, with the limits of the spec: `maxLength`, `minimum`, `format`. Forms are built on them
([REACT-FORM-02](../../choices/stack/react/forms.md)), so nobody types a limit twice.

- **API-GEN-06a** The app's `vite.config.ts` says that making a schema has no side effect. A bundler can't know that by itself, so without this line one
  schema brings all of them into the first download. With a large API that was 930 KB instead of 80 KB:

```ts
build: { rolldownOptions: { treeshake: { manualPureFunctions: ["zod"] } } },
```
