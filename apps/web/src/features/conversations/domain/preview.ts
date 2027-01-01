import type { Message } from "./types";

/** What a message is, in one line of the list or of a quote. The words are the page's. */
export type Preview =
  | { kind: "text"; text: string }
  | { kind: "deleted" | "like" | "photo" | "voice" | "video" }
  | { kind: "file"; name: string }
  | { kind: "call"; call: NonNullable<Message["call"]> };

const KINDS = {
  LIKE: "like",
  IMAGE: "photo",
  AUDIO: "voice",
  VOICE: "voice",
  VIDEO: "video",
} as const;

/** The one line for a message. */
export function previewOf(
  message: Pick<Message, "type" | "text" | "file" | "call" | "deletedAt">,
): Preview {
  const { type, text, file, call, deletedAt } = message;
  if (deletedAt !== undefined) return { kind: "deleted" };
  if (type === "TEXT") return { kind: "text", text: text ?? "" };
  if (type === "CALL" && call) return { kind: "call", call };
  if (type === "FILE" || type === "CALL")
    return { kind: "file", name: file?.name ?? "" };
  return { kind: KINDS[type] };
}
