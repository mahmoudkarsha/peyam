import type { Pool } from "pg";

/**
 * Which of these organizations their owners deleted. Their rows wait for the removal, with their members: so whoever finds one there asks
 * here before it counts.
 */
export async function deletedAmong(
  pool: Pool,
  organizationIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const { rows } = await pool.query<{ id: string }>(
    "select id from organizations where id = any($1::uuid[]) and deleted_at is not null",
    [organizationIds],
  );
  return new Set(rows.map(({ id }) => id));
}

/** The same for one. */
export async function isDeleted(
  pool: Pool,
  organizationId: string,
): Promise<boolean> {
  return (await deletedAmong(pool, [organizationId])).size > 0;
}
