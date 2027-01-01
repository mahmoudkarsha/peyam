import { Client } from "pg";
import { inject } from "vitest";
import { TEST_PASSWORD } from "./test-password.js";

// oxlint-disable-next-line node/no-process-env -- Vitest says here which of its workers this is
const worker = process.env["VITEST_POOL_ID"] ?? "1";
const { postgres, redis } = inject("servers");

/** This worker's database, with the login of the app. */
export const APP_DATABASE = `postgresql://peyam_app:${TEST_PASSWORD}@${postgres}/peyam_${worker}`;
/** The same one, with the login that owns the tables. */
export const OWNER_DATABASE = `postgresql://peyam_owner:${TEST_PASSWORD}@${postgres}/peyam_${worker}`;
/** The same one, with the login of an operator, who sees every organization. */
export const OPERATOR_DATABASE = `postgresql://postgres:${TEST_PASSWORD}@${postgres}/peyam_${worker}`;
/** This worker's part of Redis. */
export const REDIS = `redis://api:${TEST_PASSWORD}@${redis}/${worker}`;

/** The login that owns the tables: it sees the rows of the organization that it says. */
export function ownerDatabase() {
  const client = new Client({ connectionString: OWNER_DATABASE });
  const query = async <Row extends object>(
    organizationId: string,
    sql: string,
    values: readonly unknown[] = [],
  ): Promise<Row[]> => {
    await client.query("select set_config('app.organization_id', $1, false)", [
      organizationId,
    ]);
    return (await client.query<Row>(sql, [...values])).rows;
  };
  return { client, query };
}

/** A statement on the rows of an organization as the owner of the tables: to look at them and to set up faults. */
export async function asOwner<Row extends object = Record<string, unknown>>(
  organizationId: string,
  sql: string,
  values: readonly unknown[] = [],
): Promise<Row[]> {
  const { client, query } = ownerDatabase();
  await client.connect();
  try {
    return await query<Row>(organizationId, sql, values);
  } finally {
    await client.end();
  }
}
