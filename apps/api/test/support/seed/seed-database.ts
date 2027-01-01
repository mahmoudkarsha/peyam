import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { inject } from "vitest";
import { TEST_PASSWORD } from "../test-password.js";

/*
 * A database of its own for the tests of the example data, and the command that fills it, run as a developer runs it.
 */

const { postgres, redis } = inject("servers");
/** No worker of Vitest uses this part of Redis. */
const REDIS = `redis://api:${TEST_PASSWORD}@${redis}/15`;

/** The settings that point the app at this database. */
export const settingsFor = (name: string) => ({
  DATABASE_URL: `postgresql://peyam_app:${TEST_PASSWORD}@${postgres}/${name}`,
  MEMORY_CACHE_URL: REDIS,
  MEMORY_STORE_URL: REDIS,
});

/** Asks as an operator, who sees the rows of every organization. */
export async function askAsOperator<Row extends object>(
  database: string,
  work: (client: Client) => Promise<Row>,
): Promise<Row> {
  const client = new Client({
    connectionString: `postgresql://postgres:${TEST_PASSWORD}@${postgres}/${database}`,
  });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** An empty database with all migrations. */
export async function freshDatabase(name: string): Promise<void> {
  await askAsOperator("postgres", async (client) =>
    client.query(`create database ${name} template peyam owner peyam_owner`),
  );
}

/** How many rows each table has. */
export async function rowCounts(
  database: string,
): Promise<Record<string, number>> {
  return askAsOperator(database, async (client) => {
    const { rows: tables } = await client.query<{ name: string }>(
      `select format('%I.%I', table_schema, table_name) as name from information_schema.tables
       where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema')
       order by 1`,
    );
    const counts: Record<string, number> = {};
    for (const { name } of tables) {
      // oxlint-disable-next-line no-await-in-loop -- one connection
      const { rows } = await client.query<{ count: number }>(
        `select count(*)::int as count from ${name}`,
      );
      counts[name] = rows[0]?.count ?? 0;
    }
    return counts;
  });
}

/** A run of `src/db/seed.ts`. */
export function startSeed(database: string, settings: object = {}) {
  const running = spawn(
    process.execPath,
    [
      "--import",
      new URL("../other-process/run-typescript.ts", import.meta.url).href,
      fileURLToPath(new URL("../../../src/db/seed.ts", import.meta.url)),
    ],
    {
      // oxlint-disable-next-line node/no-process-env -- it gets the settings of this process
      env: { ...process.env, ...settingsFor(database), ...settings },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  const keep = (part: Buffer) => {
    output += part.toString();
  };
  running.stdout.on("data", keep);
  running.stderr.on("data", keep);
  const ended = once(running, "close").then(([code]) => ({
    code: code as number | null,
    output,
  }));
  return { ended, stop: () => running.kill("SIGKILL") };
}
