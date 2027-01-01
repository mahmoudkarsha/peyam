import type { Pool } from "pg";

/** Which of these people are members of the organization. */
export async function membersAmong(
  pool: Pool,
  organizationId: string,
  userIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const { rows } = await pool.query<{ id: string }>(
    "select user_id as id from members where organization_id = $1 and user_id = any($2::uuid[])",
    [organizationId, userIds],
  );
  return new Set(rows.map(({ id }) => id));
}
