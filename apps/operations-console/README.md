# operations-console

The web app of the platform's own staff: customers, users, plans and the switches.

## Install

From the root of the repo:

```bash
pnpm install
pnpm build      # also the packages that the app uses
```

## Usage

With the API running (`apps/api`):

```bash
pnpm --filter @newstarters/talk-operations-console dev      # http://localhost:5174
pnpm --filter @newstarters/talk-operations-console test     # Vitest against a made-up API, with coverage
pnpm --filter @newstarters/talk-operations-console lint     # types and linter
pnpm --filter @newstarters/talk-operations-console build    # into dist/
```

## Configuration

`/config.js`, which the app's Caddy answers from its environment ([DEP-GW-05](../../docs/guide/rules/infrastructure/gateway-caddy.md)),
so one image runs on every server. On a developer's computer it is [`public/config.js`](public/config.js).

| Variable         | Required | Description                                                                                    |
| ---------------- | -------- | ---------------------------------------------------------------------------------------------- |
| `PLATFORM_NAME`  | yes      | What the platform is called, in every title and text                                           |
| `API_URL`        | yes      | This app's own address: the gateway passes the login and `/v1/operations` on to `apps/api`     |
| `ENVIRONMENT`    | yes      | `local`, `staging` or `production`                                                             |
| `GLITCHTIP_DSN`  | no       | Where errors are reported. Without it, nothing is sent                                         |
| `MONITORING_OFF` | no       | `true`: nothing is sent, also with a DSN. `false`: without a DSN the container stays unhealthy |

Nobody sees chats, files or recordings here, and nobody can sign in as somebody else ([ADR 0006](../../docs/adr/0006-recordings-belong-to-the-organization.md)).

## How to add a page

Read the files of one page in this order (the account as the example):

1. `src/app/router.tsx`: its address, and the `crumb` of its route when it has pages below it.
2. `src/features/<feature>/index.ts`: the loader that the router calls.
3. `presentation/<name>-page.tsx`: what is on the page, and its loading, empty and failed states.
4. `data/<name>-queries.ts` and `<name>-schemas.ts`: what is loaded and sent, over `@/shared/http` only.
5. `domain/`: rules without React, each with a unit test.
6. `test/integration/<feature>/<name>.int.test.tsx`: the page in the whole app, with `asSuperAdmin()`. Its address also goes
   into `test/integration/app/accessibility.int.test.tsx`.
7. `features/shell/domain/navigation.ts`: `isBuilt` turns its entry in the menu on.

**A text** goes into all four files of `src/locales/`, under the feature's name. A missing one doesn't compile. A new text is also
listed in [`new-texts.md`](../../docs/migration/new-texts.md) for a native reader.

## Contributing

See [Contributing](../../README.md#contributing) in the root README.

## License

UNLICENSED
