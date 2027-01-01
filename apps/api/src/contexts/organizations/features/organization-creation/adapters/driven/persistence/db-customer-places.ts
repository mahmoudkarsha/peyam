import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { removalDayOf } from "../../../../../shared/organization-removal.js";
import { CustomerPlaces } from "../../../application/ports/customer-places.js";

/** The longest name of a customer. */
const MAX_NAME = 120;

/** The table `customers`. */
@Injectable()
export class DbCustomerPlaces extends CustomerPlaces {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async idOfOrganization(organizationId: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ id: string }>(
      "select customer_id as id from organizations where id = $1",
      [organizationId],
    );
    return row?.id;
  }

  async idOfOwner(userId: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ id: string }>(
      `(select id, 2 as rank from customers where owner_user_id = $1 order by id limit 1)
       union all
       (select o.customer_id, 1 from members m join organizations o on o.id = m.organization_id
        where m.user_id = $1 and m.role = 'owner' order by o.id limit 1)
       order by rank limit 1`,
      [userId],
    );
    return row?.id;
  }

  async isDeleted(id: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from customers where id = $1 and deleted_at is not null",
      [id],
    );
    return rows.length > 0;
  }

  async addForOwner(id: string, name: string, userId: string): Promise<void> {
    await this.uow.query(
      "insert into customers (id, name, owner_user_id) values ($1, $2, $3)",
      [id, name.slice(0, MAX_NAME), userId],
    );
  }

  async takePlace(id: string, isUnlimited: boolean): Promise<boolean> {
    const taken = await this.uow.query(
      `update customers set organization_count = organization_count + 1,
         max_organizations = case when $2 then greatest(max_organizations, organization_count + 1) else max_organizations end,
         updated_at = now()
       where id = $1 and deleted_at is null and ($2 or organization_count < max_organizations)
       returning id`,
      [id, isUnlimited],
    );
    return taken.length === 1;
  }

  async nextRemovalDay(id: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ first: Date | string | null }>(
      "select min(deleted_at) as first from organizations where customer_id = $1",
      [id],
    );
    return row?.first ? removalDayOf(new Date(row.first)) : undefined;
  }
}
