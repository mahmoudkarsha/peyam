// Forms of values that differ each time, and shapes that many tests compare.
import { expect } from "@playwright/test";
import type { Message, Person, Settings } from "./world.ts";

/** Any time, written as ISO 8601. */
export const anyTime = expect.stringMatching(
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,
) as unknown as string;
/** Any identifier. */
export const anyId = expect.stringMatching(
  /^[\w-]{8,64}$/,
) as unknown as string;

/** The settings of a new organization. */
export const NEW_SETTINGS: Settings = {
  oneDeviceOnly: false,
  maxUploadMB: 100,
  calls: true,
  video: true,
  groupCalls: true,
  screenShare: true,
  maxCallPeople: 50,
  recordCalls: false,
  recordCallsChangedAt: null,
  recordingDays: null,
};

/** A text message as it is right after it was sent. */
export function textMessage(
  from: Person,
  conversation: string,
  number: number,
  text: string,
): Message {
  return {
    id: anyId,
    key: anyId,
    conversation,
    number,
    from: from.id,
    kind: "text",
    text,
    file: null,
    replyTo: null,
    sentAt: anyTime,
    changedAt: anyTime,
    editedAt: null,
    deletedAt: null,
  };
}

/** A picture of one point. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Takes the way of a call off what is said of it, so that a test compares it by itself, at its end. */
export function wayApart<T extends { way: unknown }>(
  said: T | null | undefined,
): { way: T["way"]; rest: Omit<T, "way"> } {
  if (said === null || said === undefined) throw new Error("no call is there");
  const { way, ...rest } = said;
  return { way, rest };
}
