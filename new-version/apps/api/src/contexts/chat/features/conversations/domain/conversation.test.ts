import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import {
  ConversationIsDirectError,
  ConversationLastAdminError,
} from "./conversation.errors.js";
import {
  assertAdminStays,
  assertMayManage,
  directKeyOf,
  hasManyMembers,
  type Membership,
} from "./conversation.js";

const membership = (changes: Partial<Membership> = {}): Membership => ({
  conversationId: "conversation-1",
  userId: "person-1",
  type: "GROUP",
  role: "ADMIN",
  memberCount: 3,
  lastNumber: 0,
  newestMemberNumber: 0,
  joinedNumber: 0,
  ...changes,
});

describe("managing a conversation", () => {
  it.each(["GROUP", "CHANNEL"] as const)("is for admins of a %s", (type) => {
    expect(() => {
      assertMayManage(membership({ type }));
    }).not.toThrow();
    expect(() => {
      assertMayManage(membership({ type, role: "MEMBER" }));
    }).toThrow(ForbiddenError);
  });

  it("is never possible in a direct one", () => {
    expect(() => {
      assertMayManage(membership({ type: "DIRECT", role: "MEMBER" }));
    }).toThrow(ConversationIsDirectError);
  });
});

describe("the last admin", () => {
  it("stays one", () => {
    expect(() => {
      assertAdminStays(membership(), "MEMBER", 1);
    }).toThrow(ConversationLastAdminError);
  });

  it.each([
    ["with a second one", membership(), "MEMBER", 2],
    ["who stays admin", membership(), "ADMIN", 1],
    ["when it is about a member", membership({ role: "MEMBER" }), "MEMBER", 1],
  ] as const)("isn't asked for %s", (_, member, wanted, count) => {
    expect(() => {
      assertAdminStays(member, wanted, count);
    }).not.toThrow();
  });
});

describe("two people", () => {
  it("have the same key, whoever begins", () => {
    expect(directKeyOf("B", "a")).toBe(directKeyOf("a", "b"));
  });
});

it("has many members from 257 on", () => {
  expect([256, 257].map(hasManyMembers)).toEqual([false, true]);
});
