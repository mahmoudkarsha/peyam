import { describe, expect, it } from "vitest";
import { asSeenByTheConsole, type PlatformEntry } from "./audit-log-entry.js";

const ENTRY: PlatformEntry = {
  id: "entry",
  actorType: "USER",
  action: "conversation.created",
  targetType: "conversation",
  targetId: "chat",
  metadata: { name: "Bakery" },
  createdAt: new Date(),
  organizationId: "organization",
  inConsole: false,
};

describe("an entry in the operations console", () => {
  it("has no details of what a customer did", () => {
    expect(asSeenByTheConsole(ENTRY).metadata).toEqual({});
  });

  it("doesn't say which conversation it was", () => {
    expect(asSeenByTheConsole(ENTRY)).not.toHaveProperty("targetId");
  });

  it("says which member it was", () => {
    const entry = { ...ENTRY, targetType: "member", targetId: "rojda" };

    expect(asSeenByTheConsole(entry).targetId).toBe("rojda");
  });

  it("keeps the details of what was done in the console", () => {
    const entry = { ...ENTRY, inConsole: true };

    expect(asSeenByTheConsole(entry).metadata).toEqual({ name: "Bakery" });
  });
});
