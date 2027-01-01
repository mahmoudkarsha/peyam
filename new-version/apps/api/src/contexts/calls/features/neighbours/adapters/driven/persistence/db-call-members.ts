import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { uuidList } from "../../../../../shared/uuid-list.js";
import {
  type CallLogin,
  CallMembers,
  type Reader,
} from "../../../application/ports/call-members.js";

const READERS = `select u.id as "userId", u.email, u.locale from members m join users u on u.id = m.user_id
  where m.organization_id = $1`;

/** Who has lost what lets them be in a call. Somebody without a known login only has to be a member. */
const GONE = `select w.user_id as "userId"
  from unnest($2::uuid[], $3::uuid[]) as w(user_id, session_id)
  left join users u on u.id = w.user_id
  left join members m on m.organization_id = $1 and m.user_id = w.user_id
  left join sessions s on s.id = w.session_id and s.user_id = w.user_id and s.expires_at > now()
  where m.id is null or coalesce(u.banned and (u.ban_expires_at is null or u.ban_expires_at > now()), false)
    or (w.session_id is not null and s.active_organization_id is distinct from $1)`;

/** Reads the tables of the login, which belong to no organization. */
@Injectable()
export class DbCallMembers extends CallMembers {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async isAdministrator({
    id,
    organizationId,
  }: MemberCaller): Promise<boolean> {
    const rows = await this.read(
      "select id from members where organization_id = $1 and user_id = $2 and role in ('owner', 'admin')",
      [organizationId, id],
    );
    return rows.length > 0;
  }

  async ownersOf(organizationId: string): Promise<Reader[]> {
    return this.read<Reader>(`${READERS} and m.role = 'owner' order by u.id`, [
      organizationId,
    ]);
  }

  async member(
    organizationId: string,
    userId: string,
  ): Promise<Reader | undefined> {
    const [reader] = await this.read<Reader>(`${READERS} and u.id = $2`, [
      organizationId,
      userId,
    ]);
    return reader;
  }

  async membersAfter(
    organizationId: string,
    userId: string | undefined,
    limit: number,
  ): Promise<Reader[]> {
    return this.read<Reader>(
      `${READERS} and ($2::uuid is null or u.id > $2::uuid) order by u.id limit $3`,
      [organizationId, userId ?? null, limit],
    );
  }

  async organizationsOf(userId: string): Promise<string[]> {
    const rows = await this.read<{ id: string }>(
      "select organization_id as id from members where user_id = $1",
      [userId],
    );
    return rows.map(({ id }) => id);
  }

  async nameOf(organizationId: string): Promise<string> {
    const [row] = await this.read<{ name: string }>(
      "select name from organizations where id = $1",
      [organizationId],
    );
    return row?.name ?? "";
  }

  async goneAmong(
    organizationId: string,
    logins: readonly CallLogin[],
  ): Promise<string[]> {
    if (logins.length === 0) return [];
    const rows = await this.read<{ userId: string }>(GONE, [
      organizationId,
      uuidList(logins.map(({ userId }) => userId)),
      uuidList(logins.map(({ sessionId }) => sessionId)),
    ]);
    return rows.map(({ userId }) => userId);
  }

  private async read<Row>(
    sql: string,
    values: readonly unknown[],
  ): Promise<Row[]> {
    return this.uow.run(async () => this.uow.query<Row>(sql, values));
  }
}
