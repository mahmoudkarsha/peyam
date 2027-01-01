import { Injectable } from "@nestjs/common";
import { FilePendingLimitReachedError } from "../domain/file.errors.js";
import type { StoredFile } from "../domain/file.js";
import { FileRepository } from "./ports/file.repository.js";
import { StorageRoom } from "./storage-room.js";

/** What counts for a new file besides its size. */
export interface Conditions {
  /** The header with which a repeated request makes nothing twice, and the way of uploading: each has its own. */
  readonly idempotencyKey?: string | undefined;
  /** How many files of the person can wait for their check. Without it, this one doesn't wait. */
  readonly maxPending?: number | undefined;
}

/** Takes the room for a file before anything is stored (DEP-FILE-07a). Every call is inside `runFor(organizationId, …)`. */
@Injectable()
export class Reservation {
  constructor(
    private readonly files: FileRepository,
    private readonly room: StorageRoom,
  ) {}

  /** What an earlier request with this key made. */
  async madeWith(
    organizationId: string,
    userId: string,
    idempotencyKey: string | undefined,
  ): Promise<StoredFile | undefined> {
    if (idempotencyKey === undefined) return undefined;
    return this.files.findByKey(organizationId, userId, idempotencyKey);
  }

  /**
   * Adds the row of a file, one after the other for each organization.
   *
   * @returns What another request with the same key made meanwhile. Nothing is added then.
   * @throws FilePendingLimitReachedError when too many files of the person wait.
   * @throws StorageFullError when there is no room.
   */
  async add(
    file: StoredFile,
    { idempotencyKey, maxPending }: Conditions,
  ): Promise<StoredFile | undefined> {
    const { organizationId, uploadedBy, storedBytes } = file.state;
    await this.room.wait(organizationId);
    const before = await this.madeWith(
      organizationId,
      uploadedBy,
      idempotencyKey,
    );
    if (before !== undefined) return before;
    if (
      maxPending !== undefined &&
      (await this.files.countPending(uploadedBy)) >= maxPending
    )
      throw new FilePendingLimitReachedError(maxPending);
    await this.room.take(organizationId, storedBytes);
    await this.files.add(file, idempotencyKey);
    return undefined;
  }
}
