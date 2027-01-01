import type { UseQueryResult } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../primitives/button";
import { Skeleton } from "../primitives/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../primitives/table";
import { LoadError } from "./load-error";

const SKELETON_ROWS = 5;

/** One column of a {@link DataTable}. */
export interface Column<Row> {
  title: string;
  cell: (row: Row) => ReactNode;
  /** The API's name of the field, when the list can be sorted by it. */
  sortBy?: string;
  /** For the title and every cell: `text-right tabular-nums` for numbers, `hidden md:table-cell` when phones can do without it. */
  className?: string;
}

/** Props of {@link DataTable}. */
export interface DataTableProps<Row> {
  /** What the table shows, for screen readers: "Orders". */
  label: string;
  columns: readonly Column<Row>[];
  query: UseQueryResult<{ items: readonly Row[] }>;
  rowKey: (row: Row) => string;
  /** What is shown instead of the rows when there are none. */
  empty: ReactNode;
  sort?: string | undefined;
  onSort?: (sort: string) => void;
}

/** A table of rows from the API, with its loading, broken and empty states. */
export function DataTable<Row>(props: DataTableProps<Row>) {
  return (
    <>
      <RowCount query={props.query} />
      <TableOrMessage {...props} />
    </>
  );
}

/** Tells screen readers that a search, a filter or "Next" has changed the rows. Always there: a new `status` isn't read out. */
function RowCount<Row>({ query }: Pick<DataTableProps<Row>, "query">) {
  const { t } = useTranslation();
  const isReady = query.data !== undefined && !query.isPlaceholderData;
  return (
    <p role="status" className="sr-only">
      {isReady && t("list.rows", { count: query.data.items.length })}
    </p>
  );
}

function TableOrMessage<Row>(props: DataTableProps<Row>) {
  const { label, columns, query, rowKey, empty, sort, onSort } = props;
  if (query.data === undefined && query.isError) {
    return (
      <LoadError error={query.error} onRetry={() => void query.refetch()} />
    );
  }
  if (query.data?.items.length === 0) return empty;
  // The rows of the page before, while the next one loads.
  const isOld = query.isPlaceholderData;

  return (
    <Table
      aria-label={label}
      aria-busy={query.isPending || isOld}
      className={isOld ? "opacity-60" : undefined}
    >
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <ColumnTitle key={column.title} {...{ column, sort, onSort }} />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {query.data?.items.map((row) => (
          <Cells
            key={rowKey(row)}
            columns={columns}
            draw={({ cell }) => cell(row)}
          />
        )) ?? <SkeletonRows columns={columns} />}
      </TableBody>
    </Table>
  );
}

function Cells<Row>({
  columns,
  draw,
}: {
  columns: readonly Column<Row>[];
  draw: (column: Column<Row>) => ReactNode;
}) {
  return (
    <TableRow>
      {columns.map((column) => (
        <TableCell key={column.title} className={column.className}>
          {draw(column)}
        </TableCell>
      ))}
    </TableRow>
  );
}

function SkeletonRows<Row>({ columns }: { columns: readonly Column<Row>[] }) {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <Cells
      key={row}
      columns={columns}
      draw={() => <Skeleton className="h-4 w-full" />}
    />
  ));
}

function ColumnTitle<Row>({
  column,
  sort,
  onSort,
}: { column: Column<Row> } & Pick<DataTableProps<Row>, "sort" | "onSort">) {
  const { title, sortBy, className } = column;
  if (sortBy === undefined || onSort === undefined) {
    return <TableHead className={className}>{title}</TableHead>;
  }
  const isAscending = sort === sortBy;
  const isDescending = sort === `-${sortBy}`;
  return (
    <TableHead
      className={className}
      aria-sort={
        isAscending ? "ascending" : isDescending ? "descending" : "none"
      }
    >
      <Button
        variant="ghost"
        className="-mx-2.5"
        size="sm"
        onClick={() => {
          onSort(isAscending ? `-${sortBy}` : sortBy);
        }}
      >
        {title}
        {isAscending && <ArrowUp aria-hidden />}
        {isDescending && <ArrowDown aria-hidden />}
      </Button>
    </TableHead>
  );
}
