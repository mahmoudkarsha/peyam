import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { cursorOf, mapPage, type Page, pageOf } from "@/shared/http/page.js";
import {
  type NewPaymentRecord,
  type PaymentQuery,
  type PaymentRecord,
  PaymentRepository,
  type TermsBefore,
} from "../../../application/ports/payment.repository.js";

const SELECT = `select b.*, to_char(b.received_date, 'YYYY-MM-DD') as received_on, u.name as recorded_by_name
  from organizations.payments b left join users u on u.id = b.recorded_by_user_id`;

interface Row {
  id: string;
  customer_id: string;
  customer_name: string;
  plan_id: string;
  plan_name: string;
  months: number;
  paid_amount: string | number;
  paid_currency: string;
  received_on: string;
  starts_at: Date | string;
  ends_at: Date | string;
  note: string | null;
  recorded_by_name: string | null;
  cancelled_at: Date | string | null;
  cancel_reason: string | null;
  created_at: Date | string;
}

/** `organizations.payments`, with the name of who recorded each. */
@Injectable()
export class DbPaymentRepository extends PaymentRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list({
    customerId,
    limit,
    after,
  }: PaymentQuery): Promise<Page<PaymentRecord>> {
    const [createdAt, id] = after ?? [undefined, null];
    const rows = await this.uow.query<Row>(
      `${SELECT} where ($1::uuid is null or b.customer_id = $1)
         and ($2::timestamptz is null or (b.created_at, b.id) < ($2::timestamptz, $3::uuid))
       order by b.created_at desc, b.id desc limit $4`,
      [customerId ?? null, createdAt?.toISOString() ?? null, id, limit + 1],
    );
    return mapPage(
      pageOf(rows, limit, (last) =>
        cursorOf(new Date(last.created_at), last.id),
      ),
      toPayment,
    );
  }

  async find(id: string): Promise<PaymentRecord | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} where b.id = $1`, [id]);
    return row === undefined ? undefined : toPayment(row);
  }

  async lockKey(idempotencyKey: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`record-payment:${idempotencyKey}`],
    );
  }

  async madeWith(idempotencyKey: string): Promise<string | undefined> {
    await this.uow.query(
      "update organizations.payments set idempotency_key = null where idempotency_key = $1 and created_at <= now() - interval '24 hours'",
      [idempotencyKey],
    );
    const [row] = await this.uow.query<{ id: string }>(
      "select id from organizations.payments where idempotency_key = $1",
      [idempotencyKey],
    );
    return row?.id;
  }

  async add(payment: NewPaymentRecord): Promise<void> {
    await this.uow.query(
      `insert into organizations.payments (id, customer_id, customer_name, plan_id, plan_name, months, paid_amount, paid_currency,
         received_date, starts_at, ends_at, note, recorded_by_user_id, before, idempotency_key)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15)`,
      [
        payment.id,
        payment.customer.id,
        payment.customer.name,
        payment.plan.id,
        payment.plan.name,
        payment.months,
        payment.amountMinor,
        payment.currency,
        payment.receivedOn,
        payment.paidFrom.toISOString(),
        payment.paidUntil.toISOString(),
        payment.note ?? null,
        payment.recordedBy,
        JSON.stringify(payment.before),
        payment.idempotencyKey ?? null,
      ],
    );
  }

  async newestOf(
    customerId: string,
  ): Promise<{ id: string; before: TermsBefore } | undefined> {
    const [row] = await this.uow.query<{ id: string; before: TermsBefore }>(
      `select id, before from organizations.payments where customer_id = $1 and cancelled_at is null
       order by created_at desc, id desc limit 1`,
      [customerId],
    );
    return row;
  }

  async cancel(id: string, at: Date, reason?: string): Promise<void> {
    await this.uow.query(
      "update organizations.payments set cancelled_at = $2, cancel_reason = $3, updated_at = now() where id = $1",
      [id, at.toISOString(), reason ?? null],
    );
  }

  async forgetPeople(customerId: string): Promise<void> {
    await this.uow.query(
      `update organizations.payments set note = null, cancel_reason = null, recorded_by_user_id = null, idempotency_key = null, updated_at = now()
       where customer_id = $1`,
      [customerId],
    );
  }
}

function toPayment(row: Row): PaymentRecord {
  return {
    id: row.id,
    customer: { id: row.customer_id, name: row.customer_name },
    plan: { id: row.plan_id, name: row.plan_name },
    months: row.months,
    // The driver gives a bigint as a text.
    amountMinor: Number(row.paid_amount),
    currency: row.paid_currency,
    receivedOn: row.received_on,
    paidFrom: new Date(row.starts_at),
    paidUntil: new Date(row.ends_at),
    note: row.note ?? undefined,
    recordedByName: row.recorded_by_name ?? "",
    cancelledAt:
      row.cancelled_at === null ? undefined : new Date(row.cancelled_at),
    cancelReason: row.cancel_reason ?? undefined,
    createdAt: new Date(row.created_at),
  };
}
