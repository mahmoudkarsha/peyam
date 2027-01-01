import type { StoredFile } from "../../domain/file.js";

/** Which files wait for their check (DEP-FILE-10a). Every call is inside `runFor(organizationId, …)`. */
export abstract class FileChecks {
  /** From now on the file waits. */
  abstract add(id: string, at: Date): Promise<void>;
  /**
   * Takes the one that waits longest, and keeps everybody else away from it until `until`.
   *
   * @param places - How many of the organization are checked at the same time. Undefined when all of them are taken.
   */
  abstract claim(
    organizationId: string,
    places: number,
    until: Date,
  ): Promise<StoredFile | undefined>;
  /** The check couldn't run. */
  abstract postpone(id: string, until: Date): Promise<void>;
  /** How many arrived before this and still wait. */
  abstract countWaiting(arrivedBefore: Date): Promise<number>;
}
