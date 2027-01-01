# web

The web app in which the people of an organization chat and call.

## Install

From the root of the repo:

```bash
pnpm install
pnpm build      # also the packages that the app uses
```

## Usage

With the API running (`apps/api`):

```bash
pnpm --filter @newstarters/talk-web dev      # http://localhost:5173
pnpm --filter @newstarters/talk-web test     # Vitest against a made-up API, with coverage
pnpm --filter @newstarters/talk-web lint     # types and linter
pnpm --filter @newstarters/talk-web build    # into dist/
```

## Configuration

`/config.js`, which the app's Caddy answers from its environment ([DEP-GW-05](../../docs/guide/rules/infrastructure/gateway-caddy.md)),
so one image runs on every server. On a developer's computer it is [`public/config.js`](public/config.js).

| Variable         | Required | Description                                                                                    |
| ---------------- | -------- | ---------------------------------------------------------------------------------------------- |
| `PLATFORM_NAME`  | yes      | What the platform is called, in every title and text                                           |
| `API_URL`        | yes      | The address of `apps/api`                                                                      |
| `ENVIRONMENT`    | yes      | `local`, `staging` or `production`                                                             |
| `GLITCHTIP_DSN`  | no       | Where errors are reported. Without it, nothing is sent                                         |
| `MONITORING_OFF` | no       | `true`: nothing is sent, also with a DSN. `false`: without a DSN the container stays unhealthy |

## How to add a page

Read the files of one page in this order (the account as the example):

1. `src/app/router.tsx`: its address. `RequirePermission` around it when not everybody may open it.
2. `src/features/<feature>/index.ts`: the loader that the router calls.
3. `presentation/<name>-page.tsx`: what is on the page, and its loading, empty and failed states.
4. `presentation/<part>.tsx`: its cards and forms. A form is React Hook Form with `TextField` and `FormFooter`.
5. `data/<name>-queries.ts` and `<name>-schemas.ts`: what is loaded and sent, over `@/shared/http` only.
6. `domain/`: rules without React, each with a unit test.
7. `test/integration/<feature>/<name>.int.test.tsx`: the page in the whole app, with `asUser()`. Its address also goes
   into `test/integration/app/accessibility.int.test.tsx`.

A place in the menu is a line of `features/shell/domain/navigation.ts`, with its icon in `presentation/menu-icons.ts`.

**A text** goes into all four files of `src/locales/`, under the feature's name. A missing one doesn't compile. Kurmanji is informal
("tu"). A new text is also listed in [`new-texts.md`](../../docs/migration/new-texts.md) for a native reader.

## Old addresses

`/login`, `/admin/*` and `/c/<id>` of the version before lead to their new pages
([`src/app/old-addresses.tsx`](src/app/old-addresses.tsx)).

## Notifications and working without a connection

A service worker (`/sw.js`, built by [`vite.sw.config.ts`](vite.sw.config.ts) after the app) shows notifications and keeps
the app's own files, so that it opens without a connection and can be installed. It never keeps an answer of the API. It is
only in a build: on a developer's computer, `pnpm build` and `pnpm preview`. See
[`features/notifications`](src/features/notifications/README.md).

The manifest with the platform's name is answered by the app's Caddy, like `/config.js`
([`public/manifest.webmanifest`](public/manifest.webmanifest) is the developer's one).

## Live and without a connection

The administration loads its lists again when the server says that members or invitations changed. The chat works without a connection while the app is open: the read history, the drafts, the contacts and what waits to
be sent are in IndexedDB, until the logout.

## Contributing

See [Contributing](../../README.md#contributing) in the root README.

## License

UNLICENSED
