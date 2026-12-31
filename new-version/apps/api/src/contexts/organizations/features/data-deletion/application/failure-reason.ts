import { safeError } from "@/shared/logging/safe-error.js";

/** Why something failed, for a note that is stored: without the text of a database error, which can have personal data in it. */
export function reasonOf(error: unknown): string {
  const { message, code } = safeError(error) as {
    readonly message?: unknown;
    readonly code?: unknown;
  };
  const text = typeof message === "string" ? message : "unknown error";
  return typeof code === "string" ? `${text} (${code})` : text;
}
