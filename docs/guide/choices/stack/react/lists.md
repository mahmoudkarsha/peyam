# React: lists and tables

For every web app. Goes with [React pages](pages.md) and [React forms](forms.md).

## How it works

A list page has three parts: filters, rows, and a way to the next page. The important question is where its **state** is kept: which filter is on, how it's
sorted, which page is open. The answer is: in the **address**.

```
/orders?status=OPEN&sort=-createdAt&cursor=eyJpZCI6…
        │           │               └── where this page starts
        │           └────────────────── newest first
        └────────────────────────────── only open orders
```

Everything follows from the address, in one direction:

```mermaid
flowchart LR
  click["The user clicks a filter"] --> address["The address changes"]
  address --> params["useListParams reads it"]
  params --> query["useOrders(params)"]
  query --> api["The API filters, sorts and cuts"]
  api --> table["DataTable shows the rows"]
```

So reloading the page, going "back", and sending the link to a colleague all show the same list. A copy of the filters in `useState` would break all three.

The API gives out pages with a **cursor** ([API-DES-04](../../../rules/api/design-conventions.md)): each answer has a mark that says where the next page starts. This stays
fast in long lists, and no row is skipped or shown twice when somebody adds one meanwhile. The price: there are no page numbers and no "page 3 of 12".

## REACT-LIST-01 The address has the list's state

```tsx
const orderListParams = listParams.extend({
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  sort: z.enum(["createdAt", "-createdAt"]).catch("-createdAt"),
});

export function OrdersPage() {
  const [params, change] = useListParams(orderListParams);
  const orders = useOrders(params);
  …
}
```

- **REACT-LIST-01a** Filters, search, order and cursor are in the address, with the names the API uses. They are read and changed only with
  `useListParams`.
- **REACT-LIST-01b** `listParams` has `search`, `sort` and `cursor`. The page adds its filters with `.extend()`. Each one ends with `.catch(…)`: a value that makes
  no sense is ignored, and never breaks the page.
- **REACT-LIST-01c** A changed filter or order starts at the first page again. `useListParams` removes the cursor.
- **REACT-LIST-01d** Each filter is a step for the "back" button. Typing in the search isn't: `change({ search }, { replace: true })`.

## REACT-LIST-02 The API filters, sorts and cuts

- **REACT-LIST-02a** The browser never filters or sorts a list that has pages. It only has 20 of 5,000 orders, so its answer would be wrong.
- **REACT-LIST-02b** A short list that the API always sends whole, such as the members of a team, MAY be sorted in the browser.
- **REACT-LIST-02c** Only columns that the API can sort by have `sortBy`.
- **REACT-LIST-02d** The hook in `data/` sets `placeholderData: keepPreviousData`. The old rows stay, faded, until the new ones are there, and the page doesn't
  jump.

```ts
// data/orders-queries.ts
export function useOrders(params: ListOrdersParams) {
  return useListOrders(params, { query: { select: toOrders, placeholderData: keepPreviousData } });
}
```

## REACT-LIST-03 One table for the whole app

```tsx
const columns: Column<Order>[] = [
  { title: t("orders.customer"), cell: (order) => <Link to={`/orders/${order.id}`}>{order.customerEmail}</Link> },
  { title: t("orders.quantity"), cell: (order) => order.quantity, className: "text-right tabular-nums" },
  { title: t("orders.createdAt"), cell: (order) => formatDate(order.createdAt), sortBy: "createdAt" },
];

<DataTable
  label={t("orders.title")}
  columns={columns}
  query={orders}
  rowKey={(order) => order.id}
  sort={params.sort}
  onSort={(sort) => change({ sort })}
  empty={…}
/>
<Pager nextCursor={orders.data?.nextCursor} />
```

- **REACT-LIST-03a** Every table with rows from the API is a `DataTable`. It draws the placeholders, the error with "Try again", the empty state and the
  arrows for sorting, so these look the same everywhere. It also tells screen readers how many rows there are now.
- **REACT-LIST-03b** The first column names the thing and is a `<Link>` to its page. A click on the row itself does nothing: a row can't be opened in a new
  tab, and can't be reached with the keyboard.
- **REACT-LIST-03c** Actions on a row are in the last column. With more than two, they are in a menu.
- **REACT-LIST-03d** Numbers are on the right, with `tabular-nums`, so their digits stand in line. Dates and money are formatted by functions in `shared/format/`.
- **REACT-LIST-03e** At most about seven columns. The rest is on the page of the thing itself. Columns that a phone can do without have
  `hidden md:table-cell`.
- **REACT-LIST-03f** [TanStack Table](https://tanstack.com/table) comes in when users can select rows, or move, hide or resize columns. It then works inside
  `DataTable`, and pages don't notice.

## REACT-LIST-04 Next and previous

- **REACT-LIST-04a** Tables have `Pager`, with "Previous" and "Next". "Previous" is the browser's "back", because a cursor only knows the way forward. Who opens
  a link to a later page sees "First page" instead.
- **REACT-LIST-04b** No page numbers and no total: the API doesn't count. When a page needs a number, such as "12 open orders", the API gets a field for it.
- **REACT-LIST-04c** A feed, such as comments or messages, has a "Show more" button under it (`useInfiniteQuery`). New rows never load just because the user
  scrolls: the end of the page could never be reached.

## REACT-LIST-05 Search and filters

- **REACT-LIST-05a** `SearchInput` waits until the user stops typing for 300 ms. A filter works at once, without an "Apply" button.
- **REACT-LIST-05b** A filter that is on is visible, and there is one button that clears them all.
- **REACT-LIST-05c** Up to about four filters stand above the table. More are in a panel that opens, with the number of active ones on its button.

## REACT-LIST-06 Nothing to show has two meanings

| Why | Text | Button |
|---|---|---|
| There is nothing yet | "No orders yet" | The one that adds the first |
| The filters leave nothing over | "Nothing found" | "Clear filters" |

- **REACT-LIST-06a** `empty` tells these apart. A user who sees "No orders yet" because of a forgotten filter believes that the data is lost.
- **REACT-LIST-06b** An error is never shown as an empty list.

## REACT-LIST-07 What the tests cover

For each list: the rows with their links, a filter that reaches the API and the address, both kinds of "nothing", and "Try again" after an error. Paging and sorting are
tested once, for the shared parts.

## Templates

They need TanStack Query, React Router, `zod`, `react-i18next` and `lucide-react`, and shadcn's `table`, `skeleton`, `input` and `button`.

| File | Copied to | What it does |
|---|---|---|
| [use-list-params.ts](templates/lists/use-list-params.ts) | `src/shared/lists/` | Reads and changes the address |
| [data-table.tsx](templates/components/data-table.tsx) | `src/shared/ui/components/` | The table and its states |
| [pager.tsx](templates/components/pager.tsx) | `src/shared/ui/components/` | Previous, next, first page |
| [search-input.tsx](templates/components/search-input.tsx) | `src/shared/ui/components/` | Search with a pause |
| [empty-state.tsx](templates/components/empty-state.tsx) | `src/shared/ui/components/` | Nothing to show |
| [button-link.tsx](templates/components/button-link.tsx) | `src/shared/ui/components/` | A link that looks like a button |

`DataTable` also needs [load-error.tsx](templates/components/load-error.tsx) and [not-found-view.tsx](templates/components/not-found-view.tsx) from the
[pages](pages.md). The texts are in [en.json](templates/locales/en.json).

*Tested with React 19.3, React Router 8.5, TanStack Query 5.108 and orval 8.55: six tests with a fake API, for loading, paging both ways, a shared link, sorting,
filters, search, both kinds of "nothing" and errors. TanStack Table, "Show more" and the filter panel weren't tried.*
