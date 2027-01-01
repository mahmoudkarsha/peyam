# React: pages, layouts and routes

For every web app. Goes with the [React stack](index.md) and [styling](../../styling/index.md). What is on the pages: [forms](forms.md) and
[lists](lists.md). Everyone can use them: [accessibility](accessibility.md).

## How it works

A **route** connects an address to a page. A **layout** is what stays on the screen while the pages change: the sidebar, the top bar, the width of the
content. In React Router, a layout is a route too, one without an address of its own, with the pages as its children:

```
/orders/42

AppLayout                  sidebar, user menu               app/layouts/app-layout.tsx
└── <Outlet />             ← the page appears here
    └── OrderPage          PageHeader + content             features/orders/presentation/order-page.tsx
```

So a page never draws a sidebar and can't forget it either. All pages in one layout look alike, because the parts they share exist only once.

We use React Router in **data mode** (`createBrowserRouter`), as a library inside a Vite app. Its framework mode wants to own the build and the folders.
Loading data stays with TanStack Query ([REACT-FLAY-02](../../architecture/feature-layered/react.md)), so routes have no `loader` or `action`.

## REACT-PAGE-01 Layouts are in `app/layouts/`

| Layout | For | Has |
|---|---|---|
| `app-layout.tsx` | Everything after logging in | Menu, user menu, `<main>`. [Template](templates/layouts/app-layout.tsx) |
| `auth-layout.tsx` | Login, registration, new password | One narrow column in the middle. [Template](templates/layouts/auth-layout.tsx) |

- **REACT-PAGE-01a** An app has as few layouts as possible. A third one, such as a full-screen editor, is added when a page can't work in the others.
- **REACT-PAGE-01b** The layout has the page's only `<main>`, its width and the space around it. Pages set none of these.
- **REACT-PAGE-01c** A layout MAY use a feature through its entry point, such as `UserMenu` from `features/authentication`. It has no business logic itself.
- **REACT-PAGE-01d** The layout has `<ScrollRestoration />`, so a new page starts at the top, and "back" returns to where the user was. It calls
  `usePageFocus()`, so the new page is noticed without seeing it ([REACT-A11Y-03](accessibility.md)).

## REACT-PAGE-02 All routes are in `app/router.tsx`

One file shows every address of the app and the layout it has:

```tsx
export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorView, // the layout itself broke
    HydrateFallback: LoadingView, // the first page is loading
    children: [
      { Component: AuthLayout, children: [{ path: "login", lazy: loadLoginPage }] },
      {
        Component: AppLayout,
        children: [
          {
            ErrorBoundary: ErrorView, // a page broke: the layout stays
            children: [
              {
                path: "orders",
                handle: { crumb: "orders.title" }, // the key of its name in the breadcrumbs of the pages below it
                children: [
                  { index: true, lazy: loadOrdersPage },
                  { path: ":orderId", lazy: loadOrderPage },
                ],
              },
              { path: "*", Component: NotFoundView },
            ],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
```

- **REACT-PAGE-02a** Addresses are nouns in kebab-case, plural for lists, like in the API: `/orders`, `/orders/42`, `/orders/new`.
- **REACT-PAGE-02b** What the user would want to send or find again is in the address: the open order, the tab, filters and the page of a list
  (`?status=OPEN&cursor=…`, [REACT-LIST-01](lists.md)). Then "back", reloading and sharing a link work.
- **REACT-PAGE-02c** Moving to another page is a `<Link>`, never a button with `onClick`: a link can be opened in a new tab. When it should look like a
  button, it is a [`ButtonLink`](templates/components/button-link.tsx): shadcn's `<Button render={<Link />}>` tells screen readers that it is a button.
  `useNavigate` is for after an action, such as saving.
- **REACT-PAGE-02d** Hiding a page isn't protection. Which pages a user sees follows their permissions, but the API decides
  ([rules](../../../rules/security/index.md)). Pages that need a login: [REACT-LOGIN-02](login.md).

## REACT-PAGE-03 Each page loads when it is opened

The feature's entry point exports a **function that loads the page**, not the page:

```ts
// features/orders/index.ts
/** The pages, for the router. Each is a file of its own that the browser loads when it's opened. */
export const loadOrdersPage = async () => ({
  Component: (await import("./presentation/orders-page")).OrdersPage,
});
```

- **REACT-PAGE-03a** Pages are only loaded this way. If the entry point exported the page itself, one other feature that imports something from it would pull
  every page of the feature into the first download.
- **REACT-PAGE-03b** After a release, the files of the old version are gone. A user with an old tab who opens another page gets the error view, and its
  "Try again" button reloads the app in the new version. That is why the button reloads the whole page.

## REACT-PAGE-04 Every page starts with `PageHeader`

```tsx
export function OrdersPage() {
  return (
    <>
      <PageHeader title={t("orders.title")} actions={<ButtonLink to="/orders/new">{t("orders.new")}</ButtonLink>} />
      …
    </>
  );
}
```

[`PageHeader`](templates/components/page-header.tsx) is the only place that draws a page's title. From `title` it makes the `<h1>`, the name of the browser tab and the
last breadcrumb. The breadcrumbs before it come from the routes above the page that have a `crumb`: the key of a text, which `PageHeader` translates. `title` is
the text itself, because it may be the name of a thing.

- **REACT-PAGE-04a** A page has one `PageHeader`, as its first element. The main action is in `actions`, always in the same corner.
- **REACT-PAGE-04b** Breadcrumbs are never written by hand in a page.

## REACT-PAGE-05 Loading, broken, not found, empty

A page has more states than "everything is there", and each looks the same in the whole app. The views are in `shared/ui/components/`:

| State | What the user sees | Where |
|---|---|---|
| The first page is loading | `LoadingView` | `HydrateFallback` at the top of the routes |
| The next page is loading | The old page, slightly faded | The layout, with `useNavigation()` and `aria-busy` |
| The page's data is loading | `Skeleton`s in the shape of the content | The page |
| The data couldn't be loaded | `LoadError`: a message in place of the data, and "Try again" | The page (DES-FLAY-04d) |
| There is no data yet | `EmptyState`: what belongs here, and the button to add it | The page |
| The page broke | `ErrorView` inside the layout, so the menu still works | `ErrorBoundary` around the pages |
| The layout broke | `ErrorView` alone | `ErrorBoundary` at the top |
| Unknown address, or an order that doesn't exist | `NotFoundView` inside the layout | `path: "*"`, and `LoadError` on a 404 from the API |

- **REACT-PAGE-05a** `providers.tsx` has `new QueryClient({ defaultOptions: { queries: loadAgain } })`, from
  [load-again.ts](templates/http/load-again.ts). Without an answer, or when the API broke, a page tries three times more within two seconds. It shows a refusal (4xx) at once. TanStack
  Query's own setting also tries a 404 three times more, so the user waits 7 seconds for nothing.
- **REACT-PAGE-05b** While the API is overloaded, the page shows `errors.OVERLOADED` at once and loads again by itself ([PROD-LOAD-04](../../../rules/production/overload.md)).
  `LoadError` says so, in a `DataTable` and on a page that loads one thing:

```tsx
if (order.data === undefined && order.isError) {
  return <LoadError error={order.error} onRetry={() => void order.refetch()} />;
}
```

The router catches the errors of pages itself, so an error boundary around the app never sees them. They are reported with `onError`
([OBS-FE-04](../../observability/telemetry/frontend-errors.md)).

## REACT-PAGE-06 Every page works on a phone

Tailwind is made for this: a class without a prefix is for **every** width, and `md:` means "from 768 px **up**". So the phone comes first, and
bigger screens add to it:

```tsx
<div className="grid gap-4 md:grid-cols-2">   ✅ one column, two when there is room
<div className="grid grid-cols-2 gap-4">      ❌ two columns also on a phone
```

- **REACT-PAGE-06a** Write the phone's layout without prefixes, then add `md:`. Most pages need no other breakpoint. Look at 320 px, the narrowest, and
  at 1280 px.
- **REACT-PAGE-06b** Pages never ask in JavaScript how wide the screen is. CSS decides, so nothing jumps while the page starts.
- **REACT-PAGE-06c** Only a wide table scrolls sideways, inside its own box; shadcn's `Table` has one. Less important columns are hidden
  ([REACT-LIST-03e](lists.md)). Its rows have a link (REACT-LIST-03b): without one, the keyboard can't scroll the box in every
  browser, and axe reports it.
- **REACT-PAGE-06d** Nothing can be done only with the mouse over it. A phone has no "over": Tailwind leaves `hover:` and `group-hover:` out on touch
  screens, so a button that appears this way never appears there. Row actions are always visible, or in a menu with a button.
- **REACT-PAGE-06e** A dialog that is higher than the screen must scroll. shadcn's doesn't: add `max-h-dvh overflow-y-auto` to the content in
  `primitives/dialog.tsx` and `alert-dialog.tsx`. Long forms are pages anyway (REACT-FORM-01e).
- **REACT-PAGE-06f** Text in inputs is at least 16 px on phones (`text-base`), because Safari on the iPhone zooms into smaller ones. shadcn's `Input` has
  this (`text-base md:text-sm`): don't make it smaller.
- **REACT-PAGE-06g** `index.html` has `<meta name="viewport" content="width=device-width, initial-scale=1">`, as Vite writes it. Never `maximum-scale` or
  `user-scalable=no`: they take zooming away from people who need it.

## REACT-PAGE-07 On a phone, the menu is behind a button

A menu of 14 rem next to the page takes more than half of a phone. So [`AppLayout`](templates/layouts/app-layout.tsx) shows it in two ways:

```
from 768 px                          below
┌─────────┬───────────────────┐      ┌───────────────┐       ┌───────────┬───┐
│ Orders  │ Orders      [New] │      │ ☰  Shop       │       │ Menu    ✕ │   │
│ Clients │ ───────────────── │      ├───────────────┤  ☰ →  │ Orders    │   │
│         │ …                 │      │ Orders  [New] │       │ Clients   │   │
│ Ada     │                   │      │ …             │       │ Ada       │   │
└─────────┴───────────────────┘      └───────────────┘       └───────────┴───┘
```

- **REACT-PAGE-07a** Both show the same `MenuContent`, so a new link is added once, in `LINKS`.
- **REACT-PAGE-07b** The phone's menu is shadcn's `Sheet`: a dialog that comes from the side. It closes with Escape, with "back", and when a page is
  opened. Then the focus goes to the new page's title.
- **REACT-PAGE-07c** The column of the page is `minmax(0,1fr)`, not `1fr`. With `1fr`, a wide table makes the whole page wider instead of scrolling.
- **REACT-PAGE-07d** The bar at the top scrolls away with the page. A fixed one covers what has the focus, and takes a third of a zoomed screen.
- **REACT-PAGE-07e** shadcn's own `sidebar` is for a menu that also folds into icons, or has groups that open. It is over 700 lines, brings five more
  files and measures the screen in JavaScript, so an app with a list of links doesn't need it.

## Enforcement

- [axe and the width of the page](accessibility.md) are checked in the tests (REACT-A11Y-08).
- `eslint-plugin-boundaries` keeps pages from importing `app/`, and other features from reaching into a page (REACT-FLAY-03).
- Integration tests open a route with `createMemoryRouter(routes, { initialEntries: ["/orders/42"] })`, so they also cover the layout.
- The rest is checked in review.

Tested with React Router 8.5: the routes above, with a broken page, an unknown address, an ending slash, breadcrumbs and the title. In the build, each
page is a file of its own, also when the layout uses the same feature. The layout was tried in Chrome at 320, 390 and 1280 px, with touch and with the
keyboard, and with a dialog on a very low screen. It wasn't tried on a real phone: 16 px for the iPhone comes from reports of other projects.

## Templates

The layout needs shadcn's `sheet` and `button`. With `styling: tailwind`, write a `Sheet` on Base UI's dialog
(UI-TW-02b).

| File | Copied to | What it does |
|---|---|---|
| [app-layout.tsx](templates/layouts/app-layout.tsx) | `src/app/layouts/` | The menu, on a laptop and a phone. Yours to change: links, name, user menu |
| [use-page-focus.ts](templates/layouts/use-page-focus.ts) | `src/app/layouts/` | Focus on the title of the new page |
| [auth-layout.tsx](templates/layouts/auth-layout.tsx) | `src/app/layouts/` | The pages before the login |
| [page-header.tsx](templates/components/page-header.tsx) | `src/shared/ui/components/` | Title, breadcrumbs and buttons at the top of a page |
| [button-link.tsx](templates/components/button-link.tsx) | `src/shared/ui/components/` | A link that looks like a button |
| [load-error.tsx](templates/components/load-error.tsx), [loading-view.tsx](templates/components/loading-view.tsx), [error-view.tsx](templates/components/error-view.tsx), [not-found-view.tsx](templates/components/not-found-view.tsx) | `src/shared/ui/components/` | The states of REACT-PAGE-05 |

Their texts are in [en.json](templates/locales/en.json) ([translations](translations.md)).
