import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  CustomerRecords,
  type DeletableCustomer,
} from "../../../application/ports/customer-records.js";

/** More than are ever due at once. The next pass takes the others. */
const AT_ONCE = 1000;

/** `customers`, `organizations` and `members`. */
@Injectable()
export class DbCustomerRecords extends CustomerRecords {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lock(customerId: string): Promise<DeletableCustomer | undefined> {
    const [row] = await this.uow.query<{
      name: string;
      deleted_at: Date | string | null;
      owner_user_id: string | null;
    }>(
      "select name, deleted_at, owner_user_id from customers where id = $1 for update",
      [customerId],
    );
    return row === undefined
      ? undefined
      : {
          id: customerId,
          name: row.name,
          deletedAt:
            row.deleted_at === null ? undefined : new Date(row.deleted_at),
          ownerUserId: row.owner_user_id ?? undefined,
        };
  }

  async lockOrganizations(customerId: string): Promise<string[]> {
    return this.idsOf(
      "select id from organizations where customer_id = $1 and deleted_at is null order by id for update",
      [customerId],
    );
  }

  async people(customerId: string): Promise<string[]> {
    return this.idsOf(
      `select distinct u.id from members m join organizations o on o.id = m.organization_id join users u on u.id = m.user_id
       where o.customer_id = $1 and u.role is distinct from 'super-admin' order by u.id`,
      [customerId],
    );
  }

  async markDeleted(customerId: string, at: Date): Promise<void> {
    await this.uow.query(
      "update customers set deleted_at = $2, updated_at = now() where id = $1",
      [customerId, at.toISOString()],
    );
  }

  async markWithCustomer(organizationIds: readonly string[]): Promise<void> {
    await this.uow.query(
      `update organizations set deleted_with_customer = true
       where id in (select value::uuid from jsonb_array_elements_text($1::jsonb))`,
      [JSON.stringify(organizationIds)],
    );
  }

  async bringBack(customerId: string): Promise<string[]> {
    await this.uow.query(
      "update customers set deleted_at = null, updated_at = now() where id = $1",
      [customerId],
    );
    return this.idsOf(
      `update organizations set deleted_at = null, deleted_with_customer = false, updated_at = now()
       where customer_id = $1 and deleted_with_customer returning id`,
      [customerId],
    );
  }

  async emptyBefore(before: Date): Promise<string[]> {
    return this.idsOf(
      `select c.id from customers c where c.deleted_at <= $1
         and not exists (select 1 from organizations o where o.customer_id = c.id) order by c.deleted_at, c.id limit $2`,
      [before.toISOString(), AT_ONCE],
    );
  }

  async hasOrganizations(customerId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from organizations where customer_id = $1 limit 1",
      [customerId],
    );
    return rows.length > 0;
  }

  async remove(customerId: string): Promise<void> {
    await this.uow.query("delete from customers where id = $1", [customerId]);
  }

  private async idsOf(
    statement: string,
    values: readonly unknown[],
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(statement, values);
    return rows.map(({ id }) => id);
  }
}
