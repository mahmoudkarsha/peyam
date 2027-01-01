import { ApiError } from "@/shared/http";
import { LiveRefusal } from "@/shared/live/refusal";
import { MediaServerError } from "./room-link";

/** The code of a "no" from the API, from the live connection or from the media server. `undefined` when it is none. */
export function codeOfRefusal(error: unknown): string | undefined {
  if (error instanceof ApiError || error instanceof LiveRefusal)
    return error.code;
  return error instanceof MediaServerError
    ? "MEDIA_SERVER_UNAVAILABLE"
    : undefined;
}
