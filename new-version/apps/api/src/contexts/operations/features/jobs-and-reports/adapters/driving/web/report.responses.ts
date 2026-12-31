import type { FailedJob } from "@/shared/jobs/failed-jobs.js";
import type { ConsoleEntry } from "../../../application/ports/platform-audit.js";

/** The contract's `PlatformAuditLogEntry`: details only for what was done in the operations console. */
export function toEntryResponse({
  inConsole,
  metadata,
  createdAt,
  ...entry
}: ConsoleEntry) {
  return {
    ...entry,
    ...(inConsole ? { metadata } : {}),
    createdAt: createdAt.toISOString(),
  };
}

/** The contract's `FailedJob`, field by field: nothing of what the job was given. */
export function toJobResponse(job: FailedJob) {
  const { id, queue, name, organizationId, errorCode, attemptsMade } = job;
  return {
    id,
    queue,
    name,
    ...(organizationId === undefined ? {} : { organizationId }),
    errorCode,
    attemptsMade,
    createdAt: job.createdAt.toISOString(),
    ...(job.finishedAt === undefined
      ? {}
      : { finishedAt: job.finishedAt.toISOString() }),
  };
}
