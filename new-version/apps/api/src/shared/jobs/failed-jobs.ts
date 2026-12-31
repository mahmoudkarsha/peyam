import type { ErrorCode } from "@/shared/errors/generated/error-code.js";
import type { Page } from "@/shared/http/page.js";

/** A job that failed for good. Never what it was given, or the error's text: both may hold customers' data. */
export interface FailedJob {
  /** Unique within its queue. */
  readonly id: string;
  readonly queue: string;
  /** The kind of work: `execute-run`. */
  readonly name: string;
  /** Missing for work of no organization. */
  readonly organizationId?: string;
  /** The code of the `DomainError` that ended the last try, else `INTERNAL_ERROR`. */
  readonly errorCode: ErrorCode;
  readonly attemptsMade: number;
  readonly createdAt: Date;
  readonly finishedAt?: Date;
}

/** A queue in which jobs failed. */
export interface FailedQueue {
  readonly name: string;
  readonly failedJobs: number;
}

/** What {@link FailedJobs.retry} did. */
export type RetryOutcome = "retried" | "not-failed" | "not-found";

/**
 * The jobs that failed for good, for whoever runs the platform. Each kind of job has a queue with its name, and the work at
 * fixed times shares the queue `schedules`. It checks no permission and writes no audit entry: that is the caller's.
 */
export abstract class FailedJobs {
  /** The queues that have failed jobs, by name, at most 100. */
  abstract queues(): Promise<FailedQueue[]>;

  /**
   * The newest first. A queue that doesn't exist is empty.
   *
   * @throws ValidationFailedError When the cursor isn't one of this list.
   */
  abstract list(
    queue: string,
    page: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<Page<FailedJob>>;

  /** Nothing when the queue has no failed job with this ID. */
  abstract find(queue: string, id: string): Promise<FailedJob | undefined>;

  /** Puts it back in its queue, with all its tries again. Of two calls at the same moment, one is `retried`. */
  abstract retry(queue: string, id: string): Promise<RetryOutcome>;
}
