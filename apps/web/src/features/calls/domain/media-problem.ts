import type { Source } from "./call";

/** Why a device doesn't work. `CANCELLED`: the person changed their mind, so nothing is shown. */
export type MediaTrouble =
  "BLOCKED" | "MISSING" | "IN_USE" | "UNSUPPORTED" | "FAILED" | "CANCELLED";

/** A microphone, camera or screen that can't be opened. */
export class MediaProblem extends Error {
  override readonly name = "MediaProblem";
  readonly source: Source;
  readonly trouble: MediaTrouble;

  constructor(source: Source, trouble: MediaTrouble) {
    super(`${source}: ${trouble}`);
    this.source = source;
    this.trouble = trouble;
  }
}

const TROUBLES: Readonly<Record<string, MediaTrouble>> = {
  NotAllowedError: "BLOCKED",
  SecurityError: "BLOCKED",
  NotFoundError: "MISSING",
  OverconstrainedError: "MISSING",
  NotReadableError: "IN_USE",
  AbortError: "IN_USE",
  TypeError: "UNSUPPORTED",
  NotSupportedError: "UNSUPPORTED",
};

/** The name of what was thrown: not every browser's error is an `Error`. */
export function nameOf(error: unknown): string {
  return typeof error === "object" && error !== null && "name" in error
    ? String(error.name)
    : "";
}

/** What the browser's error means. Closing the choice of a screen is no problem. */
export function problemOf(source: Source, error: unknown): MediaProblem {
  if (error instanceof MediaProblem) return error;
  const name = nameOf(error);
  if (source === "SCREEN" && name === "NotAllowedError")
    return new MediaProblem(source, "CANCELLED");
  return new MediaProblem(source, TROUBLES[name] ?? "FAILED");
}
