import type { Pool } from "pg";

/** What can be switched off while the product runs (OPS-SWITCH). */
export type Switch = "login" | "registration";

/** Whether something is on for everybody and, when a customer's organization is given, for that customer too. */
export async function isOn(
  pool: Pool,
  name: Switch,
  organizationId?: string,
): Promise<boolean> {
  const column = `${name}_enabled`;
  const { rows } = await pool.query<{ is_on: boolean }>(
    `select p.${column} and ($1::uuid is null or coalesce(c.${column}, false)) as is_on
     from platform_settings p
     left join organizations o on o.id = $1::uuid
     left join customers c on c.id = o.customer_id`,
    [organizationId ?? null],
  );
  return rows[0]?.is_on ?? false;
}

/** Whether something is on for the customer of an organization, whatever is switched off for everybody. */
export async function isOnForCustomer(
  pool: Pool,
  name: Switch,
  organizationId: string,
): Promise<boolean> {
  const { rows } = await pool.query<{ is_on: boolean }>(
    `select c.${name}_enabled as is_on from organizations o join customers c on c.id = o.customer_id where o.id = $1`,
    [organizationId],
  );
  return rows[0]?.is_on ?? false;
}
