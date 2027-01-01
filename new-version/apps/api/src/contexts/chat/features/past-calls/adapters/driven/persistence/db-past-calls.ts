import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { MessageCall } from "../../../../../shared/message.js";
import {
  type PastCallRow,
  PastCalls,
  type PastCallsPage,
} from "../../../application/ports/past-calls.repository.js";

interface Row {
  id: string;
  created_at: Date | string;
  sender_user_id: string;
  call_id: string;
  call_video: boolean;
  call_outcome: MessageCall["outcome"];
  call_duration_seconds: number;
  call_recorded: boolean;
  conversation_id: string;
  type: PastCallRow["conversationType"];
  name: string | null;
  other_user_id: string | null;
}

/**
 * One statement for a page. It takes at most a page from each conversation, which its index gives in their order, so that nothing of the other
 * messages and of the calls of others is read.
 */
const SELECT = `select found.id, found.created_at, found.sender_user_id, found.call_id, found.call_video, found.call_outcome,
    found.call_duration_seconds, found.call_recorded, c.id as conversation_id, c.type, c.name, other.user_id as other_user_id
  from chat.conversation_members m
  join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id and c.deleted_at is null
  cross join lateral (
    select g.id, g.created_at, g.sender_user_id, g.call_id, g.call_video, g.call_outcome, g.call_duration_seconds, g.call_recorded
    from chat.messages g
    where g.organization_id = m.organization_id and g.conversation_id = m.conversation_id
      and g.call_id is not null and g.deleted_at is null and g.number > m.joined_number
      and ($2::timestamptz is null or (g.created_at, g.id) < ($2::timestamptz, $3::uuid))
      and (not $4::boolean or (g.call_outcome = 'MISSED' and g.sender_user_id <> m.user_id))
    order by g.created_at desc, g.id desc limit $5
  ) found
  left join chat.conversation_members other on c.type = 'DIRECT' and other.organization_id = m.organization_id
    and other.conversation_id = m.conversation_id and other.user_id <> m.user_id
  where m.user_id = $1
  order by found.created_at desc, found.id desc limit $5`;

/** Reads from the conversations and their messages. */
@Injectable()
export class DbPastCalls extends PastCalls {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list(
    userId: string,
    { onlyMissed, after, limit }: PastCallsPage,
  ): Promise<PastCallRow[]> {
    const rows = await this.uow.query<Row>(SELECT, [
      userId,
      after?.endedAt.toISOString() ?? null,
      after?.id ?? null,
      onlyMissed,
      limit,
    ]);
    return rows.map(toPastCallRow);
  }
}

function toPastCallRow(row: Row): PastCallRow {
  return {
    id: row.id,
    endedAt: new Date(row.created_at),
    startedByUserId: row.sender_user_id,
    call: {
      callId: row.call_id,
      video: row.call_video,
      outcome: row.call_outcome,
      durationSeconds: row.call_duration_seconds,
      recorded: row.call_recorded,
    },
    conversationId: row.conversation_id,
    conversationType: row.type,
    ...(row.name !== null && { conversationName: row.name }),
    ...(row.other_user_id !== null && { otherUserId: row.other_user_id }),
  };
}
