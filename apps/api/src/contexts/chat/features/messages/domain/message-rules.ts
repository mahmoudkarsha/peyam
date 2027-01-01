import {
  ForbiddenError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import type { NewMessageType, StoredMessage } from "../../../shared/message.js";
import {
  ConversationReadOnlyError,
  MessageNotEditableError,
} from "./message.errors.js";

/** What the rules ask about somebody in a conversation. */
export interface Writer {
  readonly userId: string;
  readonly type: "DIRECT" | "GROUP" | "CHANNEL";
  readonly role: "ADMIN" | "MEMBER";
}

/** What a message says. */
export interface MessageContent {
  readonly type: NewMessageType;
  readonly text?: string | undefined;
  readonly fileId?: string | undefined;
}

/**
 * `TEXT` needs a text, `LIKE` needs nothing, and every other type needs a file and may have a text.
 *
 * @throws ValidationFailedError
 */
export function assertFits({ type, text, fileId }: MessageContent): void {
  const isAboutFile = type !== "TEXT" && type !== "LIKE";
  if (text === undefined) {
    if (type === "TEXT") throw wrong("text", "REQUIRED");
  } else {
    if (type === "LIKE") throw wrong("text", "NOT_ALLOWED");
    assertHasText(text);
  }
  if (isAboutFile && fileId === undefined) throw wrong("fileId", "REQUIRED");
  if (!isAboutFile && fileId !== undefined)
    throw wrong("fileId", "NOT_ALLOWED");
}

/** @throws ValidationFailedError when there is nothing to read in it. */
export function assertHasText(text: string): void {
  if (text.trim() === "") throw wrong("text", "REQUIRED");
}

/** @throws ConversationReadOnlyError for a member of a channel. */
export function assertMayWrite({ type, role }: Writer): void {
  if (type === "CHANNEL" && role !== "ADMIN")
    throw new ConversationReadOnlyError();
}

/**
 * Only the sender, and only what has nothing but a text.
 *
 * @throws ForbiddenError for everybody else, also for an admin.
 * @throws MessageNotEditableError
 */
export function assertMayEdit(
  { senderUserId, type, deletedAt }: StoredMessage,
  userId: string,
): void {
  if (senderUserId !== userId) throw new ForbiddenError();
  if (type !== "TEXT" || deletedAt !== undefined)
    throw new MessageNotEditableError();
}

/**
 * The sender, and the admins of a group or a channel.
 *
 * @throws ForbiddenError for everybody else.
 */
export function assertMayDelete(
  { senderUserId }: StoredMessage,
  { userId, type, role }: Writer,
): void {
  const isAdmin = type !== "DIRECT" && role === "ADMIN";
  if (senderUserId !== userId && !isAdmin) throw new ForbiddenError();
}

function wrong(
  field: string,
  code: "REQUIRED" | "NOT_ALLOWED",
): ValidationFailedError {
  return new ValidationFailedError([{ field, code }]);
}
