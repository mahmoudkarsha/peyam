import { describe, expect, it } from "vitest";
import {
  asSeenByTheConsole,
  asSeenByTheOrganization,
  type PlatformEntry,
} from "./audit-log-entry.js";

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

describe("an entry in an organization", () => {
  const entry = {
    ...ENTRY,
    actorId: "person",
    actorEmail: "person@example.test",
    ip: "192.0.2.7",
  };

  it("says who of their own people did it, and from where", () => {
    expect(asSeenByTheOrganization(entry)).toEqual(entry);
  });

  it("says only that it was the platform when it was done in the console", () => {
    const seen = asSeenByTheOrganization({ ...entry, inConsole: true });

    expect(seen.actorType).toBe("PLATFORM");
    expect(seen.metadata).toEqual({ name: "Bakery" });
    expect(JSON.stringify(seen)).not.toMatch(/person|192\.0/);
  });
});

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
