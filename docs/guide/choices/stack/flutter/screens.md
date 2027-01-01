# Flutter: screens, layouts and routes

For every mobile app. Goes with the [Flutter stack](index.md) and [styling](styling.md). What is on the screens: [forms](forms.md) and
[lists](lists.md).

## How it works

A **route** connects an address to a screen, as on the web: `/orders/42`. On a phone nobody sees the address, but it is still useful. A notification
or a link opens it, a test starts at it, and one file shows every screen of the app.

A **layout** is what stays while the screens change. On a phone that is the bar at the bottom. On a tablet the bar would be far away and very wide, so it
becomes a **rail** at the side.

```
Phone                          Tablet, from 600 wide
┌──────────────┐               ┌────┬───────────────────┐
│ ← Order 42   │ AppScreen     │ ▤  │ ← Order 42        │
│              │               │ ⚙  │                   │
│   content    │               │    │   content         │
│              │               │rail│                   │
├──────────────┤               │    │                   │
│   ▤      ⚙   │ AppLayout     │    │                   │
└──────────────┘               └────┴───────────────────┘
```

Going back is where phones differ from the web. Android has a gesture and a button for it, and an iPhone a swipe. They close the screen on top, so there has to
be a screen **below** it. go_router puts it there from the address: `/orders/42` is written inside `/orders`, so the list is below the order, even
when a notification opened the order directly.

```mermaid
flowchart LR
  address["/orders/42"] --> router["router.dart"]
  router --> layout["AppLayout: bar or rail"]
  layout --> list["/orders: OrdersScreen, below"]
  list --> order["/orders/42: OrderScreen, on top"]
```

## FLUTTER-SCREEN-01 One layout, with a bar or a rail

- **FLUTTER-SCREEN-01a** The layout is [`AppLayout`](templates/lib/app/layouts/app_layout.dart). It shows the three to five main parts of the app: in a bar at the
  bottom of a window that is less than 600 wide, and in a rail from there on. That is the limit of Material's own guide.
- **FLUTTER-SCREEN-01b** The **window's** width decides, never the kind of device or how it's held: a tablet can show two apps side by side.
- **FLUTTER-SCREEN-01c** Each part remembers its open screen (`StatefulShellRoute.indexedStack`). A tap on the part that is open goes to its first screen.
- **FLUTTER-SCREEN-01d** Login and registration are outside the layout. So are forms: they cover the bar, so nobody leaves one by accident
  (`parentNavigatorKey`).

## FLUTTER-SCREEN-02 All routes are in the router's file

`lib/app/router.dart` (flutter-mvvm: `lib/routing/router.dart`) shows every address of the app:

```dart
GoRouter createRouter({String initialLocation = '/orders'}) {
  final aboveLayout = GlobalKey<NavigatorState>();
  return GoRouter(
    navigatorKey: aboveLayout,
    initialLocation: initialLocation,
    errorBuilder: (_, _) => const NotFoundScreen(),
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => AppLayout(shell: shell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/orders',
                builder: (_, _) => const OrdersScreen(),
                routes: [
                  // Before :orderId, or "new" would be an order's ID.
                  GoRoute(
                    path: 'new',
                    parentNavigatorKey: aboveLayout, // a form covers the bar
                    builder: (_, _) => const NewOrderScreen(),
                  ),
                  GoRoute(
                    path: ':orderId',
                    builder: (_, state) => OrderScreen(orderId: state.pathParameters['orderId']!),
                  ),
                ],
              ),
            ],
          ),
          // one StatefulShellBranch for each part of the bar, in the same order
        ],
      ),
    ],
  );
}

/// Made once, and kept while the app runs.
final routerProvider = Provider<GoRouter>((ref) {
  final router = createRouter();
  ref.onDispose(router.dispose);
  return router;
});
```

- **FLUTTER-SCREEN-02a** Addresses are nouns in kebab-case, plural for lists, like in the API and the web app: `/orders`, `/orders/42`, `/orders/new`.
- **FLUTTER-SCREEN-02b** A screen that is opened from another one is written **inside** its route. Then "back" works from everywhere.
- **FLUTTER-SCREEN-02c** A screen gets only what is in its address, and loads the rest: `OrderScreen(orderId: …)`, never `extra: order`. An object is missing when a
  link opens the screen, and is old when somebody changed the order.
- **FLUTTER-SCREEN-02d** A link from outside has the same address as the web app's page, so one link works for both. Everything in it comes from a stranger:
  the screen loads the data like always, and the API decides whether this user may see it ([rules](../../../rules/security/index.md)).
- **FLUTTER-SCREEN-02e** Which filter is on isn't in the address. On a phone it is state in a provider ([lists](lists.md)).

## FLUTTER-SCREEN-03 Moving around

| To | Use |
|---|---|
| Open a screen | `context.go('/orders/42')` |
| Close it after something was done | `context.go(…)` to where the user should be next, such as the new order |
| Ask a short question | `showAdaptiveDialog`, which returns the answer |

- **FLUTTER-SCREEN-03a** `context.go`, not `context.push`. `go` builds the screens below from the address, so "back" always leads to the same place. `push` puts a
  screen on top of whatever is there.
- **FLUTTER-SCREEN-03b** No `Navigator.push` with a `MaterialPageRoute`. The router doesn't know such a screen.
- **FLUTTER-SCREEN-03c** "Back" is never blocked, except to ask about unsaved input ([FLUTTER-FORM-06](forms.md)).

## FLUTTER-SCREEN-04 Every screen is an `AppScreen`

```dart
@override
Widget build(BuildContext context, WidgetRef ref) => AppScreen(
  title: l10n.ordersTitle,
  actions: [
    IconButton(
      onPressed: () => context.go('/orders/new'),
      tooltip: l10n.ordersNew,
      icon: const Icon(Icons.add),
    ),
  ],
  body: …,
);
```

[`AppScreen`](templates/lib/shared/ui/components/app_screen.dart) has the title, the button "back" (by itself, when there is a screen below), the actions, and the space that
the camera's hole and the phone's own bars need.

- **FLUTTER-SCREEN-04a** Only `AppScreen` and `AppLayout` have a `Scaffold`, an `AppBar` or a `SafeArea`.
- **FLUTTER-SCREEN-04b** The main action is in `actions`, always in the same corner. With more than three, the rest are in a menu.
- **FLUTTER-SCREEN-04c** Content that can be longer than the window scrolls, also when the keyboard covers half of it. `Scaffold` makes the body smaller by itself, and
  `AppForm` and `PagedListView` scroll.

## FLUTTER-SCREEN-05 Loading, broken, not found, empty

A screen has more states than "everything is there", and each looks the same in the whole app:

| State | What the user sees | From |
|---|---|---|
| Loading for the first time | A spinner | `LoadingView` |
| Loading again | The old content stays | `AsyncView`, `PagedListView` |
| Couldn't be loaded | "This couldn't be loaded", and "Try again" | `MessageView.loadFailed` |
| Doesn't exist (404 from the API) | "This doesn't exist, or not any more", without "Try again" | `MessageView.notFound` |
| Nothing there yet | What belongs here, and the button to add it | `MessageView` ([FLUTTER-LIST-06](lists.md)) |
| Unknown address | `NotFoundScreen`, with a way to the start | `errorBuilder` of the router |

```dart
body: AsyncView(
  value: ref.watch(orderProvider(orderId)),
  onRetry: () => ref.invalidate(orderProvider(orderId)),
  builder: (context, order) => OrderDetails(order: order),
),
```

- **FLUTTER-SCREEN-05a** Data from a provider is shown with `AsyncView`, and a list with `PagedListView`. Screens have no `when(…)` of their own, so none
  forgets a state.
- **FLUTTER-SCREEN-05b** `ProviderScope` gets `retry: retryFailedLoad`. It tries three times more within two seconds when no answer came or the API broke, and
  shows a refusal (4xx) at once. Riverpod's own setting tries ten times for every error, so the user looks at a spinner for more than half a minute.
- **FLUTTER-SCREEN-05c** While the API is overloaded, `AsyncView` and `PagedListView` say so at once, and `retryFailedLoad` loads again every 10 to 15 seconds
  ([PROD-LOAD-04](../../../rules/production/overload.md)).

## FLUTTER-SCREEN-06 Sizes

- **FLUTTER-SCREEN-06a** Content is at most 840 wide and forms 480. `AppScreen` and `AppForm` do this. Lines across a whole tablet can't be read.
- **FLUTTER-SCREEN-06b** `MediaQuery.sizeOf(context)` is asked only in the layout. A widget that needs to know its own space uses `LayoutBuilder`.
- **FLUTTER-SCREEN-06c** The app works upright and turned. It isn't locked to one direction: some people have their phone fixed to a wheelchair (WCAG 1.3.4).
- **FLUTTER-SCREEN-06d** Every screen works in a window of 320 × 568, the smallest phone, with text of twice the size ([FLUTTER-A11Y-03](accessibility.md)).

## Enforcement

- Widget tests start the whole app at an address with `createRouter(initialLocation: '/orders/42')`, so they also cover the layout and "back".
- The architecture test keeps features from importing `app/` (FLUTTER-FLAY-03, FLUTTER-MVVM-04).
- The rest is checked in review.

## Templates

| File | Copied to | What it does |
|---|---|---|
| [app_layout.dart](templates/lib/app/layouts/app_layout.dart) | `lib/app/layouts/` | Bar or rail. The parts in it, orders and settings, are examples: write your own |
| [app_screen.dart](templates/lib/shared/ui/components/app_screen.dart) | `lib/shared/ui/components/` | The frame of a screen |
| [async_view.dart](templates/lib/shared/ui/components/async_view.dart) | `lib/shared/ui/components/` | The states of loaded data |
| [message_view.dart](templates/lib/shared/ui/components/message_view.dart) | `lib/shared/ui/components/` | Nothing there, not found, broken; `LoadingView` |
| [retry_failed_load.dart](templates/lib/shared/http/retry_failed_load.dart) | `lib/shared/http/` | When loading is tried again |
| [api_error.dart](templates/lib/shared/errors/api_error.dart) | `lib/shared/errors/` | Turns a failed call into an `ApiError` ([API-GEN-05](../../../rules/api/generated-clients.md)) |

*Tested with Flutter 3.47, go_router 18.2 and Riverpod 3.5, with widget tests: bar and rail, also when the window changes; each part keeping its screen; "back" after
opening an address directly; every state above; "Try again"; the space for the phone's bars. Not tried: links from outside on a real phone, which need
[set-up for each platform](https://docs.flutter.dev/ui/navigation/deep-linking), and swiping back on an iPhone.*
