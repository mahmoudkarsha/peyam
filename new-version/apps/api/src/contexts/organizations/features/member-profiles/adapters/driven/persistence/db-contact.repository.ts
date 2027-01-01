import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type ContactQuery,
  ContactRepository,
  type ListedContact,
} from "../../../application/ports/contact.repository.js";
import {
  PROFILE_COLUMNS,
  type ProfileRow,
  toProfile,
} from "./member-profile.row.js";

/** Only the start of the name: the whole of a long one would make a cursor that is too long. */
const PLACE = "left(lower(u.name), 40)";

/** `organizations.contacts`. */
@Injectable()
export class DbContactRepository extends ContactRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list(
    organizationId: string,
    userId: string,
    { after, limit }: ContactQuery,
  ): Promise<ListedContact[]> {
    const [place, lastId] = after ?? [null, null];
    const rows = await this.uow.query<ProfileRow & { place: string }>(
      `select ${PROFILE_COLUMNS}, ${PLACE} as place from organizations.contacts c
       join members m on m.organization_id = c.organization_id and m.user_id = c.contact_user_id
       join users u on u.id = m.user_id
       left join organizations.member_profiles p on p.organization_id = m.organization_id and p.user_id = m.user_id
       where c.organization_id = $1 and c.user_id = $2
         and ($3::text is null or (${PLACE}, m.user_id) > ($3, $4::uuid))
       order by ${PLACE}, m.user_id limit $5`,
      [organizationId, userId, place, lastId, limit],
    );
    return rows.map((row) => ({ profile: toProfile(row), place: row.place }));
  }

  async hold(organizationId: string, userId: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`contacts:${organizationId}:${userId}`],
    );
  }

  async count(organizationId: string, userId: string): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      `select count(*)::int as count from organizations.contacts
       where organization_id = $1 and user_id = $2`,
      [organizationId, userId],
    );
    return row?.count ?? 0;
  }

  async has(
    organizationId: string,
    userId: string,
    contactUserId: string,
  ): Promise<boolean> {
    const rows = await this.uow.query(
      `select 1 from organizations.contacts
       where organization_id = $1 and user_id = $2 and contact_user_id = $3`,
      [organizationId, userId, contactUserId],
    );
    return rows.length > 0;
  }

  async add(
    organizationId: string,
    userId: string,
    contactUserId: string,
  ): Promise<void> {
    await this.uow.query(
      `insert into organizations.contacts (id, organization_id, user_id, contact_user_id)
       values ($1, $2, $3, $4)`,
      [randomUUIDv7(), organizationId, userId, contactUserId],
    );
  }

  async remove(
    organizationId: string,
    userId: string,
    contactUserId: string,
  ): Promise<void> {
    await this.uow.query(
      `delete from organizations.contacts
       where organization_id = $1 and user_id = $2 and contact_user_id = $3`,
      [organizationId, userId, contactUserId],
    );
  }

  async removePerson(
    organizationId: string,
    userId: string,
    until: Date,
  ): Promise<void> {
    await this.uow.query(
      `delete from organizations.contacts
       where organization_id = $1 and (user_id = $2 or contact_user_id = $2) and created_at <= $3`,
      [organizationId, userId, until.toISOString()],
    );
  }
}
