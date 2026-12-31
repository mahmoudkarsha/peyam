# Migration of sdk-api-ts

New: the client for the API, generated from `contracts/openapi.yaml`.

## Modules

| Module     | Old code                                        | New code              | Needs | Tests pass on the old version | Moved, the same tests pass |
| ---------- | ----------------------------------------------- | --------------------- | ----- | ----------------------------- | -------------------------- |
| sdk-api-ts | `packages/shared` and `apps/web/src/lib/api.ts` | `packages/sdk-api-ts` | –     | [ ]                           | [ ]                        |

## Good to know

The apps that use it prove that it works: it has no users of its own.
