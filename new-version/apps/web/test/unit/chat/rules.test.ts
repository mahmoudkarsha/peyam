import { describe, expect, it } from "vitest";
import {
  byActivity,
  matching,
  titleOf,
  withConversation,
  withMessage,
  withReceipt,
} from "../../../src/features/conversations/domain/conversation";
import { durationParts } from "../../../src/features/conversations/domain/duration";
import { previewOf } from "../../../src/features/conversations/domain/preview";
import {
  hasGap,
  mergeMessages,
} from "../../../src/features/messages/domain/history";
import {
  linkParts,
  safeHref,
} from "../../../src/features/messages/domain/links";
import {
  isPassing,
  nextToSend,
  typeForFile,
  type OutboxItem,
} from "../../../src/features/messages/domain/outbox";
import { rowsOf, tickOf } from "../../../src/features/messages/domain/timeline";
import {
  downsample,
  formatClock,
  loudness,
  nextSpeed,
  placeholderPeaks,
  WAVE_BARS,
} from "../../../src/features/voice-notes/domain/waveform";
import { waitBefore } from "../../../src/shared/live/connection";
import { direct, group, message } from "../../support/chat";

type Conversation = Parameters<typeof titleOf>[0];
const a = direct() as Conversation;
const b = group() as Conversation;

describe("conversations", () => {
  it("are named, sorted, searched and replaced", () => {
    expect([titleOf(a), titleOf(b)]).toEqual(["Dilan Azad", "Harvest"]);
    expect(byActivity([b, a])).toEqual([a, b]);
    expect(matching([a, b], " HARV ")).toEqual([b]);
    expect(matching([a, b], "")).toHaveLength(2);
    expect(withConversation([a], { ...a, unreadCount: 3 })).toHaveLength(1);
  });

  it("count what is unread after a message and a receipt", () => {
    const next = message(2) as Parameters<typeof withMessage>[1];
    expect(withMessage(a, next, "me").unreadCount).toBe(1);
    expect(withMessage(a, next, next.sender.userId).myReadNumber).toBe(2);
    const edited = { ...next, id: "message-1", number: 1 };
    expect(withMessage(a, edited, "me").lastMessage).toBe(edited);
    expect(withMessage(a, { ...edited, id: "other" }, "me")).toBe(a);
    const receipt = {
      conversationId: a.id,
      userId: "me",
      deliveredNumber: 1,
      readNumber: 1,
      readByAllNumber: 1,
      deliveredToAllNumber: 1,
    };
    const unread = { ...a, unreadCount: 2 };
    expect(withReceipt(unread, receipt, "me").unreadCount).toBe(0);
    expect(withReceipt(unread, receipt, "you").unreadCount).toBe(2);
  });

  it("say what a message is, and how long a call was", () => {
    const of = (changes: object) =>
      previewOf(message(1, changes) as Parameters<typeof previewOf>[0]).kind;
    expect(of({})).toBe("text");
    expect(of({ type: "IMAGE" })).toBe("photo");
    expect(of({ type: "LIKE" })).toBe("like");
    expect(of({ type: "FILE" })).toBe("file");
    expect(of({ type: "CALL", call: {} })).toBe("call");
    expect(of({ deletedAt: "2026-12-01T08:00:00Z" })).toBe("deleted");
    expect(durationParts(5)).toEqual([["seconds", 5]]);
    expect(durationParts(120)).toEqual([["minutes", 2]]);
    expect(durationParts(125)).toHaveLength(2);
    expect(durationParts(3600)).toEqual([["hours", 1]]);
    expect(durationParts(3660)).toHaveLength(2);
  });
});

describe("messages", () => {
  const one = message(1);
  const two = message(2);

  it("merge by number, and keep the newest state", () => {
    const changed = { ...one, text: "new", changedAt: "2027-01-01T00:00:00Z" };
    expect(mergeMessages([two], [changed, one])).toEqual([changed, two]);
    expect(mergeMessages([changed], [one])).toEqual([changed]);
    expect(hasGap([one], [message(5)])).toBe(true);
    expect(hasGap([one], [two])).toBe(false);
    expect(hasGap([], [two])).toBe(false);
  });

  it("stand in days and groups, with their ticks", () => {
    const far = message(3, { createdAt: "2026-12-05T08:00:00Z" });
    expect(
      rowsOf([one, two, far]).map((row) => [row.startsDay, row.isGrouped]),
    ).toEqual([
      [true, false],
      [false, true],
      [true, false],
    ]);
    const counted = { deliveredToAllNumber: 2, readByAllNumber: 1 };
    expect([1, 2, 3].map((n) => tickOf(n, counted))).toEqual([
      "read",
      "delivered",
      "sent",
    ]);
    expect(tickOf(1, {})).toBe("sent");
  });

  it("link only web and mail addresses", () => {
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,x")).toBeUndefined();
    expect(safeHref("not an address")).toBeUndefined();
    expect(linkParts("see https://a.test/x), or mailto:a@b.test")).toEqual([
      { kind: "text", text: "see " },
      { kind: "link", text: "https://a.test/x", href: "https://a.test/x" },
      { kind: "text", text: "), or " },
      { kind: "link", text: "mailto:a@b.test", href: "mailto:a@b.test" },
    ]);
    expect(linkParts("http://")).toEqual([{ kind: "text", text: "http://" }]);
  });

  it("send in the order of writing, and a file holds nobody back", () => {
    const item = (order: number, changes: Partial<OutboxItem> = {}) => ({
      id: String(order),
      conversationId: "c",
      type: "TEXT" as const,
      createdAt: "",
      order,
      status: "waiting" as const,
      ...changes,
    });
    const file = { name: "a", contentType: "b", sizeBytes: 1 };
    expect(nextToSend([item(2), item(1)])?.id).toBe("1");
    expect(nextToSend([item(1, { file }), item(2)])?.id).toBe("2");
    expect(nextToSend([item(1, { file, fileId: "f" })])?.id).toBe("1");
    expect(nextToSend([item(1, { status: "failed" })])).toBeUndefined();
    expect(isPassing("NO_CONNECTION")).toBe(true);
    expect(isPassing("CONVERSATION_READ_ONLY")).toBe(false);
    expect(
      ["image/png", "video/mp4", "audio/ogg", "image/svg+xml"].map(typeForFile),
    ).toEqual(["IMAGE", "VIDEO", "AUDIO", "FILE"]);
  });
});

describe("voice and connection", () => {
  it("draw a waveform and count the time", () => {
    expect(downsample([], 3)).toEqual([0.08, 0.08, 0.08]);
    expect(downsample([0, 0.5, 1, 1], 2)).toEqual([0.25, 1]);
    expect(downsample([0.001], 1, 0.02)).toEqual([0.08]);
    expect(loudness(new Float32Array(2000).fill(0.5))[0]).toBeCloseTo(0.5);
    expect(placeholderPeaks("x")).toEqual(placeholderPeaks("x"));
    expect(placeholderPeaks("x")).toHaveLength(WAVE_BARS);
    expect([0, 65, 3661, Number.NaN].map(formatClock)).toEqual([
      "0:00",
      "1:05",
      "1:01:01",
      "0:00",
    ]);
    expect([1, 1.5, 2].map(nextSpeed)).toEqual([1.5, 2, 1]);
  });

  it("waits longer after each lost connection, at most 30 seconds", () => {
    expect([0, 1, 2, 10].map((attempt) => waitBefore(attempt, 0))).toEqual([
      1_000, 2_000, 4_000, 30_000,
    ]);
  });
});
