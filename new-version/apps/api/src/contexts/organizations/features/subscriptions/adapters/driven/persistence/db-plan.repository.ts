import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type PlanRecord,
  PlanRepository,
  type PlanValues,
} from "../../../application/ports/plan.repository.js";

/** Who gets it next counts too. A smaller plan whose day has come is theirs already. */
const SELECT = `select p.*, (select count(*)::int from organizations.subscriptions s
    where case when s.next_plan_at < now() then s.next_plan_id = p.id else p.id in (s.plan_id, s.next_plan_id) end) as customer_count
  from organizations.plans p`;

interface Row {
  id: string;
  name: string;
  description: string | null;
  // The driver gives a bigint as a text.
  price_amount: string | number | null;
  price_currency: string | null;
  trial_days: number;
  members_limit: number | null;
  storage_bytes_limit: string | number | null;
  recording_included: boolean;
  visible: boolean;
  default_plan: boolean;
  retired_at: Date | string | null;
  first_used_at: Date | string | null;
  version: number;
  customer_count: number;
}

/** `organizations.plans`. */
@Injectable()
export class DbPlanRepository extends PlanRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lock(): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended('plans', 0))",
    );
  }

  async list(): Promise<PlanRecord[]> {
    const rows = await this.uow.query<Row>(
      `${SELECT} order by p.retired_at is not null, lower(p.name), p.id`,
    );
    return rows.map(toPlan);
  }

  async find(id: string): Promise<PlanRecord | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} where p.id = $1`, [id]);
    return row === undefined ? undefined : toPlan(row);
  }

  async default(): Promise<PlanRecord> {
    const [row] = await this.uow.query<Row>(`${SELECT} where p.default_plan`);
    if (row === undefined) throw new Error("There is no default plan");
    return toPlan(row);
  }

  async madeWith(idempotencyKey: string): Promise<PlanRecord | undefined> {
    await this.uow.query(
      "update organizations.plans set idempotency_key = null where idempotency_key = $1 and created_at <= now() - interval '24 hours'",
      [idempotencyKey],
    );
    const [row] = await this.uow.query<Row>(
      `${SELECT} where p.idempotency_key = $1`,
      [idempotencyKey],
    );
    return row === undefined ? undefined : toPlan(row);
  }

  async isNameTaken(name: string, exceptId?: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from organizations.plans where lower(name) = lower($1) and ($2::uuid is null or id <> $2)",
      [name, exceptId ?? null],
    );
    return rows.length > 0;
  }

  async add(
    plan: PlanValues & { id: string },
    idempotencyKey: string | undefined,
  ): Promise<void> {
    await this.uow.query(
      `insert into organizations.plans (id, name, description, price_amount, price_currency, trial_days, members_limit,
         storage_bytes_limit, recording_included, visible, idempotency_key)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [...valuesOf(plan), idempotencyKey ?? null],
    );
  }

  async save(plan: PlanRecord): Promise<void> {
    // There is only ever one, so the one before it goes first.
    if (plan.isDefault)
      await this.uow.query(
        `update organizations.plans set default_plan = false, version = version + 1, updated_at = now()
         where default_plan and id <> $1`,
        [plan.id],
      );
    await this.uow.query(
      `update organizations.plans set name = $2, description = $3, price_amount = $4, price_currency = $5, trial_days = $6,
         members_limit = $7, storage_bytes_limit = $8, recording_included = $9, visible = $10, default_plan = $11,
         retired_at = $12, version = version + 1, updated_at = now() where id = $1`,
      [
        ...valuesOf(plan),
        plan.isDefault,
        plan.retiredAt?.toISOString() ?? null,
      ],
    );
  }

  async remove(id: string): Promise<void> {
    await this.uow.query("delete from organizations.plans where id = $1", [id]);
  }

  async noteUse(id: string): Promise<void> {
    await this.uow.query(
      "update organizations.plans set first_used_at = now() where id = $1 and first_used_at is null",
      [id],
    );
  }

  async customersOf(id: string): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select customer_id as id from organizations.subscriptions
       where case when next_plan_at < now() then next_plan_id else plan_id end = $1 order by id`,
      [id],
    );
    return rows.map((row) => row.id);
  }
}

/** In the order of the columns in both statements. */
function valuesOf(plan: PlanValues & { id: string }) {
  return [
    plan.id,
    plan.name,
    plan.description ?? null,
    plan.price?.amountMinor ?? null,
    plan.price?.currency ?? null,
    plan.trialDays,
    plan.limits.members,
    plan.limits.storageBytes,
    plan.limits.recording,
    plan.isVisible,
  ];
}

function toPlan(row: Row): PlanRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    price:
      row.price_amount === null || row.price_currency === null
        ? undefined
        : {
            amountMinor: Number(row.price_amount),
            currency: row.price_currency,
          },
    trialDays: row.trial_days,
    limits: {
      members: row.members_limit,
      storageBytes:
        row.storage_bytes_limit === null
          ? null
          : Number(row.storage_bytes_limit),
      recording: row.recording_included,
    },
    isVisible: row.visible,
    isDefault: row.default_plan,
    retiredAt: row.retired_at === null ? undefined : new Date(row.retired_at),
    wasUsed: row.first_used_at !== null,
    customerCount: row.customer_count,
    version: row.version,
  };
}
