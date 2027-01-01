import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  joinQuote,
  messageAsJson,
  type MessageRow,
  toStoredMessage,
} from "../../../../../shared/message-row.js";
import { MANY_MEMBERS } from "../../../../../shared/many-members.js";
import {
  type ConversationPage,
  type ConversationRow,
  ConversationRows,
} from "../../../application/ports/conversation-rows.js";
import type {
  ConversationRole,
  ConversationType,
} from "../../../domain/conversation.js";

interface Row {
  id: string;
  type: ConversationType;
  name: string | null;
  picture_file_id: string | null;
  created_by_user_id: string;
  user_id: string;
  role: ConversationRole;
  joined_number: number;
  delivered_number: number;
  read_number: number;
  other_user_id: string | null;
  member_count: number;
  last_number: number;
  last_message: MessageRow | null;
  delivered_to_all_number: number | null;
  read_by_all_number: number | null;
  last_activity_at: Date | string;
  created_at: Date | string;
}

/** Each row is one conversation for one of its members. Whoever is alone in it has nobody to wait for. */
const SELECT = `select c.id, c.type, c.name, c.picture_file_id, c.created_by_user_id, m.user_id, m.role,
    m.joined_number, m.delivered_number, m.read_number, other.user_id as other_user_id, c.member_count, c.last_number,
    ${messageAsJson("last", "quoted")} as last_message,
    case when c.member_count <= ${MANY_MEMBERS} then coalesce(others.delivered, c.last_number) end as delivered_to_all_number,
    case when c.member_count <= ${MANY_MEMBERS} then coalesce(others.read, c.last_number) end as read_by_all_number,
    c.last_activity_at, c.created_at
  from chat.conversation_members m
  join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id and c.deleted_at is null
  left join chat.conversation_members other on c.type = 'DIRECT' and other.organization_id = m.organization_id
    and other.conversation_id = m.conversation_id and other.user_id <> m.user_id
  left join lateral (
    select min(o.delivered_number) as delivered, min(o.read_number) as read from chat.conversation_members o
    where c.member_count <= ${MANY_MEMBERS} and o.organization_id = m.organization_id
      and o.conversation_id = m.conversation_id and o.user_id <> m.user_id
  ) others on true
  left join chat.messages last on last.organization_id = c.organization_id and last.conversation_id = c.id
    and last.number = c.last_number and last.number > m.joined_number
  ${joinQuote("last", "quoted")}`;

/** Reads from all tables of the chat. */
@Injectable()
export class DbConversationRows extends ConversationRows {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(
    userId: string,
    conversationIds: readonly string[],
  ): Promise<ConversationRow[]> {
    return this.read(
      `${SELECT} where m.user_id = $1
         and m.conversation_id in (select value::uuid from jsonb_array_elements_text($2::jsonb)) order by c.id`,
      [userId, JSON.stringify(conversationIds)],
    );
  }

  async list(
    userId: string,
    { after, limit }: ConversationPage,
  ): Promise<ConversationRow[]> {
    // The page is chosen first, so that the rest is only looked up for it.
    return this.read(
      `with page as (
         select c.id from chat.conversation_members m
         join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id and c.deleted_at is null
         where m.user_id = $1 and ($2::timestamptz is null or (c.last_activity_at, c.id) < ($2::timestamptz, $3::uuid))
         order by c.last_activity_at desc, c.id desc limit $4)
       ${SELECT} where m.user_id = $1 and m.conversation_id in (select id from page)
       order by c.last_activity_at desc, c.id desc`,
      [
        userId,
        after?.lastActivityAt.toISOString() ?? null,
        after?.id ?? null,
        limit,
      ],
    );
  }

  async forMembers(
    conversationId: string,
    userIds: readonly string[],
  ): Promise<ConversationRow[]> {
    return this.read(
      `${SELECT} where m.conversation_id = $1
         and m.user_id in (select value::uuid from jsonb_array_elements_text($2::jsonb)) order by m.user_id`,
      [conversationId, JSON.stringify(userIds)],
    );
  }

  private async read(
    sql: string,
    values: readonly unknown[],
  ): Promise<ConversationRow[]> {
    return (await this.uow.query<Row>(sql, values)).map(toConversationRow);
  }
}

function toConversationRow(row: Row): ConversationRow {
  return {
    id: row.id,
    type: row.type,
    ...(row.name !== null && { name: row.name }),
    ...(row.picture_file_id !== null && { pictureFileId: row.picture_file_id }),
    createdByUserId: row.created_by_user_id,
    userId: row.user_id,
    role: row.role,
    joinedNumber: row.joined_number,
    deliveredNumber: row.delivered_number,
    readNumber: row.read_number,
    ...(row.other_user_id !== null && { otherUserId: row.other_user_id }),
    memberCount: row.member_count,
    lastNumber: row.last_number,
    ...(row.last_message !== null && {
      lastMessage: toStoredMessage(row.last_message),
    }),
    ...(row.delivered_to_all_number !== null && {
      deliveredToAllNumber: row.delivered_to_all_number,
    }),
    ...(row.read_by_all_number !== null && {
      readByAllNumber: row.read_by_all_number,
    }),
    lastActivityAt: new Date(row.last_activity_at),
    createdAt: new Date(row.created_at),
  };
}
