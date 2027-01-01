import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type MemberRole,
  roleFromDatabase,
} from "../../../../../shared/member-role.js";
import {
  type OrganizationRecord,
  OrganizationRecords,
  type SwitchedOffOrganization,
} from "../../../application/ports/organization-records.js";

/** So many people are in one event. */
const PEOPLE_AT_ONCE = 500;
/** More than are ever due at once. The next pass takes the others. */
const AT_ONCE = 1000;

/** The tables `organizations` and `customers`. They are in the same database as the rest, so nothing can half happen. */
@Injectable()
export class DbOrganizationRecords extends OrganizationRecords {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lock(organizationId: string): Promise<OrganizationRecord | undefined> {
    const [row] = await this.uow.query<{
      name: string;
      slug: string;
      deleted_at: Date | string | null;
      customer_deleted_at: Date | string | null;
    }>(
      `select o.name, o.slug, o.deleted_at, c.deleted_at as customer_deleted_at
       from organizations o join customers c on c.id = o.customer_id where o.id = $1 for update of o`,
      [organizationId],
    );
    if (row === undefined) return undefined;
    const {
      name,
      slug,
      deleted_at: at,
      customer_deleted_at: withCustomer,
    } = row;
    return {
      name,
      slug,
      ...(at === null ? {} : { deletedAt: new Date(at) }),
      ...(withCustomer === null
        ? {}
        : { customerDeletedAt: new Date(withCustomer) }),
    };
  }

  async roleOf(
    organizationId: string,
    userId: string,
  ): Promise<MemberRole | undefined> {
    const [row] = await this.uow.query<{ role: string }>(
      "select role from members where organization_id = $1 and user_id = $2",
      [organizationId, userId],
    );
    return row === undefined ? undefined : roleFromDatabase(row.role);
  }

  /** An invitation can't be taken any more, also not when the deletion is undone: who may join is the owner's to say again. */
  async switchOff(organizationId: string, at: Date): Promise<void> {
    // The key of its creation is free again: whoever repeats that request wants an organization that they can use.
    await this.uow.query(
      "update organizations set deleted_at = $2, idempotency_key = null, updated_at = now() where id = $1",
      [organizationId, at],
    );
    await this.uow.query(
      "update sessions set active_organization_id = null, updated_at = now() where active_organization_id = $1",
      [organizationId],
    );
    await this.uow.query(
      "update invitations set status = 'canceled', updated_at = now() where organization_id = $1 and status = 'pending'",
      [organizationId],
    );
  }

  async switchedOffBefore(before: Date): Promise<SwitchedOffOrganization[]> {
    const rows = await this.uow.query<{
      id: string;
      deleted_at: Date | string;
    }>(
      "select id, deleted_at from organizations where deleted_at <= $1 order by deleted_at, id limit $2",
      [before, AT_ONCE],
    );
    return rows.map(({ id, deleted_at: at }) => ({
      id,
      deletedAt: new Date(at),
    }));
  }

  async onlyHere(organizationId: string): Promise<string[][]> {
    const rows = await this.uow.query<{ id: string }>(
      `select u.id from members m join users u on u.id = m.user_id
       where m.organization_id = $1 and u.role is distinct from 'super-admin'
         and not exists (select 1 from members x where x.user_id = m.user_id and x.organization_id <> $1) order by u.id`,
      [organizationId],
    );
    const ids = rows.map(({ id }) => id);
    return Array.from(
      { length: Math.ceil(ids.length / PEOPLE_AT_ONCE) },
      (_, n) => ids.slice(n * PEOPLE_AT_ONCE, (n + 1) * PEOPLE_AT_ONCE),
    );
  }

  async remove(organizationId: string): Promise<void> {
    await this.uow.query(
      `with gone as (delete from organizations where id = $1 returning customer_id)
       update customers set organization_count = greatest(organization_count - 1, 0), updated_at = now()
       where id in (select customer_id from gone)`,
      [organizationId],
    );
  }

  async exists(organizationId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from organizations where id = $1",
      [organizationId],
    );
    return rows.length > 0;
  }
}
