import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type Maker,
  type NewOrganization,
  type OrganizationOrder,
  OrganizationRepository,
} from "../../../application/ports/organization.repository.js";

interface Row {
  id: string;
  name: string;
  slug: string;
  created_at: Date | string;
}

/** The tables `organizations` and `members` of the login, which our own code writes (OPS-CUST-03b). */
@Injectable()
export class DbOrganizationRepository extends OrganizationRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lockMaker(userId: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`create-organization:${userId}`],
    );
  }

  async maker(userId: string): Promise<Maker> {
    const [row] = await this.uow.query<{
      name: string;
      is_member: boolean;
      email_verified: boolean;
      owned: string[];
    }>(
      `select u.name, u.email_verified, exists (select 1 from members m where m.user_id = u.id) as is_member,
         array(select m.organization_id::text from members m where m.user_id = u.id and m.role = 'owner') as owned
       from users u where u.id = $1`,
      [userId],
    );
    return {
      name: row?.name ?? "",
      ownedOrganizationIds: row?.owned ?? [],
      isMember: row?.is_member ?? false,
      isVerified: row?.email_verified ?? false,
    };
  }

  async findByIdempotencyKey(
    userId: string,
    key: string,
  ): Promise<NewOrganization | undefined> {
    const [row] = await this.uow.query<Row>(
      `select o.id, o.name, o.slug, o.created_at from organizations o
       join members m on m.organization_id = o.id and m.user_id = $1 and m.role = 'owner'
       where o.idempotency_key = $2 and o.created_at > now() - interval '24 hours'`,
      [userId, key],
    );
    return row === undefined ? undefined : toOrganization(row);
  }

  async add(order: OrganizationOrder): Promise<NewOrganization | undefined> {
    const { id, customerId, name, slug, idempotencyKey } = order;
    // A key that is older than a day is free again.
    await this.uow.query(
      `update organizations set idempotency_key = null
       where customer_id = $1 and idempotency_key = $2 and created_at <= now() - interval '24 hours'`,
      [customerId, idempotencyKey ?? null],
    );
    const [row] = await this.uow.query<Row>(
      `insert into organizations (id, customer_id, name, slug, idempotency_key) values ($1, $2, $3, $4, $5)
       on conflict (slug) do nothing returning id, name, slug, created_at`,
      [id, customerId, name, slug, idempotencyKey ?? null],
    );
    if (row === undefined) return undefined;
    await this.uow.query(
      "insert into members (id, organization_id, user_id, role) values ($1, $2, $3, 'owner')",
      [randomUUIDv7(), id, order.ownerUserId],
    );
    return toOrganization(row);
  }
}

function toOrganization({ created_at, ...row }: Row): NewOrganization {
  return { ...row, createdAt: new Date(created_at) };
}
