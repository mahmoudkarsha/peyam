import type { CallEnd } from "./call-state";

/** The key of what the person reads, below `calls.ended`, `calls.problem` or `errors`. */
export function endText(
  end: CallEnd,
): { in: "ended" | "problem"; key: string } | { in: "errors"; code: string } {
  // The settings say with the same code that the server never records.
  if (end.kind === "refused" && end.code !== "RECORDING_UNAVAILABLE")
    return { in: "errors", code: end.code };
  if (end.kind === "refused") return { in: "ended", key: end.code };
  if (end.kind === "media")
    return { in: "problem", key: `MICROPHONE_${end.problem}` };
  return { in: "ended", key: end.reason };
}

const SHORT = new Set(["ENDED", "ANSWERED_ELSEWHERE"]);

/** Whether the message goes away by itself. Whatever the person may have to do something about stays. */
export function goesAway(end: CallEnd): boolean {
  return end.kind === "over" && SHORT.has(end.reason);
}

const WORTH_ANOTHER_TRY = new Set([
  "NO_ANSWER",
  "FAILED",
  "REJECTED",
  "CALL_BUSY",
  "CALL_NEEDS_MEDIA_SERVER",
  "NO_CONNECTION",
]);

/** Whether a button to call again helps. */
export function isWorthAnotherTry(end: CallEnd): boolean {
  if (end.kind === "media") return true;
  return WORTH_ANOTHER_TRY.has(end.kind === "over" ? end.reason : end.code);
}
