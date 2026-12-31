import * as Sentry from "@sentry/react";
import { ApiError } from "@/shared/http";

/**
 * Reports what nobody expects (OBS-FE-03): no answer, and 5xx. A refusal is shown to the user instead, and an overloaded
 * API reports itself.
 */
export function reportIfUnexpected(error: unknown): void {
  if (!(error instanceof ApiError)) {
    Sentry.captureException(error);
    return;
  }
  if (error.isRefusal || error.isOverloaded) return;
  Sentry.captureException(error, {
    tags: { trace_id: error.traceId ?? "none" },
  });
}
