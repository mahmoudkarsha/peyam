import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { cursorOf, mapPage, type Page, pageOf } from "@/shared/http/page.js";
import {
  type SubscriptionFilter,
  type SubscriptionNotes,
  type SubscriptionQuery,
  type SubscriptionRecord,
  SubscriptionRepository,
} from "../../../application/ports/subscription.repository.js";
import type { Terms } from "../../../domain/subscription.js";
import {
  BYTES_LIMIT,
  FROM,
  SELECT,
  type SubscriptionRow,
  TERMS,
  type TermsRow,
  toSubscription,
  toTerms,
  USED_BYTES,
} from "./subscription-row.js";

const FILTERS = {
  ENDS_SOON:
    "s.ends_at >= $1::timestamptz and s.ends_at <= $1::timestamptz + interval '30 days'",
  LATE: "s.ends_at < $1::timestamptz",
  STORAGE_NEARLY_FULL: `${USED_BYTES} >= 0.8 * (${BYTES_LIMIT})`,
} as const satisfies Record<SubscriptionFilter, string>;

/** `organizations.subscriptions` and `organizations.storage_usages`, with the people and organizations of the login. */
@Injectable()
export class DbSubscriptionRepository extends SubscriptionRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(
    customerId: string,
    now: Date,
  ): Promise<SubscriptionRecord | undefined> {
    const [row] = await this.uow.query<SubscriptionRow>(
      `${SELECT} where s.customer_id = $2`,
      [now.toISOString(), customerId],
    );
    return row === undefined ? undefined : toSubscription(row);
  }

  async hold(customerId: string): Promise<void> {
    await this.uow.query(
      "select 1 from organizations.subscriptions where customer_id = $1 for update",
      [customerId],
    );
  }

  async customerOf(organizationId: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ id: string }>(
      "select customer_id as id from organizations where id = $1",
      [organizationId],
    );
    return row?.id;
  }

  async termsOf(organizationId: string, now: Date): Promise<Terms | undefined> {
    const [row] = await this.uow.query<TermsRow>(
      `select ${TERMS} ${FROM} join organizations o on o.customer_id = s.customer_id where o.id = $2`,
      [now.toISOString(), organizationId],
    );
    return row === undefined ? undefined : toTerms(row);
  }

  async beginNextPlans(now: Date): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `update organizations.subscriptions set plan_id = next_plan_id, next_plan_id = null, next_plan_at = null, updated_at = now()
       where next_plan_at < $1::timestamptz returning customer_id as id`,
      [now.toISOString()],
    );
    return rows.map(({ id }) => id);
  }

  async list(
    { filter, limit, after }: SubscriptionQuery,
    now: Date,
  ): Promise<Page<SubscriptionRecord>> {
    const [endsAt, id] = after ?? [undefined, null];
    const rows = await this.uow.query<SubscriptionRow>(
      `${SELECT} where c.deleted_at is null and ${filter === undefined ? "true" : FILTERS[filter]}
         and ($2::timestamptz is null or (s.ends_at, s.id) > ($2::timestamptz, $3::uuid))
       order by s.ends_at, s.id limit $4`,
      [now.toISOString(), endsAt?.toISOString() ?? null, id, limit + 1],
    );
    return mapPage(
      pageOf(rows, limit, (last) => cursorOf(new Date(last.ends_at), last.id)),
      toSubscription,
    );
  }

  async add(
    customerId: string,
    terms: Terms,
    notes: SubscriptionNotes,
  ): Promise<void> {
    await this.uow.query(
      `insert into organizations.subscriptions (customer_id, plan_id, next_plan_id, next_plan_at, paid_by, ends_at, cancelled_at,
         extra_limits, note, reminded_days, storage_warned, id)
       values ($1, $2, $3, $4, $5, $6, case when $7 then now() end, $8::jsonb, $9, $10, $11, $12)`,
      [...valuesOf(customerId, terms, notes), randomUUIDv7()],
    );
  }

  async save(
    customerId: string,
    terms: Terms,
    notes: SubscriptionNotes,
  ): Promise<void> {
    await this.uow.query(
      `update organizations.subscriptions set plan_id = $2, next_plan_id = $3, next_plan_at = $4, paid_by = $5, ends_at = $6,
         cancelled_at = case when $7 then coalesce(cancelled_at, now()) end, extra_limits = $8::jsonb, note = $9,
         reminded_days = $10, storage_warned = $11, updated_at = now() where customer_id = $1`,
      valuesOf(customerId, terms, notes),
    );
  }

  async remove(customerId: string): Promise<void> {
    await this.uow.query(
      "delete from organizations.subscriptions where customer_id = $1",
      [customerId],
    );
  }

  async customerIds(): Promise<string[]> {
    return this.idsOf(
      `select c.id from organizations.subscriptions s join customers c on c.id = s.customer_id
       where c.deleted_at is null order by c.id`,
      [],
    );
  }

  async organizationIds(customerId: string): Promise<string[]> {
    return this.idsOf(
      "select id from organizations where customer_id = $1 and deleted_at is null order by id",
      [customerId],
    );
  }

  async isCounted(customerId: string, userId: string): Promise<boolean> {
    const rows = await this.uow.query(
      `select 1 from members m join organizations o on o.id = m.organization_id
       where o.customer_id = $1 and o.deleted_at is null and m.user_id = $2 limit 1`,
      [customerId, userId],
    );
    return rows.length > 0;
  }

  async usedByOthers(
    customerId: string,
    organizationId: string,
  ): Promise<number> {
    const [row] = await this.uow.query<{ bytes: string | number }>(
      `select coalesce(sum(used_bytes), 0) as bytes from organizations.storage_usages
       where customer_id = $1 and organization_id <> $2`,
      [customerId, organizationId],
    );
    return Number(row?.bytes ?? 0);
  }

  async noteStorage(
    customerId: string,
    organizationId: string,
    usedBytes: number,
  ): Promise<void> {
    await this.uow.query(
      `insert into organizations.storage_usages (id, organization_id, customer_id, used_bytes) values ($1, $2, $3, $4)
       on conflict (organization_id) do update set used_bytes = excluded.used_bytes, updated_at = now()`,
      [randomUUIDv7(), organizationId, customerId, usedBytes],
    );
  }

  private async idsOf(
    statement: string,
    values: readonly string[],
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(statement, values);
    return rows.map(({ id }) => id);
  }
}

/** In the order of the parameters of both statements. */
function valuesOf(
  customerId: string,
  terms: Terms,
  { remindedDays, storageWarned }: SubscriptionNotes,
) {
  return [
    customerId,
    terms.plan.id,
    terms.nextPlan?.plan.id ?? null,
    terms.nextPlan?.at.toISOString() ?? null,
    terms.paidBy,
    terms.endsAt.toISOString(),
    terms.isCancelled,
    JSON.stringify(terms.extraLimits),
    terms.note ?? null,
    remindedDays ?? null,
    storageWarned,
  ];
}
