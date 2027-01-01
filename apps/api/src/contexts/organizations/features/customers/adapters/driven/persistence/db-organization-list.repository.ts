import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mapPage, type Page, pageOf } from "@/shared/http/page.js";
import { roleFromDatabase } from "../../../../../shared/member-role.js";
import type { ListQuery } from "../../../application/ports/customer.repository.js";
import {
  type OrganizationEntry,
  OrganizationListRepository,
  type OrganizationPerson,
} from "../../../application/ports/organization-list.repository.js";

const SELECT = `select o.id, o.customer_id, o.name, o.slug, o.created_at,
  (select count(*)::int from members m where m.organization_id = o.id) as members from organizations o`;

interface Row {
  id: string;
  customer_id: string;
  name: string;
  slug: string;
  created_at: Date | string;
  members: number;
}

/** Reads the tables `organizations` and `members` across all customers. */
@Injectable()
export class DbOrganizationListRepository extends OrganizationListRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list({
    search,
    limit,
    cursor,
  }: ListQuery): Promise<Page<OrganizationEntry>> {
    // As in the list of customers: no wildcards, and the place of the last entry by its row.
    const rows = await this.uow.query<Row>(
      `${SELECT} where ($1::text is null or strpos(lower(o.name), lower($1)) > 0 or strpos(o.slug, lower($1)) > 0)
         and ($2::uuid is null or (o.created_at, o.id) < (select created_at, id from organizations where id = $2))
       order by o.created_at desc, o.id desc limit $3`,
      [search ?? null, cursor ?? null, limit + 1],
    );
    return mapPage(pageOf(rows, limit), toEntry);
  }

  async find(id: string): Promise<OrganizationEntry | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} where o.id = $1`, [id]);
    return row === undefined ? undefined : toEntry(row);
  }

  async people(organizationId: string): Promise<OrganizationPerson[]> {
    const rows = await this.uow.query<{
      user_id: string;
      name: string;
      email: string;
      role: string;
      banned: boolean;
      created_at: Date | string;
    }>(
      `select m.user_id, u.name, u.email, m.role, m.created_at,
         coalesce(u.banned, false) and coalesce(u.ban_expires_at > now(), true) as banned
       from members m join users u on u.id = m.user_id where m.organization_id = $1 order by m.created_at, m.id`,
      [organizationId],
    );
    return rows.map(({ user_id, role, created_at, ...row }) => ({
      ...row,
      userId: user_id,
      role: roleFromDatabase(role),
      createdAt: new Date(created_at),
    }));
  }

  async count(): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      "select count(*)::int as count from organizations where deleted_at is null",
    );
    return row?.count ?? 0;
  }

  async idsInUse(after: string | undefined, limit: number): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select id from organizations where deleted_at is null and ($1::uuid is null or id > $1::uuid)
       order by id limit $2`,
      [after ?? null, limit],
    );
    return rows.map(({ id }) => id);
  }

  async holdName(id: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ name: string }>(
      "select name from organizations where id = $1 for no key update",
      [id],
    );
    return row?.name;
  }

  async rename(id: string, name: string): Promise<void> {
    await this.uow.query(
      "update organizations set name = $2, updated_at = now() where id = $1",
      [id, name],
    );
  }
}

function toEntry({ customer_id, created_at, ...row }: Row): OrganizationEntry {
  return { ...row, customerId: customer_id, createdAt: new Date(created_at) };
}
