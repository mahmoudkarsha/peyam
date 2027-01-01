import { Injectable } from "@nestjs/common";
import { Outbox } from "@/shared/messaging/outbox.js";
import type { StoredFile } from "../domain/file.js";
import { FileChecks } from "./ports/file-checks.js";

/** The job that checks the files of an organization. Its subject is the organization. */
export const CHECK_FILES = "check-files";

const MINUTE_MS = 60_000;
/** A check that takes longer was cut off, and somebody else takes the file. */
const LEASE_MS = 10 * MINUTE_MS;
const LONGEST_WAIT_MINUTES = 60;
/** How many files the worker checks at the same time. */
export const PLACES = 4;
/** And how many of one organization: half of them, so that nobody holds up the others (TENANT-08a). */
const PLACES_OF_ONE = PLACES / 2;

/**
 * Which files wait for their check. The table is the list of work (DEP-FILE-10a), and a job says that there is something on it: so no
 * list of all organizations has to be read. Every call is inside `runFor(organizationId, …)`.
 */
@Injectable()
export class CheckQueue {
  constructor(
    private readonly checks: FileChecks,
    private readonly outbox: Outbox,
  ) {}

  /** The content has arrived. */
  async add({ id, state }: StoredFile, now: Date): Promise<void> {
    await this.checks.add(id, now);
    await this.wake(state.organizationId, now);
  }

  /**
   * The next file of the organization. Undefined when none is due, or when it has all its places: whoever is done with one takes the
   * next.
   */
  async claim(organizationId: string): Promise<StoredFile | undefined> {
    const until = new Date(Date.now() + LEASE_MS);
    const file = await this.checks.claim(organizationId, PLACES_OF_ONE, until);
    // Should this process end in the middle, this job takes the file again.
    if (file !== undefined) await this.wake(organizationId, until);
    return file;
  }

  /** The storage or the scanner is away: again after a minute, then less often, and at least every hour (DEP-FILE-10c). */
  async postpone({ id, state }: StoredFile): Promise<void> {
    const minutes = Math.min(2 ** state.checkAttempts, LONGEST_WAIT_MINUTES);
    const until = new Date(Date.now() + minutes * MINUTE_MS);
    await this.checks.postpone(id, until);
    await this.wake(state.organizationId, until);
  }

  /** Starts the job, at this time. */
  async wake(organizationId: string, at: Date): Promise<void> {
    await this.outbox.add({
      kind: "job",
      name: CHECK_FILES,
      subject: organizationId,
      data: {},
      sendAt: at,
    });
  }
}
