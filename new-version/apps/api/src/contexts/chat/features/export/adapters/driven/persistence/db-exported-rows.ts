import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { StoredMessage } from "../../../../../shared/message.js";
import {
  joinQuote,
  messageAsJson,
  type MessageRow,
  toStoredMessage,
} from "../../../../../shared/message-row.js";
import {
  type ExportedConversationRow,
  ExportedRows,
} from "../../../application/ports/exported-rows.js";

/** The organization of the transaction. */
const OURS = "current_setting('app.organization_id')::uuid";

/** Reads without the messages of deleted conversations, which a job is removing. */
@Injectable()
export class DbExportedRows extends ExportedRows {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async conversations(
    after: string | undefined,
    limit: number,
  ): Promise<ExportedConversationRow[]> {
    const rows = await this.uow.query<{
      id: string;
      type: ExportedConversationRow["type"];
      name: string | null;
      created_by_user_id: string;
      member_count: number;
      created_at: Date | string;
    }>(
      `select id, type, name, created_by_user_id, member_count, created_at from chat.conversations
       where organization_id = ${OURS} and deleted_at is null and ($1::uuid is null or id > $1::uuid) order by id limit $2`,
      [after ?? null, limit],
    );
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      ...(row.name !== null && { name: row.name }),
      createdByUserId: row.created_by_user_id,
      memberCount: row.member_count,
      createdAt: new Date(row.created_at),
    }));
  }

  async messages(
    after: string | undefined,
    limit: number,
  ): Promise<StoredMessage[]> {
    const rows = await this.uow.query<{ message: MessageRow }>(
      `select ${messageAsJson("m", "quoted")} as message from chat.messages m
       join chat.conversations c on c.organization_id = m.organization_id and c.id = m.conversation_id and c.deleted_at is null
       ${joinQuote("m", "quoted")}
       where m.organization_id = ${OURS} and ($1::uuid is null or m.id > $1::uuid) order by m.id limit $2`,
      [after ?? null, limit],
    );
    return rows.map(({ message }) => toStoredMessage(message));
  }
}
