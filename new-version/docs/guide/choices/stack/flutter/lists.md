# Flutter: lists

For every mobile app. Goes with [screens](screens.md) and [forms](forms.md).

## How it works

The API gives out a long list in pages of about 20, with a **cursor** ([API-DES-04](../../../rules/api/design-conventions.md)): each answer has a mark that says where the
next page starts. No row is skipped or shown twice when somebody adds one meanwhile. The price: there are no page numbers and no "page 3 of 12".

A phone has no room for a table and a "next" button. The user scrolls with the thumb, and the next page loads shortly before the end:

```mermaid
flowchart LR
  filter["orderFilterProvider<br/>search, open only"] -->|changed| list["ordersProvider<br/>starts at the first page"]
  list --> api["The API filters, sorts and cuts"]
  api --> view["PagedListView shows the rows"]
  view -->|near the end| more["loadMore: the next page is added"]
  more --> api
  view -->|pulled down| list
```

**Why it loads by itself here, and not on the web.** On a web page, something stands under the list: a footer with contact and privacy. When rows load while scrolling, nobody ever
reaches it. In an app nothing stands under a list, since the bar has its own place. The end of the list has one job: it shows that more is coming, or that it failed. And
when it failed, it waits for the user instead of trying again and again.

## FLUTTER-LIST-01 The state is in two providers

```dart
/// Which orders the list shows. Kept while the app runs, so "back" returns to the same list.
final orderFilterProvider = NotifierProvider<OrderFilterController, OrderFilter>(OrderFilterController.new);

final ordersProvider = AsyncNotifierProvider.autoDispose<OrdersController, PagedList<Order>>(
  OrdersController.new,
);

class OrdersController extends AsyncNotifier<PagedList<Order>> with LoadsMore<Order> {
  @override
  Future<PagedList<Order>> build() {
    final filter = ref.watch(orderFilterProvider); // a changed filter starts at the first page
    final orders = ref.watch(orderRepositoryProvider);
    return firstPage((cursor) => orders.list(filter, cursor: cursor));
  }
}
```

- **FLUTTER-LIST-01a** The filter, with search and order, is one immutable object with `==`, in a provider of its own. A widget never keeps a copy.
- **FLUTTER-LIST-01b** The controller of a list has the mixin `LoadsMore`, and its `build` returns `firstPage(…)`. Nobody else handles cursors.
- **FLUTTER-LIST-01c** The repository returns a `ListPage`: the rows as entities, and the next cursor.

## FLUTTER-LIST-02 The API filters, sorts and cuts

- **FLUTTER-LIST-02a** The app never filters or sorts a list that has pages. It only has 20 of 5,000 orders, so its answer would be wrong.
- **FLUTTER-LIST-02b** A short list that the API always sends whole, such as the members of a team, MAY be sorted in the app.
- **FLUTTER-LIST-02c** While a new filter loads, the old rows stay, faded. Then the list starts at the top.

## FLUTTER-LIST-03 One list for the whole app

```dart
Expanded(
  child: PagedListView(
    list: ref.watch(ordersProvider),
    onRefresh: () => ref.refresh(ordersProvider.future),
    onLoadMore: ref.read(ordersProvider.notifier).loadMore,
    row: (context, order) => OrderTile(order: order, onTap: () => context.go('/orders/${order.id}')),
    empty: const _NoOrders(),
  ),
)
```

- **FLUTTER-LIST-03a** Every list with pages is a `PagedListView`. It draws loading, the error with "Try again", the empty state and the end of the list, so these look the
  same everywhere. It only builds the rows that can be seen, like `ListView.builder`.
- **FLUTTER-LIST-03b** A row is a `ListTile`: the name of the thing, at most one line below it, and one more thing on the right, such as its state. The rest is on the screen of
  the thing itself.
- **FLUTTER-LIST-03c** The whole row opens the thing. Actions are on that screen. A swipe on the row MAY be a shortcut for one of them (FLUTTER-A11Y-01d).
- **FLUTTER-LIST-03d** Flutter's `DataTable` is only for a short table that has to be compared column by column. It draws every row at once, and a phone shows two or three columns.

## FLUTTER-LIST-04 The next page

- **FLUTTER-LIST-04a** It loads when the user gets near the end, once.
- **FLUTTER-LIST-04b** When it fails, the rows stay, and "Try again" stands at the end. It is never tried again by itself.
- **FLUTTER-LIST-04c** No total and no page numbers: the API doesn't count. When a screen needs a number, such as "12 open orders", the API gets a field for it.

## FLUTTER-LIST-05 Refreshing

- **FLUTTER-LIST-05a** Pulling the list down loads it again, also when it is empty or broken. The old rows stay meanwhile.
- **FLUTTER-LIST-05b** When that fails, the old rows stay, and a line above them says that they may be out of date.
- **FLUTTER-LIST-05c** Not everyone can pull. A list that other people change often also has a refresh button in the screen's `actions` (WCAG 2.5.7).
- **FLUTTER-LIST-05d** After the user has created, changed or deleted something, the list loads again by itself (`ref.invalidateSelf()`).

## FLUTTER-LIST-06 Nothing to show has two meanings

| Why | Text | Button |
|---|---|---|
| There is nothing yet | "No orders yet" | The one that adds the first |
| The filters leave nothing over | "Nothing found" | "Clear filters" |

- **FLUTTER-LIST-06a** `empty` tells these apart. A user who sees "No orders yet" because of a forgotten filter believes that the data is lost.
- **FLUTTER-LIST-06b** An error is never shown as an empty list.

## FLUTTER-LIST-07 Search and filters

- **FLUTTER-LIST-07a** `SearchField` waits until the user stops typing for 300 ms. A filter works at once, without an "Apply" button.
- **FLUTTER-LIST-07b** They stand above the list and don't scroll away. A filter that is on is visible: a `FilterChip` with a check mark.
- **FLUTTER-LIST-07c** Up to about three filters are chips. More are on a sheet that opens from the bottom, with the number of active ones on its button.

## FLUTTER-LIST-08 What the tests cover

For each list: the rows, a tap that opens one, a filter that reaches the API, both kinds of "nothing", and `expectAccessible`. Paging, refreshing and errors are tested once, for
the shared parts.

## Templates

| File | Copied to | What it does |
|---|---|---|
| [paged_list.dart](templates/lib/shared/lists/paged_list.dart) | `lib/shared/lists/` | The rows so far, and `LoadsMore` |
| [paged_list_view.dart](templates/lib/shared/ui/components/paged_list_view.dart) | `lib/shared/ui/components/` | The list and its states |
| [search_field.dart](templates/lib/shared/ui/components/search_field.dart) | `lib/shared/ui/components/` | Search with a pause |
| [message_view.dart](templates/lib/shared/ui/components/message_view.dart) | `lib/shared/ui/components/` | Nothing to show |

The texts are in [app_en.arb](templates/lib/l10n/app_en.arb).

*Tested with Flutter 3.47 and Riverpod 3.5: 15 widget tests with a fake API, for loading near the end, a failed page, a late answer to an old filter, refreshing, both kinds of
"nothing", search, and coming back to the same place. Not tried: thousands of rows, the refresh button, the sheet with filters, and swiping a row.*
