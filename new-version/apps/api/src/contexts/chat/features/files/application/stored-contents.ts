import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { ContentRemovals } from "./ports/content-removals.js";

/** The job that deletes contents from the storage. Its subject is the organization. */
export const DELETE_CONTENTS = "delete-file-contents";

const BATCH = 100;

/** Contents in the storage, and their deletion, which is tried until it works (DEP-FILE-07b). */
@Injectable()
export class StoredContents {
  constructor(
    private readonly storage: FileStorage,
    private readonly removals: ContentRemovals,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /** In the transaction of the caller: the contents are deleted only when that is saved. */
  async deleteLater(
    organizationId: string,
    keys: readonly string[],
  ): Promise<void> {
    if (keys.length === 0) return;
    await this.removals.add(organizationId, keys);
    await this.startDeleting(organizationId);
  }

  /** In the transaction of the caller. */
  async startDeleting(organizationId: string): Promise<void> {
    await this.outbox.add({
      kind: "job",
      name: DELETE_CONTENTS,
      subject: organizationId,
      data: {},
    });
  }

  /** In the transaction of the caller: whether something waits that a job should have deleted by now. */
  async areWaiting(): Promise<boolean> {
    return (await this.removals.next(1)).length > 0;
  }

  /**
   * Works through the list, without a transaction while the storage works.
   *
   * @returns How many were deleted: at most one batch, so ask again until it is 0.
   * @throws StorageUnavailableError when the storage doesn't answer. What is left stays on the list.
   */
  async deleteSome(organizationId: string): Promise<number> {
    const keys = await this.uow.runFor(organizationId, async () =>
      this.removals.next(BATCH),
    );
    for (const key of keys)
      // oxlint-disable-next-line no-await-in-loop -- one connection to the storage is enough
      await this.storage.delete(key);
    if (keys.length > 0)
      await this.uow.runFor(organizationId, async () =>
        this.removals.done(keys),
      );
    return keys.length;
  }

  /** The job. */
  async deleteAll(organizationId: string): Promise<void> {
    // oxlint-disable-next-line no-await-in-loop -- one batch after the other
    while ((await this.deleteSome(organizationId)) > 0);
  }
}
