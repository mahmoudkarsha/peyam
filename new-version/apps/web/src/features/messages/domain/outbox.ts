/** `waiting`: to be sent. `uploading` and `checking`: its file isn't ready. `failed`: refused, until the person decides. */
export type OutboxStatus = "waiting" | "uploading" | "checking" | "failed";

/** The types of a message that a person sends. */
export type SentType =
  "TEXT" | "FILE" | "IMAGE" | "AUDIO" | "VOICE" | "VIDEO" | "LIKE";

/** A message that is written and not yet stored by the server. */
export interface OutboxItem {
  /** The `clientMessageId`: the server stores a message with it only once. */
  id: string;
  conversationId: string;
  type: SentType;
  text?: string;
  /** The message that it answers, to show the quote. */
  replyTo?: { id: string; name: string; text: string };
  createdAt: string;
  /** The place in which it was written. */
  order: number;
  status: OutboxStatus;
  /** Why it failed: a code of the error catalog, or `FILE_REJECTED`. */
  error?: string;
  file?: {
    name: string;
    contentType: string;
    sizeBytes: number;
    /** The content, until it is uploaded. */
    blob?: Blob;
  };
  fileId?: string;
}

/** The first one that can be sent now, in the order of writing. A file that isn't ready holds back nobody. */
export function nextToSend(
  items: readonly OutboxItem[],
): OutboxItem | undefined {
  return items
    .toSorted((a, b) => a.order - b.order)
    .find(
      (item) =>
        item.status === "waiting" && (!item.file || item.fileId !== undefined),
    );
}

const PASSING = new Set([
  "NO_CONNECTION",
  "RATE_LIMITED",
  "OVERLOADED",
  "INTERNAL_ERROR",
  "UNAUTHENTICATED",
]);

/** Whether trying again later can help. Anything else is a "no". */
export function isPassing(code: string): boolean {
  return PASSING.has(code);
}

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
]);

/** The type of a message with this file. */
export function typeForFile(contentType: string): SentType {
  if (IMAGE_TYPES.has(contentType)) return "IMAGE";
  if (contentType.startsWith("video/")) return "VIDEO";
  return contentType.startsWith("audio/") ? "AUDIO" : "FILE";
}
