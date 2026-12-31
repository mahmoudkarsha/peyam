import { Injectable } from "@nestjs/common";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import type { Page } from "@/shared/http/page.js";
import {
  type FailedJob,
  type FailedQueue,
  FailedJobs,
} from "@/shared/jobs/failed-jobs.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import { JobNotFailedError, UnknownJobError } from "../domain/job.errors.js";

/** The failed jobs of the platform. Nothing of what a job was given is ever shown: that is customers' data. */
@Injectable()
export class FailedJobsAdministration {
  constructor(
    private readonly failed: FailedJobs,
    private readonly jobs: Jobs,
    private readonly log: ConsoleLog,
  ) {}

  async queues(): Promise<FailedQueue[]> {
    return this.failed.queues();
  }

  /** Reading jobs is written to the audit log, once per super admin within an hour. */
  async list(
    userId: string,
    queue: string,
    page: { limit: number; cursor?: string | undefined },
  ): Promise<Page<FailedJob>> {
    await this.requireQueue(queue);
    const found = await this.failed.list(queue, page);
    if (found.items.length > 0)
      await this.log.visit(`failed-jobs:${userId}`, {
        action: "failed-job.viewed",
        target: { type: "job-queue", id: queue },
      });
    return found;
  }

  /** Puts a failed job back. Of two requests at the same moment, one does, and the other hears that it isn't failed. */
  async retry(queue: string, id: string): Promise<void> {
    const job = await this.failed.find(queue, id);
    const outcome = await this.failed.retry(queue, id);
    // Looked at only now: once the last failed job of a kind that is gone from the code waits again, its queue has none.
    if (outcome === "not-found") {
      await this.requireQueue(queue);
      throw new UnknownJobError();
    }
    if (outcome === "not-failed") throw new JobNotFailedError();
    await this.log.write({
      action: "job.retried",
      target: { type: "job", id },
      metadata: { queue, name: job?.name },
    });
  }

  /** A queue of a kind of job, or one that has failed jobs, such as of a kind that is gone from the code. */
  private async requireQueue(queue: string): Promise<void> {
    if (this.jobs.knows(queue)) return;
    const withFailures = await this.failed.queues();
    if (withFailures.some(({ name }) => name === queue)) return;
    throw new ValidationFailedError([{ field: "queue", code: "NOT_ALLOWED" }]);
  }
}
