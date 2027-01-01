import { setTimeout as sleep } from "node:timers/promises";
import { Client } from "pg";
import { OPERATOR_DATABASE, ownerDatabase } from "./databases.js";

const PATIENCE_MS = 5000;

/** A row that somebody else holds. */
export interface HeldRow {
  readonly organizationId: string;
  /** With its schema: `organizations.deletions`. */
  readonly table: string;
  readonly id: string;
}

/**
 * Starts these in their order while a row is held, each when the one before waits, and lets go of the row then. So they work with it at the
 * same moment, every time.
 */
export async function whileHeld(
  { organizationId, table, id }: HeldRow,
  starts: readonly (() => PromiseLike<unknown>)[],
): Promise<void> {
  const { client, query } = ownerDatabase();
  const operator = new Client({ connectionString: OPERATOR_DATABASE });
  await Promise.all([client.connect(), operator.connect()]);
  const running: Promise<unknown>[] = [];
  try {
    await client.query("begin");
    await query(
      organizationId,
      `select id from ${table} where id = $1 for update`,
      [id],
    );
    for (const start of starts) {
      running.push(Promise.resolve(start()));
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await untilWaiting(operator, running.length);
    }
    await client.query("commit");
    await Promise.all(running);
  } finally {
    await Promise.all([client.end(), operator.end()]);
  }
}

async function untilWaiting(operator: Client, count: number): Promise<void> {
  const end = Date.now() + PATIENCE_MS;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop
    const { rowCount } = await operator.query(
      "select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'",
    );
    if ((rowCount ?? 0) >= count) return;
    if (Date.now() > end)
      throw new Error(`Only ${String(rowCount)} of ${String(count)} wait`);
    // oxlint-disable-next-line no-await-in-loop
    await sleep(20);
  }
}
