import type { StoredFile } from "../../domain/file.js";

/** What deleted rows leave behind. */
export interface Removed {
  /** Where their contents are. */
  readonly keys: readonly string[];
  /** How much room they took. */
  readonly storedBytes: number;
}

/** Which files nobody needs any more. */
export interface Leftovers {
  /** Uploads that were begun before this and never came. */
  readonly startedBefore: Date;
  /** Files that were rejected before this. */
  readonly rejectedBefore: Date;
  /** Files that are used by nothing since before this. */
  readonly unusedBefore: Date;
}

/** Keeps the files. Every call is inside `runFor(organizationId, …)`, so it only finds those of that organization. */
export abstract class FileRepository {
  abstract find(id: string): Promise<StoredFile | undefined>;
  /** The same, and nobody else changes it until the transaction ends. */
  abstract findAndHold(id: string): Promise<StoredFile | undefined>;
  abstract findMany(ids: readonly string[]): Promise<StoredFile[]>;
  /** Nobody else changes them until the transaction ends. Always in the order of their IDs, so that two never wait for each other. */
  abstract hold(ids: readonly string[]): Promise<void>;
  /** What this person made with this key in the last 24 hours. */
  abstract findByKey(
    organizationId: string,
    userId: string,
    idempotencyKey: string,
  ): Promise<StoredFile | undefined>;
  abstract add(file: StoredFile, idempotencyKey?: string): Promise<void>;
  /** Also gives the place of its check free. */
  abstract save(file: StoredFile): Promise<void>;
  /** Only where its content is, in the middle of a check. */
  abstract saveContent(file: StoredFile): Promise<void>;
  /** Deletes the rows. */
  abstract remove(ids: readonly string[]): Promise<Removed>;
  /** How many of this person's files aren't checked yet. */
  abstract countPending(userId: string): Promise<number>;
  /** At most `max` of them. */
  abstract leftovers(which: Leftovers, max: number): Promise<string[]>;
  /** At most `max` of all files of the organization, for when it is erased. */
  abstract any(organizationId: string, max: number): Promise<string[]>;
  /** The room that all files together take, counted one by one. */
  abstract sumOfStored(): Promise<number>;
}
