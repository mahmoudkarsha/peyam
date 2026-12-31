import type { UnitOfWork } from "./unit-of-work.js";

/**
 * Deletes up to `limit` rows of a table, inside the transaction of the organization. What refers to them with
 * `on delete cascade` goes too. The table has `id` and `organization_id`.
 *
 * Its name goes into the statement as it is, so it is never what somebody sent.
 *
 * @returns How many rows were deleted, without those of the cascade.
 */
export async function removeRows(
  uow: UnitOfWork,
  table: string,
  organizationId: string,
  limit: number,
): Promise<number> {
  const rows = await uow.query(
    `delete from ${table} where id in (
       select id from ${table} where organization_id = $1 limit $2
     ) returning id`,
    [organizationId, limit],
  );
  return rows.length;
}
