# Migration of sdk-api-dart

New: the client for the API, generated from `contracts/openapi.yaml`.

## Modules

| Module       | Old code                                            | New code                | Needs | Tests pass on the old version | Moved, the same tests pass |
| ------------ | --------------------------------------------------- | ----------------------- | ----- | ----------------------------- | -------------------------- |
| sdk-api-dart | `apps/mobile/lib/core/api.dart`, `core/models.dart` | `packages/sdk-api-dart` | –     | [ ]                           | [ ]                        |

## Good to know

The apps that use it prove that it works: it has no users of its own.
