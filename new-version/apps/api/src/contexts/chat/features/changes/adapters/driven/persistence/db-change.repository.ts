import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { MANY_MEMBERS } from "../../../../../shared/many-members.js";
import {
  joinQuote,
  messageAsJson,
  type MessageRow,
  toStoredMessage,
} from "../../../../../shared/message-row.js";
import { snapshotText } from "../../../../../shared/snapshot.js";
import {
  type ChangedMessage,
  type ChangeQuery,
  ChangeRepository,
} from "../../../application/ports/change.repository.js";

/** Lower than every ID. */
const FIRST = "00000000-0000-0000-0000-000000000000";

/**
 * Whether the transaction that changed a row had ended at the end of the window, and hadn't at its beginning. What was being stored at the
 * beginning is in it. What is being stored at the end, or was changed again since, comes with the next window. The first condition is only
 * there for the index.
 */
const isIn = (xid: string) => `(${xid} >= pg_snapshot_xmin($2::pg_snapshot)
  and not pg_visible_in_snapshot(${xid}, $2::pg_snapshot) and pg_visible_in_snapshot(${xid}, $3::pg_snapshot))`;

/** Reads from all tables of the chat. */
@Injectable()
export class DbChangeRepository extends ChangeRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  /** Also when only somebody's receipt or role changed, as far as the conversation shows it. */
  async conversations(query: ChangeQuery): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select c.id from chat.conversation_members me
       join chat.conversations c on c.organization_id = me.organization_id and c.id = me.conversation_id and c.deleted_at is null
       where me.user_id = $1 and c.id > $4 and (${isIn("c.change_xid")} or exists (
         select from chat.conversation_members m
         where m.organization_id = c.organization_id and m.conversation_id = c.id and ${isIn("m.change_xid")}
           and (m.user_id = $1 or c.member_count <= ${MANY_MEMBERS})))
       order by c.id limit $5`,
      valuesOf(query),
    );
    return rows.map(({ id }) => id);
  }

  async messages(query: ChangeQuery): Promise<ChangedMessage[]> {
    // A change of a message also changes its conversation, so the others aren't looked at.
    const rows = await this.uow.query<{
      xid: string;
      joined_number: number;
      message: MessageRow;
    }>(
      `select m.change_xid::text as xid, me.joined_number, ${messageAsJson("m", "quoted")} as message
       from chat.conversation_members me
       join chat.conversations c on c.organization_id = me.organization_id and c.id = me.conversation_id and c.deleted_at is null
         and c.change_xid >= pg_snapshot_xmin($2::pg_snapshot)
       join chat.messages m on m.organization_id = c.organization_id and m.conversation_id = c.id and m.number > me.joined_number
       ${joinQuote("m", "quoted")}
       where me.user_id = $1 and ${isIn("m.change_xid")} and (m.change_xid, m.id) > ($6::xid8, $4::uuid)
       order by m.change_xid, m.id limit $5`,
      [...valuesOf(query), (query.after?.xid ?? 0n).toString()],
    );
    return rows.map(({ xid, joined_number, message }) => ({
      xid: BigInt(xid),
      joinedNumber: joined_number,
      message: toStoredMessage(message),
    }));
  }

  async removals(query: ChangeQuery): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select conversation_id as id from chat.conversation_removals
       where user_id = $1 and conversation_id > $4 and ${isIn("change_xid")} order by conversation_id limit $5`,
      valuesOf(query),
    );
    return rows.map(({ id }) => id);
  }
}

function valuesOf({ userId, window, after, limit }: ChangeQuery): unknown[] {
  return [
    userId,
    snapshotText(window.since),
    snapshotText(window.until),
    after?.id ?? FIRST,
    limit,
  ];
}
