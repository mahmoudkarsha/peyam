import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type ConversationChanges,
  type ConversationMember,
  type ConversationPlace,
  ConversationRepository,
  type Joining,
  type MemberRange,
  type NewDirect,
  type NewGroup,
  type Receipt,
} from "../../../application/ports/conversation.repository.js";
import type {
  ConversationRole,
  ConversationType,
  Membership,
} from "../../../domain/conversation.js";

/** The organization of the transaction. */
const OURS = "current_setting('app.organization_id')::uuid";
/** Noted with every change, so that the list of changes finds it. */
const CHANGED = "change_xid = pg_current_xact_id(), updated_at = now()";

const MEMBER = `select user_id, role, joined_number, delivered_number, read_number, joined_at
  from chat.conversation_members`;

interface MemberRow {
  user_id: string;
  role: ConversationRole;
  joined_number: number;
  delivered_number: number;
  read_number: number;
  joined_at: Date | string;
}

/** `chat.conversations`, `chat.conversation_members` and `chat.conversation_removals`. Postgres shows only those of the organization. */
@Injectable()
export class DbConversationRepository extends ConversationRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async hold(conversationId: string): Promise<void> {
    await this.uow.query(
      "select id from chat.conversations where id = $1 for no key update",
      [conversationId],
    );
  }

  async membership(
    conversationId: string,
    userId: string,
  ): Promise<Membership | undefined> {
    const [row] = await this.uow.query<{
      type: ConversationType;
      role: ConversationRole;
      member_count: number;
      last_number: number;
      newest_member_number: number;
      joined_number: number;
      picture_file_id: string | null;
    }>(
      `select c.type, m.role, c.member_count, c.last_number, c.newest_member_number, m.joined_number, c.picture_file_id
       from chat.conversation_members m
       join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id
       where m.conversation_id = $1 and m.user_id = $2 and c.deleted_at is null`,
      [conversationId, userId],
    );
    if (row === undefined) return undefined;
    return {
      conversationId,
      userId,
      type: row.type,
      role: row.role,
      memberCount: row.member_count,
      lastNumber: row.last_number,
      newestMemberNumber: row.newest_member_number,
      joinedNumber: row.joined_number,
      ...(row.picture_file_id !== null && {
        pictureFileId: row.picture_file_id,
      }),
    };
  }

  async place(conversationId: string): Promise<ConversationPlace | undefined> {
    const [row] = await this.uow.query<{
      type: ConversationType;
      name: string | null;
      member_count: number;
      newest_member_number: number;
    }>(
      `select type, name, member_count, newest_member_number from chat.conversations
       where id = $1 and deleted_at is null`,
      [conversationId],
    );
    if (row === undefined) return undefined;
    return {
      type: row.type,
      ...(row.name !== null && { name: row.name }),
      memberCount: row.member_count,
      newestMemberNumber: row.newest_member_number,
    };
  }

  async findDirect(directKey: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ id: string }>(
      "select id from chat.conversations where direct_key = $1",
      [directKey],
    );
    return row?.id;
  }

  async findByKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<string | undefined> {
    const [row] = await this.uow.query<{ id: string }>(
      `select id from chat.conversations
       where created_by_user_id = $1 and idempotency_key = $2 and created_at > now() - interval '24 hours'`,
      [userId, idempotencyKey],
    );
    return row?.id;
  }

  async addGroup(group: NewGroup): Promise<boolean> {
    const { createdByUserId, idempotencyKey = null } = group;
    if (idempotencyKey !== null)
      await this.uow.query(
        `update chat.conversations set idempotency_key = null
         where created_by_user_id = $1 and idempotency_key = $2 and created_at <= now() - interval '24 hours'`,
        [createdByUserId, idempotencyKey],
      );
    const made = await this.uow.query(
      `insert into chat.conversations (id, organization_id, type, name, picture_file_id, created_by_user_id, idempotency_key)
       values ($1, ${OURS}, $2, $3, $4, $5, $6)
       on conflict (organization_id, created_by_user_id, idempotency_key) do nothing returning id`,
      [
        group.id,
        group.type,
        group.name,
        group.pictureFileId ?? null,
        createdByUserId,
        idempotencyKey,
      ],
    );
    return made.length > 0;
  }

  async addDirect({
    id,
    directKey,
    createdByUserId,
  }: NewDirect): Promise<boolean> {
    const made = await this.uow.query(
      `insert into chat.conversations (id, organization_id, type, direct_key, created_by_user_id)
       values ($1, ${OURS}, 'DIRECT', $2, $3) on conflict (organization_id, direct_key) do nothing returning id`,
      [id, directKey, createdByUserId],
    );
    return made.length > 0;
  }

  async join({ conversationId, userIds, role }: Joining): Promise<string[]> {
    if (userIds.length === 0) return [];
    const people = JSON.stringify(
      userIds.map((userId) => ({ id: randomUUIDv7(), userId })),
    );
    const joined = await this.uow.query<{ user_id: string }>(
      `insert into chat.conversation_members
         (id, organization_id, conversation_id, user_id, role, joined_number, delivered_number, read_number)
       select (p->>'id')::uuid, c.organization_id, c.id, (p->>'userId')::uuid, $3, c.last_number, c.last_number, c.last_number
       from chat.conversations c cross join jsonb_array_elements($2::jsonb) p where c.id = $1
       on conflict (organization_id, conversation_id, user_id) do nothing returning user_id`,
      [conversationId, people, role],
    );
    if (joined.length === 0) return [];
    await this.uow.query(
      `update chat.conversations set member_count = member_count + $2, newest_member_number = last_number, ${CHANGED}
       where id = $1`,
      [conversationId, joined.length],
    );
    const ids = joined.map((row) => row.user_id);
    // Who comes back has nothing to remove any more.
    await this.uow.query(
      `delete from chat.conversation_removals where conversation_id = $1
         and user_id in (select value::uuid from jsonb_array_elements_text($2::jsonb))`,
      [conversationId, JSON.stringify(ids)],
    );
    return ids;
  }

  async takeOut(conversationId: string, userId: string): Promise<void> {
    await this.uow.query(
      "delete from chat.conversation_members where conversation_id = $1 and user_id = $2",
      [conversationId, userId],
    );
    await this.uow.query(
      `update chat.conversations set member_count = member_count - 1, ${CHANGED} where id = $1`,
      [conversationId],
    );
    await this.noteRemovals(conversationId, [userId]);
  }

  async appointAdmin(conversationId: string): Promise<void> {
    await this.uow.query(
      `update chat.conversation_members set role = 'ADMIN', ${CHANGED}
       where id = (select id from chat.conversation_members where conversation_id = $1 order by joined_at, id limit 1)
         and not exists (select from chat.conversation_members where conversation_id = $1 and role = 'ADMIN')`,
      [conversationId],
    );
  }

  async countAdmins(conversationId: string): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      "select count(*)::int as count from chat.conversation_members where conversation_id = $1 and role = 'ADMIN'",
      [conversationId],
    );
    return row?.count ?? 0;
  }

  async setRole(
    conversationId: string,
    userId: string,
    role: ConversationRole,
  ): Promise<void> {
    await this.uow.query(
      `update chat.conversation_members set role = $3, ${CHANGED} where conversation_id = $1 and user_id = $2`,
      [conversationId, userId, role],
    );
    await this.touch(conversationId);
  }

  async change(
    conversationId: string,
    { name, pictureFileId }: ConversationChanges,
  ): Promise<void> {
    await this.uow.query(
      `update chat.conversations set name = coalesce($2, name),
         picture_file_id = case when $3 then $4::uuid else picture_file_id end, ${CHANGED}
       where id = $1`,
      [
        conversationId,
        name ?? null,
        pictureFileId !== undefined,
        pictureFileId ?? null,
      ],
    );
  }

  async close(conversationId: string): Promise<string[]> {
    const rows = await this.uow.query<{ user_id: string }>(
      "delete from chat.conversation_members where conversation_id = $1 returning user_id",
      [conversationId],
    );
    const userIds = rows.map((row) => row.user_id);
    await this.noteRemovals(conversationId, userIds);
    await this.uow.query(
      `update chat.conversations set member_count = 0, picture_file_id = null, deleted_at = now(), ${CHANGED} where id = $1`,
      [conversationId],
    );
    return userIds;
  }

  async remove(conversationId: string): Promise<void> {
    await this.uow.query(
      "delete from chat.conversations where id = $1 and deleted_at is not null",
      [conversationId],
    );
  }

  async removeMessages(
    conversationId: string,
    limit: number,
  ): Promise<string[] | undefined> {
    const rows = await this.uow.query<{ file_id: string | null }>(
      `delete from chat.messages where id in (
         select m.id from chat.messages m
         join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id
         where m.conversation_id = $1 and c.deleted_at is not null limit $2) returning file_id`,
      [conversationId, limit],
    );
    return rows.length === 0
      ? undefined
      : rows.flatMap((row) => (row.file_id === null ? [] : [row.file_id]));
  }

  async withoutUsed(fileIds: readonly string[]): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select distinct value as id from jsonb_array_elements_text($1::jsonb)
       where not exists (select from chat.messages where file_id = value::uuid)
         and not exists (select from chat.conversations where picture_file_id = value::uuid)`,
      [JSON.stringify(fileIds)],
    );
    return rows.map(({ id }) => id);
  }

  async idsOf(userId: string): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      "select conversation_id as id from chat.conversation_members where user_id = $1",
      [userId],
    );
    return rows.map(({ id }) => id);
  }

  async member(
    conversationId: string,
    userId: string,
  ): Promise<ConversationMember | undefined> {
    const [row] = await this.uow.query<MemberRow>(
      `${MEMBER} where conversation_id = $1 and user_id = $2`,
      [conversationId, userId],
    );
    return row === undefined ? undefined : toMember(row);
  }

  async members(
    conversationId: string,
    range?: MemberRange,
  ): Promise<ConversationMember[]> {
    const rows = await this.uow.query<MemberRow>(
      `${MEMBER} where conversation_id = $1 and ($2::uuid is null or user_id > $2::uuid) order by user_id limit $3`,
      [conversationId, range?.after ?? null, range?.limit ?? null],
    );
    return rows.map(toMember);
  }

  async membersOfAll(
    conversationIds: readonly string[],
  ): Promise<ReadonlyMap<string, ConversationMember[]>> {
    const rows = await this.uow.query<MemberRow & { conversation_id: string }>(
      `select conversation_id, user_id, role, joined_number, delivered_number, read_number, joined_at
       from chat.conversation_members
       where conversation_id in (select value::uuid from jsonb_array_elements_text($1::jsonb)) order by user_id`,
      [JSON.stringify(conversationIds)],
    );
    const members = new Map<string, ConversationMember[]>();
    for (const row of rows) {
      const list = members.get(row.conversation_id) ?? [];
      list.push(toMember(row));
      members.set(row.conversation_id, list);
    }
    return members;
  }

  async groupsJoinedBefore(
    userId: string,
    before: Date,
    limit: number,
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select c.id from chat.conversation_members m
       join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id
       where m.user_id = $1 and m.joined_at <= $2 and c.type <> 'DIRECT' order by c.id limit $3`,
      [userId, before.toISOString(), limit],
    );
    return rows.map(({ id }) => id);
  }

  async forgetRemovals(before: Date): Promise<void> {
    await this.uow.query(
      `delete from chat.conversation_removals where organization_id = ${OURS} and created_at < $1`,
      [before.toISOString()],
    );
  }

  async takeNumber(conversationId: string, at: Date): Promise<number> {
    const [row] = await this.uow.query<{ last_number: number }>(
      `update chat.conversations set last_number = last_number + 1, last_activity_at = greatest(last_activity_at, $2), ${CHANGED}
       where id = $1 returning last_number`,
      [conversationId, at.toISOString()],
    );
    if (row === undefined) throw new Error("The conversation isn't held");
    return row.last_number;
  }

  async touch(conversationId: string): Promise<void> {
    await this.uow.query(
      `update chat.conversations set ${CHANGED} where id = $1`,
      [conversationId],
    );
  }

  async raise(
    conversationId: string,
    userId: string,
    { deliveredNumber, readNumber }: Receipt,
  ): Promise<Receipt | undefined> {
    const [row] = await this.uow.query<MemberRow>(
      `update chat.conversation_members m set
         delivered_number = greatest(m.delivered_number, least($3, c.last_number)),
         read_number = greatest(m.read_number, least($4, c.last_number)),
         change_xid = pg_current_xact_id(), updated_at = now()
       from chat.conversations c
       where c.organization_id = m.organization_id and c.id = m.conversation_id and m.conversation_id = $1 and m.user_id = $2
         and (least($3, c.last_number) > m.delivered_number or least($4, c.last_number) > m.read_number)
       returning m.delivered_number, m.read_number`,
      [
        conversationId,
        userId,
        Math.max(deliveredNumber, readNumber),
        readNumber,
      ],
    );
    return row === undefined
      ? undefined
      : { deliveredNumber: row.delivered_number, readNumber: row.read_number };
  }

  async raiseWhoIsUpToDate(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    await this.uow.query(
      `update chat.conversation_members m set delivered_number = c.last_number, read_number = c.last_number,
         change_xid = pg_current_xact_id(), updated_at = now()
       from chat.conversations c
       where c.organization_id = m.organization_id and c.id = m.conversation_id and m.conversation_id = $1 and m.user_id = $2
         and m.read_number = c.last_number - 1`,
      [conversationId, userId],
    );
  }

  private async noteRemovals(
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    const people = userIds.map((userId) => ({ id: randomUUIDv7(), userId }));
    await this.uow.query(
      `insert into chat.conversation_removals (id, organization_id, user_id, conversation_id)
       select (p->>'id')::uuid, ${OURS}, (p->>'userId')::uuid, $1 from jsonb_array_elements($2::jsonb) p
       on conflict (organization_id, user_id, conversation_id)
         do update set change_xid = pg_current_xact_id(), created_at = now(), updated_at = now()`,
      [conversationId, JSON.stringify(people)],
    );
  }
}

function toMember(row: MemberRow): ConversationMember {
  return {
    userId: row.user_id,
    role: row.role,
    joinedNumber: row.joined_number,
    deliveredNumber: row.delivered_number,
    readNumber: row.read_number,
    joinedAt: new Date(row.joined_at),
  };
}
