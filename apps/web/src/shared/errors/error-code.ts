import { ApiError } from "@/shared/http";

/** The code of a failed call, so that a page can answer to it without knowing the client. */
export function codeOf(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}

/** Whether the API answered "no": trying again won't help. */
export function isRefusal(error: unknown): boolean {
  return error instanceof ApiError && error.isRefusal;
}
