import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { PersonCustomers } from "../../../application/ports/person-customers.js";

const SELECT = `select distinct o.customer_id as id from members m
  join organizations o on o.id = m.organization_id join users u on u.id = m.user_id`;

/** The tables `members` and `organizations` of the login. */
@Injectable()
export class DbPersonCustomers extends PersonCustomers {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async hold(userId: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`customer-of-person:${userId}`],
    );
  }

  async ofPerson(userId: string): Promise<string[]> {
    return this.idsOf(`${SELECT} where u.id = $1`, userId);
  }

  async ofAddress(email: string): Promise<string[]> {
    return this.idsOf(`${SELECT} where u.email = $1`, email);
  }

  async ofOrganization(organizationId: string): Promise<string | undefined> {
    const [id] = await this.idsOf(
      "select customer_id as id from organizations where id = $1",
      organizationId,
    );
    return id;
  }

  private async idsOf(statement: string, value: string): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(statement, [value]);
    return rows.map(({ id }) => id);
  }
}
