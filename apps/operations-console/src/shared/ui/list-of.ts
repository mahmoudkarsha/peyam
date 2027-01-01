import type { UseQueryResult } from "@tanstack/react-query";

/** The rows that stand inside something that is loaded, as a table takes them: with its loading and failed states. */
export function listOf<Data, Row>(
  query: UseQueryResult<Data>,
  rows: (data: Data) => readonly Row[],
): UseQueryResult<{ items: readonly Row[] }> {
  const data =
    query.data === undefined ? undefined : { items: rows(query.data) };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the data differs, and the table reads no other data
  return { ...query, data } as UseQueryResult<{ items: readonly Row[] }>;
}
