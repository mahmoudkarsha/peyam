import { describe, expect, it } from "vitest";
import {
  ForbiddenError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import type { StoredMessage } from "../../../shared/message.js";
import {
  ConversationReadOnlyError,
  MessageNotEditableError,
} from "./message.errors.js";
import {
  assertFits,
  assertMayDelete,
  assertMayEdit,
  assertMayWrite,
  type MessageContent,
  type Writer,
} from "./message-rules.js";

const message = (changes: Partial<StoredMessage> = {}): StoredMessage => ({
  id: "message-1",
  clientMessageId: "client-1",
  conversationId: "conversation-1",
  number: 1,
  senderUserId: "sender",
  type: "TEXT",
  text: "Hi",
  createdAt: new Date(),
  changedAt: new Date(),
  ...changes,
});
const writer = (changes: Partial<Writer> = {}): Writer => ({
  userId: "somebody",
  type: "GROUP",
  role: "MEMBER",
  ...changes,
});

describe("what a message says", () => {
  it.each<MessageContent>([
    { type: "TEXT", text: "Hi" },
    { type: "LIKE" },
    { type: "IMAGE", fileId: "file" },
    { type: "FILE", fileId: "file", text: "see page 2" },
  ])("fits its type: $type", (content) => {
    expect(() => {
      assertFits(content);
    }).not.toThrow();
  });

  it.each<[MessageContent, object]>([
    [{ type: "TEXT" }, { field: "text", code: "REQUIRED" }],
    [
      { type: "TEXT", text: " \n " },
      { field: "text", code: "REQUIRED" },
    ],
    [
      { type: "TEXT", text: "Hi", fileId: "file" },
      { field: "fileId", code: "NOT_ALLOWED" },
    ],
    [
      { type: "LIKE", text: "Hi" },
      { field: "text", code: "NOT_ALLOWED" },
    ],
    [
      { type: "VOICE", text: "Hi" },
      { field: "fileId", code: "REQUIRED" },
    ],
  ])("is refused when it doesn't: %o", (content, problem) => {
    const check = () => {
      assertFits(content);
    };

    expect(check).toThrow(ValidationFailedError);
    expect(check).toThrow(expect.objectContaining({ errors: [problem] }));
  });
});

describe("writing", () => {
  it("is for everybody in a group, and only for admins in a channel", () => {
    const check = (who: Writer) => () => {
      assertMayWrite(who);
    };

    expect(check(writer())).not.toThrow();
    expect(check(writer({ type: "CHANNEL", role: "ADMIN" }))).not.toThrow();
    expect(check(writer({ type: "CHANNEL" }))).toThrow(
      ConversationReadOnlyError,
    );
  });
});

describe("editing", () => {
  const check = (changes: Partial<StoredMessage>, userId: string) => () => {
    assertMayEdit(message(changes), userId);
  };

  it("is only for the sender", () => {
    expect(check({}, "sender")).not.toThrow();
    expect(check({}, "somebody")).toThrow(ForbiddenError);
  });

  it.each<Partial<StoredMessage>>([
    { type: "IMAGE" },
    { type: "LIKE" },
    { deletedAt: new Date() },
  ])("is only for a text that is there: %o", (changes) => {
    expect(check(changes, "sender")).toThrow(MessageNotEditableError);
  });
});

describe("deleting", () => {
  const check = (who: Partial<Writer>) => () => {
    assertMayDelete(message(), writer(who));
  };

  it("is for the sender and for admins of a group", () => {
    expect(check({ userId: "sender" })).not.toThrow();
    expect(check({ role: "ADMIN" })).not.toThrow();
    expect(check({})).toThrow(ForbiddenError);
    expect(check({ type: "DIRECT", role: "ADMIN" })).toThrow(ForbiddenError);
  });
});
