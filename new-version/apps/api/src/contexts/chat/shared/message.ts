import { type PeopleById, type Person, personIn } from "./person.js";

/** What people send. */
export type NewMessageType =
  "TEXT" | "FILE" | "IMAGE" | "AUDIO" | "VOICE" | "VIDEO" | "LIKE";
/** `CALL` is written by the server when a call ends. */
export type MessageType = NewMessageType | "CALL";

/** What a message keeps of its file, so that a list of messages asks for no file. */
export interface MessageFile {
  readonly id: string;
  readonly name: string;
  readonly contentType: string;
  readonly sizeBytes: number;
}

/** What a message tells of a call. */
export interface MessageCall {
  readonly callId: string;
  readonly video: boolean;
  readonly outcome: "COMPLETED" | "MISSED";
  readonly durationSeconds: number;
  readonly recorded: boolean;
}

/** The message that another one answers, with the beginning of its text. */
export interface QuotedMessage {
  readonly id: string;
  readonly number: number;
  readonly senderUserId: string;
  readonly type: MessageType;
  readonly text?: string;
  readonly isDeleted: boolean;
}

/** A message as it is stored, for no reader yet. */
export interface StoredMessage {
  readonly id: string;
  readonly clientMessageId: string;
  readonly conversationId: string;
  readonly number: number;
  readonly senderUserId: string;
  readonly type: MessageType;
  readonly text?: string;
  readonly file?: MessageFile;
  readonly call?: MessageCall;
  readonly quote?: QuotedMessage;
  readonly createdAt: Date;
  readonly changedAt: Date;
  readonly editedAt?: Date;
  readonly deletedAt?: Date;
}

/** A message, as the contract describes it: the same over HTTP and over the live connection. */
export interface MessageResponse {
  id: string;
  clientMessageId: string;
  conversationId: string;
  number: number;
  sender: Person;
  type: MessageType;
  text?: string;
  file?: MessageFile;
  call?: MessageCall;
  replyTo?: {
    id: string;
    number: number;
    sender?: Person;
    type: MessageType;
    text?: string;
  };
  createdAt: string;
  changedAt: string;
  editedAt?: string;
  deletedAt?: string;
}

/** Everybody whom a message names. */
export function peopleIn({ senderUserId, quote }: StoredMessage): string[] {
  return quote === undefined
    ? [senderUserId]
    : [senderUserId, quote.senderUserId];
}

/**
 * The message for one reader.
 *
 * @param joinedNumber - The newest message when the reader joined. Of a quote from before, they see only that there was one.
 */
export function toMessageResponse(
  message: StoredMessage,
  joinedNumber: number,
  people: PeopleById,
): MessageResponse {
  const { senderUserId, quote, createdAt, changedAt, ...rest } = message;
  const { editedAt, deletedAt, ...same } = rest;
  return {
    ...same,
    sender: personIn(people, senderUserId),
    ...(quote !== undefined && {
      replyTo: toQuote(quote, joinedNumber, people),
    }),
    createdAt: createdAt.toISOString(),
    changedAt: changedAt.toISOString(),
    ...(editedAt !== undefined && { editedAt: editedAt.toISOString() }),
    ...(deletedAt !== undefined && { deletedAt: deletedAt.toISOString() }),
  };
}

function toQuote(
  { id, number, type, text, senderUserId, isDeleted }: QuotedMessage,
  joinedNumber: number,
  people: PeopleById,
): NonNullable<MessageResponse["replyTo"]> {
  if (isDeleted || number <= joinedNumber) return { id, number, type };
  return {
    id,
    number,
    type,
    sender: personIn(people, senderUserId),
    ...(text !== undefined && { text }),
  };
}
