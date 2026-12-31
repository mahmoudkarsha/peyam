import type { Pool, QueryResult } from "pg";
import type { LargeResults } from "./large-results.js";

type Query = (...values: unknown[]) => unknown;
type Results = QueryResult | QueryResult[] | undefined;

/**
 * Watches the results of every query of a pool. Drizzle and MikroORM both use one:
 *
 * ```ts
 * drizzle({ client: watchPostgres(new Pool({ connectionString }), results) });
 * MikroORM.init({ driverOptions: { onPoolCreated: (pool: Pool) => watchPostgres(pool, results) } });
 * ```
 *
 * What is read in parts, with a cursor or a stream, isn't counted.
 */
export function watchPostgres(pool: Pool, results: LargeResults): Pool {
  pool.on("connect", (client) => {
    const query = client.query.bind(client) as Query;
    const watched: Query = (...values) => {
      const note = results.watch();
      const callback = values.at(-1);
      if (typeof callback === "function") {
        return query(
          ...values.slice(0, -1),
          (error: unknown, result: Results) => {
            note(rowsOf(result));
            (callback as Query)(error, result);
          },
        );
      }
      const running = query(...values);
      // A failed query is for whoever asked, not for us.
      if (running instanceof Promise)
        running.then(
          (result: Results) => {
            note(rowsOf(result));
          },
          () => undefined,
        );
      return running;
    };
    client.query = watched as typeof client.query;
  });
  return pool;
}

/** Several statements in one text have a result each. */
function rowsOf(result: Results): number {
  return [result ?? []]
    .flat()
    .reduce((most, { rows }) => Math.max(most, rows.length), 0);
}
