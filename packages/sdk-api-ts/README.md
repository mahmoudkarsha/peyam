# sdk-api-ts

The TypeScript client of the API for our own web apps, generated from the contract.

## Install

```bash
CI=true pnpm install --ignore-scripts
pnpm --filter @newstarters/talk-sdk-api generate   # writes src/generated/, which isn't in git
```

## Usage

```ts
import { useGetMe } from "@newstarters/talk-sdk-api";

const me = useGetMe(); // me.data, and me.error as an ApiError with `code`, `errors` and `traceId`
```

The API's address comes from `window.__CONFIG__.apiUrl`. The login cookie goes along. A failed call throws an `ApiError`; a `code` that the
app doesn't know goes to its `default`. Give TanStack Query `loadAgain` as its default for queries.

```ts
// Request options: what every call takes as its last argument, and every hook as `request`.
await createOrganization(organization, { headers: { "Idempotency-Key": key } });

// A list with "Show more".
useInfiniteQuery({
  queryKey: [...getListAuditLogEntriesQueryKey(), "infinite"],
  queryFn: ({ pageParam, signal }) =>
    listAuditLogEntries({ cursor: pageParam }, { signal }),
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (page) => page.nextCursor,
});
```

## API

| Import                              | What it has                                                                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `@newstarters/talk-sdk-api`         | Types, calls, query keys and hooks of every operation; `ApiError`, `apiFetch`, `apiUrl`, `loadAgain` |
| `@newstarters/talk-sdk-api/schemas` | Zod schemas of the requests and answers, for forms                                                   |
| `@newstarters/talk-sdk-api/mocks`   | MSW handlers with made-up data, for tests. Call `server.listen()` before the first request           |

An app's bundle has only the operations that it imports, so the web app doesn't carry those of the console.

`orval.config.ts` puts the contract into one document before orval reads it.

## Contributing

See [Contributing](../../README.md#contributing) in the root README.

## License

UNLICENSED
