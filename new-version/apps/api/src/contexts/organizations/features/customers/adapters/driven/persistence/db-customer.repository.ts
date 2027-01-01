import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { type Page, pageOf } from "@/shared/http/page.js";
import { removalDateOf } from "../../../../../shared/organization-removal.js";
import {
  type CustomerOrder,
  type CustomerOrganizationEntry,
  type CustomerRecord,
  CustomerRepository,
  type CustomerTerms,
  type ListQuery,
} from "../../../application/ports/customer.repository.js";

const COLUMNS = {
  maxOrganizations: "max_organizations",
  loginEnabled: "login_enabled",
  registrationEnabled: "registration_enabled",
} as const satisfies Record<keyof CustomerTerms, string>;

const SELECT = `select c.id, c.name, c.max_organizations, c.organization_count, c.login_enabled, c.registration_enabled,
  c.created_at, c.deleted_at, u.id as owner_id, u.name as owner_name, u.email as owner_email,
  u.first_login_at is not null as has_logged_in, coalesce(u.must_change_password, false) as must_change_password
  from customers c left join users u on u.id = c.owner_user_id`;

interface Row {
  id: string;
  name: string;
  max_organizations: number;
  organization_count: number;
  login_enabled: boolean;
  registration_enabled: boolean;
  created_at: Date | string;
  deleted_at: Date | string | null;
  owner_id: string | null;
  owner_name: string;
  owner_email: string;
  has_logged_in: boolean;
  must_change_password: boolean;
}

type OrganizationRow = CustomerOrganizationEntry & { customer_id: string };

/** Reads and changes the table `customers`, with its organizations and owner. */
@Injectable()
export class DbCustomerRepository extends CustomerRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list({
    search,
    limit,
    cursor,
  }: ListQuery): Promise<Page<CustomerRecord>> {
    // `strpos` and not `like`: nothing in what a caller sends is a wildcard. The place of the last entry is looked up, because its time has
    // microseconds, which a cursor with milliseconds would lose.
    const rows = await this.uow.query<Row>(
      `${SELECT} where ($1::text is null or strpos(lower(c.name), lower($1)) > 0 or strpos(lower(u.email), lower($1)) > 0)
         and ($2::uuid is null or (c.created_at, c.id) < (select created_at, id from customers where id = $2))
       order by c.created_at desc, c.id desc limit $3`,
      [search ?? null, cursor ?? null, limit + 1],
    );
    const page = pageOf(rows, limit);
    return { ...page, items: await this.complete(page.items) };
  }

  async find(id: string): Promise<CustomerRecord | undefined> {
    const rows = await this.uow.query<Row>(`${SELECT} where c.id = $1`, [id]);
    const [customer] = await this.complete(rows);
    return customer;
  }

  async hold(id: string): Promise<void> {
    await this.uow.query("select id from customers where id = $1 for update", [
      id,
    ]);
  }

  async change(id: string, changes: Partial<CustomerTerms>): Promise<void> {
    const names = Object.keys(changes) as (keyof CustomerTerms)[];
    if (names.length === 0) return;
    // Only the names of `COLUMNS` get into the statement.
    const set = names.map((n, i) => `${COLUMNS[n]} = $${String(i + 2)}`);
    await this.uow.query(
      `update customers set ${set.join(", ")}, updated_at = now() where id = $1`,
      [id, ...names.map((n) => changes[n])],
    );
  }

  async lockKey(idempotencyKey: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`create-customer:${idempotencyKey}`],
    );
  }

  async idMadeWith(idempotencyKey: string): Promise<string | undefined> {
    await this.uow.query(
      "update customers set idempotency_key = null where idempotency_key = $1 and created_at <= now() - interval '24 hours'",
      [idempotencyKey],
    );
    const [row] = await this.uow.query<{ id: string }>(
      "select id from customers where idempotency_key = $1",
      [idempotencyKey],
    );
    return row?.id;
  }

  async add(
    order: CustomerOrder & { id: string; organizationId: string },
  ): Promise<boolean> {
    await this.uow.query(
      `insert into customers (id, name, max_organizations, organization_count, idempotency_key) values ($1, $2, $3, 1, $4)`,
      [
        order.id,
        order.name,
        order.maxOrganizations,
        order.idempotencyKey ?? null,
      ],
    );
    const made = await this.uow.query(
      `insert into organizations (id, customer_id, name, slug) values ($1, $2, $3, $4)
       on conflict (slug) do nothing returning id`,
      [
        order.organizationId,
        order.id,
        order.organizationName,
        order.organizationSlug,
      ],
    );
    return made.length === 1;
  }

  async giveOwner(
    customerId: string,
    organizationId: string,
    userId: string,
  ): Promise<void> {
    await this.uow.query(
      "update customers set owner_user_id = $2 where id = $1",
      [customerId, userId],
    );
    await this.uow.query(
      "insert into members (id, organization_id, user_id, role) values ($1, $2, $3, 'owner')",
      [randomUUIDv7(), organizationId, userId],
    );
  }

  private async complete(rows: readonly Row[]): Promise<CustomerRecord[]> {
    if (rows.length === 0) return [];
    // One statement for all customers of the page.
    const found = await this.uow.query<OrganizationRow>(
      `select o.id, o.name, o.slug, o.customer_id,
         (select count(*)::int from members m where m.organization_id = o.id) as members
       from organizations o
       where o.customer_id in (select value::uuid from jsonb_array_elements_text($1::jsonb) as value)
       order by o.created_at, o.id`,
      [JSON.stringify(rows.map(({ id }) => id))],
    );
    return rows.map((row) =>
      toRecord(
        row,
        found
          .filter((o) => o.customer_id === row.id)
          .map(({ id, name, slug, members }) => ({ id, name, slug, members })),
      ),
    );
  }
}

function toRecord(
  row: Row,
  organizations: CustomerOrganizationEntry[],
): CustomerRecord {
  return {
    id: row.id,
    name: row.name,
    maxOrganizations: row.max_organizations,
    organizationCount: row.organization_count,
    loginEnabled: row.login_enabled,
    registrationEnabled: row.registration_enabled,
    createdAt: new Date(row.created_at),
    ...(row.deleted_at === null
      ? {}
      : {
          deletedAt: new Date(row.deleted_at),
          erasedFrom: removalDateOf(new Date(row.deleted_at)),
        }),
    ...(row.owner_id === null
      ? {}
      : {
          owner: {
            userId: row.owner_id,
            name: row.owner_name,
            email: row.owner_email,
            hasLoggedIn: row.has_logged_in,
            mustChangePassword: row.must_change_password,
          },
        }),
    organizations,
  };
}
