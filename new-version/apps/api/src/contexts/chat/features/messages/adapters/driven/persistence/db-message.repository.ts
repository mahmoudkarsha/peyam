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
  type HistoryQuery,
  MessageRepository,
  type NewStoredMessage,
} from "../../../application/ports/message.repository.js";

const SELECT = `select ${messageAsJson("m", "quoted")} as message from chat.messages m ${joinQuote("m", "quoted")}`;
/** Noted with every change, so that the list of changes finds it. */
const CHANGED = "change_xid = pg_current_xact_id()";

/** `chat.messages`. Postgres shows only those of the organization. */
@Injectable()
export class DbMessageRepository extends MessageRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(messageId: string): Promise<StoredMessage | undefined> {
    return this.one("m.id = $1", messageId);
  }

  async findByClientId(
    clientMessageId: string,
  ): Promise<StoredMessage | undefined> {
    return this.one("m.client_message_id = $1", clientMessageId);
  }

  async findByCall(callId: string): Promise<StoredMessage | undefined> {
    return this.one("m.call_id = $1", callId);
  }

  async history(
    conversationId: string,
    { joinedNumber, beforeNumber, afterNumber, limit }: HistoryQuery,
  ): Promise<StoredMessage[]> {
    return this.read(
      `${SELECT} where m.conversation_id = $1 and m.number > $2 and ($3::int is null or m.number < $3)
       order by m.number ${afterNumber === undefined ? "desc" : "asc"} limit $4`,
      [
        conversationId,
        Math.max(joinedNumber, afterNumber ?? 0),
        beforeNumber ?? null,
        limit,
      ],
    );
  }

  async add(message: NewStoredMessage): Promise<boolean> {
    const { file, call } = message;
    const made = await this.uow.query(
      `insert into chat.messages (organization_id, id, client_message_id, conversation_id, number, sender_user_id, type, text,
         file_id, file_name, file_content_type, file_size_bytes, call_id, call_video, call_outcome, call_duration_seconds,
         call_recorded, reply_to_number, created_at, updated_at)
       values (current_setting('app.organization_id')::uuid, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
         $16, $17, $18, $18)
       on conflict (organization_id, client_message_id) do nothing returning id`,
      [
        message.id,
        message.clientMessageId,
        message.conversationId,
        message.number,
        message.senderUserId,
        message.type,
        message.text ?? null,
        file?.id ?? null,
        file?.name ?? null,
        file?.contentType ?? null,
        file?.sizeBytes ?? null,
        call?.callId ?? null,
        call?.video ?? null,
        call?.outcome ?? null,
        call?.durationSeconds ?? null,
        call?.recorded ?? null,
        message.replyToNumber ?? null,
        message.createdAt.toISOString(),
      ],
    );
    return made.length > 0;
  }

  async setText(messageId: string, text: string, at: Date): Promise<void> {
    await this.uow.query(
      `update chat.messages set text = $2, edited_at = $3, updated_at = $3, ${CHANGED} where id = $1`,
      [messageId, text, at.toISOString()],
    );
  }

  async empty(messageId: string, at: Date): Promise<void> {
    await this.uow.query(
      `update chat.messages set text = null, file_id = null, file_name = null, file_content_type = null, file_size_bytes = null,
         reply_to_number = null, edited_at = null, deleted_at = $2, updated_at = $2, ${CHANGED} where id = $1`,
      [messageId, at.toISOString()],
    );
  }

  async markRecorded(messageId: string, at: Date): Promise<void> {
    await this.uow.query(
      `update chat.messages set call_recorded = true, updated_at = $2, ${CHANGED} where id = $1`,
      [messageId, at.toISOString()],
    );
  }

  async isFileUsed(fileId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from chat.messages where file_id = $1 limit 1",
      [fileId],
    );
    return rows.length > 0;
  }

  private async one(
    condition: string,
    value: string,
  ): Promise<StoredMessage | undefined> {
    const [found] = await this.read(`${SELECT} where ${condition}`, [value]);
    return found;
  }

  private async read(
    sql: string,
    values: readonly unknown[],
  ): Promise<StoredMessage[]> {
    const rows = await this.uow.query<{ message: MessageRow }>(sql, values);
    return rows.map(({ message }) => toStoredMessage(message));
  }
}
