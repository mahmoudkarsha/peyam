import { ApiError } from "@/shared/http";

/** The code of a failed call, so that a page can answer to it without knowing the client. */
export function codeOf(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}
