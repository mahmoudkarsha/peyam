import type {
  MessageCall,
  MessageFile,
  MessageType,
  QuotedMessage,
  StoredMessage,
} from "./message.js";

/** The first characters of a quoted text, as the contract says. */
const QUOTED_CHARACTERS = 200;

/** A row of `chat.messages` as JSON, with what it quotes. */
export interface MessageRow {
  id: string;
  client_message_id: string;
  conversation_id: string;
  number: number;
  sender_user_id: string;
  type: MessageType;
  text: string | null;
  file_id: string | null;
  file_name: string | null;
  file_content_type: string | null;
  file_size_bytes: number | null;
  call_id: string | null;
  call_video: boolean | null;
  call_outcome: MessageCall["outcome"] | null;
  call_duration_seconds: number | null;
  call_recorded: boolean | null;
  created_at: string;
  updated_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  quote: {
    id: string;
    number: number;
    sender_user_id: string;
    type: MessageType;
    text: string | null;
    deleted: boolean;
  } | null;
}

/**
 * One column with a whole message, or null. For a statement in which the message and what it quotes have these names, so that every list reads
 * its messages with it.
 */
export function messageAsJson(message: string, quote: string): string {
  return `case when ${message}.id is not null then to_jsonb(${message}) || jsonb_build_object('quote',
    case when ${quote}.id is not null then jsonb_build_object('id', ${quote}.id, 'number', ${quote}.number,
      'sender_user_id', ${quote}.sender_user_id, 'type', ${quote}.type, 'text', left(${quote}.text, ${QUOTED_CHARACTERS}),
      'deleted', ${quote}.deleted_at is not null) end) end`;
}

/** What a message quotes is in the same conversation. */
export function joinQuote(message: string, quote: string): string {
  return `left join chat.messages ${quote} on ${quote}.organization_id = ${message}.organization_id
    and ${quote}.conversation_id = ${message}.conversation_id and ${quote}.number = ${message}.reply_to_number`;
}

/** The row as the features know it. */
export function toStoredMessage(row: MessageRow): StoredMessage {
  const file = fileOf(row);
  const call = callOf(row);
  const quote = quoteOf(row);
  return {
    id: row.id,
    clientMessageId: row.client_message_id,
    conversationId: row.conversation_id,
    number: row.number,
    senderUserId: row.sender_user_id,
    type: row.type,
    ...(row.text !== null && { text: row.text }),
    ...(file !== undefined && { file }),
    ...(call !== undefined && { call }),
    ...(quote !== undefined && { quote }),
    createdAt: new Date(row.created_at),
    changedAt: new Date(row.updated_at),
    ...(row.edited_at !== null && { editedAt: new Date(row.edited_at) }),
    ...(row.deleted_at !== null && { deletedAt: new Date(row.deleted_at) }),
  };
}

function fileOf(row: MessageRow): MessageFile | undefined {
  if (row.file_id === null) return undefined;
  return {
    id: row.file_id,
    name: row.file_name ?? "",
    contentType: row.file_content_type ?? "",
    sizeBytes: row.file_size_bytes ?? 0,
  };
}

function callOf(row: MessageRow): MessageCall | undefined {
  if (row.call_id === null) return undefined;
  return {
    callId: row.call_id,
    video: row.call_video ?? false,
    outcome: row.call_outcome ?? "MISSED",
    durationSeconds: row.call_duration_seconds ?? 0,
    recorded: row.call_recorded ?? false,
  };
}

function quoteOf({ quote }: MessageRow): QuotedMessage | undefined {
  if (quote === null) return undefined;
  const { id, number, type, text, sender_user_id, deleted } = quote;
  return {
    id,
    number,
    type,
    senderUserId: sender_user_id,
    isDeleted: deleted,
    ...(text !== null && { text }),
  };
}
