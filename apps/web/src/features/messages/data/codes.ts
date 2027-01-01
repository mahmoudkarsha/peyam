import { ApiError } from "@/shared/http";
import { LiveRefusal } from "@/shared/live/refusal";

/** The code of a failed call, over HTTP or live. */
export function failureCode(error: unknown): string {
  if (error instanceof ApiError || error instanceof LiveRefusal)
    return error.code;
  return "INTERNAL_ERROR";
}
