import type { UseQueryResult } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show, showWithRouter } from "../../test/support/render.tsx";
import { DataTable, type Column } from "./data-table";
import { PageHeader } from "./page-header";
import { Pager } from "./pager";
import { SearchInput } from "./search-input";

afterEach(() => {
  vi.useRealTimers();
});

type Key = { id: string; name: string };
const columns: Column<Key>[] = [
  { title: "Name", cell: (key) => key.name, sortBy: "name" },
];
const query = (items?: Key[]) =>
  ({
    data: items && { items },
    isError: false,
    isPending: items === undefined,
    isPlaceholderData: false,
  }) as UseQueryResult<{ items: Key[] }>;

function table(items: Key[] | undefined, onSort = vi.fn()) {
  return (
    <DataTable
      label="API keys"
      columns={columns}
      query={query(items)}
      rowKey={(key) => key.id}
      empty={<p>No keys yet</p>}
      sort="name"
      onSort={onSort}
    />
  );
}

describe("DataTable", () => {
  it("names the table, says how many rows it has and sorts by keyboard", async () => {
    const onSort = vi.fn();
    const { user } = show(table([{ id: "1", name: "CI" }], onSort));

    await user.tab();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("table", { name: "API keys" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 row");
    expect(screen.getByRole("columnheader")).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    expect(onSort).toHaveBeenCalledWith("-name");
    await expectAccessible();
  });

  it("shows placeholders while loading, and the empty state", () => {
    const { rerender } = show(table(undefined));
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");

    rerender(<main>{table([])}</main>);

    expect(screen.getByText("No keys yet")).toBeInTheDocument();
  });
});

describe("Pager and PageHeader", () => {
  it("links to the next page and names the page", async () => {
    showWithRouter(
      <>
        <PageHeader title="Keys" description="For your apps." actions="New" />
        <Pager nextCursor="abc" />
      </>,
      "/keys?cursor=x",
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Keys");
    expect(screen.getByText("For your apps.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/keys?cursor=abc",
    );
    expect(
      screen.getByRole("link", { name: "First page" }),
    ).toBeInTheDocument();
    await expectAccessible();
  });
});

describe("SearchInput", () => {
  it("searches when the user stops typing", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onSearch = vi.fn();
    const { user } = show(
      <SearchInput label="Search" value="" onSearch={onSearch} />,
    );

    await user.type(screen.getByRole("searchbox", { name: "Search" }), "ci");
    await act(() => vi.advanceTimersByTimeAsync(300));

    expect(onSearch).toHaveBeenLastCalledWith("ci");
  });
});

describe("breadcrumbs", () => {
  it("lead to the pages above", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "/keys",
          handle: { crumb: "sidebar.title" },
          children: [{ path: "one", element: <PageHeader title="One key" /> }],
        },
      ],
      { initialEntries: ["/keys/one"] },
    );

    render(<RouterProvider router={router} />);

    expect(screen.getByRole("link", { name: "Menu" })).toHaveAttribute(
      "href",
      "/keys",
    );
    await expectAccessible();
  });
});
