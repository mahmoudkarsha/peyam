import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type MemberRole,
  roleFromDatabase,
  roleInDatabase,
} from "../../../../../shared/member-role.js";
import {
  type ListedMember,
  type Member,
  type MemberQuery,
  MemberRepository,
  type NewMembership,
} from "../../../application/ports/member.repository.js";

interface Row {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  created_at: Date | string;
  handle: string | null;
  bio: string | null;
  picture_file_id: string | null;
  creates_groups: boolean | null;
  place: string;
}

/** Only the start of the name: the whole of a long one would make a cursor that is too long. */
const PLACE = "left(lower(u.name), 40)";
const SELECT = `select m.id, m.user_id, u.name, u.email, m.role, m.created_at, p.handle, p.bio, p.picture_file_id, p.creates_groups, ${PLACE} as place
  from members m join users u on u.id = m.user_id
  left join organizations.member_profiles p on p.organization_id = m.organization_id and p.user_id = m.user_id
  where m.organization_id = $1`;

/** The table `members` of the login. It is read before an organization is chosen, so every statement names the organization. */
@Injectable()
export class DbMemberRepository extends MemberRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lock(organizationId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from organizations where id = $1 and deleted_at is null for update",
      [organizationId],
    );
    return rows.length > 0;
  }

  async list(
    organizationId: string,
    { search, role, after, limit }: MemberQuery,
  ): Promise<ListedMember[]> {
    const [place, userId] = after ?? [null, null];
    // `strpos` and not `like`: nothing in what a caller sends is a wildcard.
    const rows = await this.uow.query<Row>(
      `${SELECT} and ($2::text is null or strpos(lower(u.name), lower($2)) > 0 or strpos(u.email, lower($2)) > 0
           or strpos(p.handle_key, $3) > 0)
         and ($4::text is null or m.role = $4)
         and ($5::text is null or (${PLACE}, m.user_id) > ($5, $6::uuid))
       order by ${PLACE}, m.user_id limit $7`,
      [
        organizationId,
        search ?? null,
        search?.toLowerCase() ?? null,
        role === undefined ? null : roleInDatabase(role),
        place,
        userId,
        limit,
      ],
    );
    return rows.map((row) => ({ member: toMember(row), place: row.place }));
  }

  async find(
    organizationId: string,
    userId: string,
  ): Promise<Member | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} and m.user_id = $2`, [
      organizationId,
      userId,
    ]);
    return row === undefined ? undefined : toMember(row);
  }

  async listAfter(
    organizationId: string,
    after: string | undefined,
    limit: number,
  ): Promise<Member[]> {
    const rows = await this.uow.query<Row>(
      `${SELECT} and ($2::uuid is null or m.user_id > $2::uuid) order by m.user_id limit $3`,
      [organizationId, after ?? null, limit],
    );
    return rows.map(toMember);
  }

  async idsAfter(
    organizationId: string,
    after: string | undefined,
    limit: number,
  ): Promise<string[]> {
    const rows = await this.uow.query<{ user_id: string }>(
      `select user_id from members where organization_id = $1 and ($2::uuid is null or user_id > $2::uuid)
       order by user_id limit $3`,
      [organizationId, after ?? null, limit],
    );
    return rows.map((row) => row.user_id);
  }

  async nameOfOrganization(
    organizationId: string,
  ): Promise<string | undefined> {
    const [row] = await this.uow.query<{ name: string }>(
      "select name from organizations where id = $1 and deleted_at is null",
      [organizationId],
    );
    return row?.name;
  }

  async hasAddress(organizationId: string, email: string): Promise<boolean> {
    const rows = await this.uow.query(
      `select 1 from members m join users u on u.id = m.user_id
       where m.organization_id = $1 and u.email = $2`,
      [organizationId, email],
    );
    return rows.length > 0;
  }

  async countOwners(organizationId: string): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      "select count(*)::int as count from members where organization_id = $1 and role = 'owner'",
      [organizationId],
    );
    return row?.count ?? 0;
  }

  async add({ organizationId, userId, role }: NewMembership): Promise<boolean> {
    const rows = await this.uow.query(
      `insert into members (id, organization_id, user_id, role) values ($1, $2, $3, $4)
       on conflict (organization_id, user_id) do nothing returning id`,
      [randomUUIDv7(), organizationId, userId, roleInDatabase(role)],
    );
    return rows.length > 0;
  }

  async setRole(
    organizationId: string,
    userId: string,
    role: MemberRole,
  ): Promise<void> {
    await this.uow.query(
      "update members set role = $3, updated_at = now() where organization_id = $1 and user_id = $2",
      [organizationId, userId, roleInDatabase(role)],
    );
  }

  async remove(organizationId: string, userId: string): Promise<void> {
    await this.uow.query(
      "delete from members where organization_id = $1 and user_id = $2",
      [organizationId, userId],
    );
  }

  async managerIds(organizationId: string): Promise<string[]> {
    const rows = await this.uow.query<{ user_id: string }>(
      "select user_id from members where organization_id = $1 and role in ($2, $3)",
      [organizationId, roleInDatabase("OWNER"), roleInDatabase("ADMIN")],
    );
    return rows.map((row) => row.user_id);
  }

  /** The table `invitations` belongs to the area `authentication`, which asks this one, so it can't be asked itself. */
  async cancelInvitationsOf(
    organizationId: string,
    inviterId: string,
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `update invitations set status = 'canceled', updated_at = now()
       where organization_id = $1 and inviter_id = $2 and status = 'pending' returning id`,
      [organizationId, inviterId],
    );
    return rows.map(({ id }) => id);
  }
}

function toMember(row: Row): Member {
  return {
    membershipId: row.id,
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role: roleFromDatabase(row.role),
    joinedAt: new Date(row.created_at),
    ...(row.handle === null ? {} : { handle: row.handle }),
    ...(row.bio === null ? {} : { bio: row.bio }),
    ...(row.picture_file_id === null
      ? {}
      : { pictureFileId: row.picture_file_id }),
    createsGroups: row.creates_groups ?? false,
  };
}
