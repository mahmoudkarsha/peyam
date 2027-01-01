import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { DirectUploads } from "@/shared/file-storage/direct-uploads.js";
import { EachOrganization } from "@/shared/jobs/each-organization.js";
import { CheckQueue } from "./check-queue.js";
import { FileRemoval } from "./file-removal.js";
import { FileChecks } from "./ports/file-checks.js";
import { FileRepository } from "./ports/file.repository.js";
import { StoredContents } from "./stored-contents.js";

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;
/** DEP-FILE-12: how old a leftover is before it goes. */
const NEVER_ARRIVED_MS = DAY_MS;
const UNUSED_MS = DAY_MS;
const REJECTED_MS = 30 * DAY_MS;
const UNFINISHED_CONTENT_MS = 2 * DAY_MS;
const BATCH = 200;

/** What one run found. */
export interface CleanedUp {
  /** Files that nobody needed. */
  removed: number;
  /** Contents in the storage that never became a file. */
  unfinished: number;
  /** Files that wait for their check for more than an hour (DEP-FILE-10e). */
  waiting: number;
}

/** Removes what nobody needs, and starts again what was forgotten. Running it twice is fine. */
@Injectable()
export class CleanUp {
  private readonly logger = new Logger(CleanUp.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly files: FileRepository,
    private readonly checks: FileChecks,
    private readonly queue: CheckQueue,
    private readonly removal: FileRemoval,
    private readonly contents: StoredContents,
    private readonly uploads: DirectUploads,
    private readonly organizations: EachOrganization,
    private readonly uow: UnitOfWork,
  ) {}

  async run(now: Date = new Date()): Promise<CleanedUp> {
    const done: CleanedUp = { removed: 0, unfinished: 0, waiting: 0 };
    const { failed } = await this.organizations.run(async (organizationId) => {
      done.removed += await this.removeLeftovers(organizationId, now);
      done.waiting += await this.wakeUp(organizationId, now);
    });
    // While a file waits for its check, its upload may be old and still needed (DEP-FILE-12a).
    if (done.waiting === 0 && failed === 0)
      done.unfinished = await this.uploads.deleteBefore(
        new Date(now.getTime() - UNFINISHED_CONTENT_MS),
      );
    this.logger.log({ ...done }, "files cleaned up");
    if (done.waiting > 0)
      this.logger.error(
        { count: done.waiting },
        "files wait for their check for more than an hour",
      );
    return done;
  }

  /** Batch after batch, each in a transaction of its own. */
  private async removeLeftovers(
    organizationId: string,
    now: Date,
  ): Promise<number> {
    const before = (age: number) => new Date(now.getTime() - age);
    const which = {
      startedBefore: before(NEVER_ARRIVED_MS),
      rejectedBefore: before(REJECTED_MS),
      unusedBefore: before(UNUSED_MS),
    };
    let removed = 0;
    let found: number;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one batch after the other
      found = await this.uow.runFor(organizationId, async () => {
        const ids = await this.files.leftovers(which, BATCH);
        await this.removal.remove(organizationId, ids);
        return ids.length;
      });
      removed += found;
    } while (found === BATCH);
    return removed;
  }

  /** Should a job have got lost, its work is still in the tables. */
  private async wakeUp(organizationId: string, now: Date): Promise<number> {
    return this.uow.runFor(organizationId, async () => {
      const files = await this.checks.countWaiting(
        new Date(now.getTime() - HOUR_MS),
      );
      if (files > 0) await this.queue.wake(organizationId, new Date());
      if (await this.contents.areWaiting())
        await this.contents.startDeleting(organizationId);
      return files;
    });
  }
}
