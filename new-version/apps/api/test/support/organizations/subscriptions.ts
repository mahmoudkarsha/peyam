import { ask } from "../operations/console.js";

/** What a test sets about the subscription of a customer. */
export interface TestTerms {
  /** People in all of its organizations. */
  readonly members?: number;
  readonly storageBytes?: number;
  readonly recording?: boolean;
  /** How long it is still paid, and with a minus how long ago that was. */
  readonly endsInMs?: number;
  readonly paidBy?: "TRIAL" | "HAND";
}

const DAY_MS = 24 * 60 * 60_000;
/** Two weeks after the end everything is still as before. */
export const LONG_AGO_MS = -15 * DAY_MS;
export const days = (count: number) => count * DAY_MS;

export async function customerOf(organizationId: string): Promise<string> {
  const [row] = await ask<{ id: string }>(
    "select customer_id as id from organizations where id = $1",
    [organizationId],
  );
  return row?.id ?? "";
}

/** Changes the subscription of this organization's customer in the database, as if it had been agreed like this. */
export async function agree(
  organizationId: string,
  { endsInMs, paidBy, ...extra }: TestTerms,
): Promise<void> {
  await ask(
    `update organizations.subscriptions set
       extra_limits = $2,
       ends_at = case when $3::float8 is null then ends_at else now() + $3::float8 * interval '1 millisecond' end,
       paid_by = coalesce($4, paid_by)
     where customer_id = $1`,
    [
      await customerOf(organizationId),
      JSON.stringify(extra),
      endsInMs ?? null,
      paidBy ?? null,
    ],
  );
}
