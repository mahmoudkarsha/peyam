import { describe, expect, it } from "vitest";
import { Deletion } from "./deletion.js";

const at = new Date("2026-01-01T12:00:00Z");
const later = (minutes: number) => new Date(at.getTime() + minutes * 60_000);
const made = () => Deletion.request({ id: "d", organizationId: "o" }, at);

describe("a deletion", () => {
  it("is settled after 15 minutes", () => {
    expect(made().isSettledAt(later(14.9))).toBe(false);
    expect(made().isSettledAt(later(15))).toBe(true);
  });

  it("stays open with every failure, and forgets them once it is done", () => {
    const deletion = made();

    deletion.goOnLater([
      { owner: "chat", reason: "storage down" },
      { owner: "calls", reason: "timeout" },
    ]);
    expect(deletion.isOpen).toBe(true);
    expect(deletion.state.lastError).toBe("chat: storage down; calls: timeout");

    deletion.complete(later(20));
    expect(deletion.isOpen).toBe(false);
    expect(deletion.state).toMatchObject({
      completedAt: later(20),
      lastError: undefined,
    });
  });

  it("keeps a note of at most 1000 characters", () => {
    const deletion = made();

    deletion.goOnLater([{ owner: "chat", reason: "x".repeat(5000) }]);

    expect(deletion.state.lastError).toHaveLength(1000);
  });

  it("is closed with a note when the thing exists", () => {
    const deletion = made();

    deletion.closeUntouched(later(1));

    expect(deletion.isOpen).toBe(false);
    expect(deletion.state.lastError).toContain("it exists");
  });
});
