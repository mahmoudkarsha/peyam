import type { SubscriptionRecord } from "../../../application/ports/subscription.repository.js";
import type { ExtraLimits } from "../../../domain/limits.js";
import type { PaidBy } from "../../../domain/paid-time.js";
import type { StorageLevel } from "../../../domain/storage-level.js";
import type { SubscribedPlan, Terms } from "../../../domain/subscription.js";

/**
 * A subscription `s` with `p`, the plan that counts at `$1`, and `n`, a smaller one that still waits. So a plan that begins on a day needs
 * no job.
 */
export const FROM = `from organizations.subscriptions s
  join organizations.plans p on p.id = case when s.next_plan_at < $1::timestamptz then s.next_plan_id else s.plan_id end
  left join organizations.plans n on n.id = s.next_plan_id and s.next_plan_at >= $1::timestamptz`;

/** The columns of {@link TermsRow}. */
export const TERMS = `s.paid_by, s.ends_at, s.cancelled_at, s.extra_limits, s.note,
  p.id as plan_id, p.name as plan_name, p.members_limit as plan_members, p.storage_bytes_limit as plan_bytes,
  p.recording_included as plan_recording,
  n.id as next_id, n.name as next_name, n.members_limit as next_members, n.storage_bytes_limit as next_bytes,
  n.recording_included as next_recording, s.next_plan_at`;

/** What the customer may have stored: `null` is unlimited. */
export const BYTES_LIMIT = `case when jsonb_exists(s.extra_limits, 'storageBytes')
  then (s.extra_limits ->> 'storageBytes')::bigint else p.storage_bytes_limit end`;

/** In all organizations of the customer, whether an owner deleted one or not: it is stored until its data is removed. */
export const USED_BYTES = `(select coalesce(sum(w.used_bytes), 0) from organizations.storage_usages w
  where w.customer_id = s.customer_id)`;

/** The same with what is used, and the customer `c`. */
export const SELECT = `select s.id, ${TERMS}, s.reminded_days, s.storage_warned, c.id as customer_id, c.name as customer_name,
  c.deleted_at is not null as customer_deleted, ${USED_BYTES} as used_bytes,
  (select count(distinct m.user_id)::int from members m join organizations o on o.id = m.organization_id
   where o.customer_id = s.customer_id and o.deleted_at is null) as members
  ${FROM} join customers c on c.id = s.customer_id`;

/** What was agreed. */
export interface TermsRow {
  paid_by: PaidBy;
  ends_at: Date | string;
  cancelled_at: Date | string | null;
  extra_limits: ExtraLimits;
  note: string | null;
  plan_id: string;
  plan_name: string;
  plan_members: number | null;
  plan_bytes: string | number | null;
  plan_recording: boolean;
  next_id: string | null;
  next_name: string | null;
  next_members: number | null;
  next_bytes: string | number | null;
  next_recording: boolean | null;
  next_plan_at: Date | string | null;
}

/** A row of {@link SELECT}. */
export interface SubscriptionRow extends TermsRow {
  id: string;
  reminded_days: number | null;
  storage_warned: StorageLevel;
  customer_id: string;
  customer_name: string;
  customer_deleted: boolean;
  used_bytes: string | number;
  members: number;
}

/** What was agreed, as the domain knows it. */
export function toTerms(row: TermsRow): Terms {
  const next = nextPlanIn(row);
  return {
    plan: planOf(
      row.plan_id,
      row.plan_name,
      row.plan_members,
      row.plan_bytes,
      row.plan_recording,
    ),
    nextPlan:
      next === undefined || row.next_plan_at === null
        ? undefined
        : { plan: next, at: new Date(row.next_plan_at) },
    paidBy: row.paid_by,
    endsAt: new Date(row.ends_at),
    isCancelled: row.cancelled_at !== null,
    extraLimits: row.extra_limits,
    note: row.note ?? undefined,
  };
}

/** The same with the customer and what they use. */
export function toSubscription(row: SubscriptionRow): SubscriptionRecord {
  return {
    ...toTerms(row),
    id: row.id,
    customer: {
      id: row.customer_id,
      name: row.customer_name,
      isDeleted: row.customer_deleted,
    },
    usage: { members: row.members, storageBytes: Number(row.used_bytes) },
    remindedDays: row.reminded_days ?? undefined,
    storageWarned: row.storage_warned,
  };
}

function nextPlanIn(row: TermsRow): SubscribedPlan | undefined {
  return row.next_id === null
    ? undefined
    : planOf(
        row.next_id,
        row.next_name ?? "",
        row.next_members,
        row.next_bytes,
        row.next_recording ?? false,
      );
}

// oxlint-disable-next-line max-params -- the same five columns, twice
function planOf(
  id: string,
  name: string,
  members: number | null,
  bytes: string | number | null,
  recording: boolean,
): SubscribedPlan {
  return {
    id,
    name,
    limits: {
      members,
      // The driver gives a bigint as a text.
      storageBytes: bytes === null ? null : Number(bytes),
      recording,
    },
  };
}
