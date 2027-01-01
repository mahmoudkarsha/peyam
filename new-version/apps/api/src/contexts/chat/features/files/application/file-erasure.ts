import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { folderOf, INCOMING } from "@/shared/file-storage/file-key.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { FileRemoval } from "./file-removal.js";
import { FileRepository } from "./ports/file.repository.js";
import { StorageLedger } from "./ports/storage-ledger.js";
import { StoredContents } from "./stored-contents.js";

const ROWS_AT_ONCE = 200;
const CONTENTS_AT_ONCE = 100;

/** Erases everything that an organization has in the storage, in small steps. */
@Injectable()
export class FileErasure {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly files: FileRepository,
    private readonly removal: FileRemoval,
    private readonly contents: StoredContents,
    private readonly ledger: StorageLedger,
    private readonly storage: FileStorage,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * One step. First the rows, then the contents that they named, and at last whatever else is in the folder of the organization.
   *
   * @returns How much was removed. 0 when nothing is left.
   * @throws StorageUnavailableError when the storage doesn't answer: ask again later.
   */
  async step(organizationId: string): Promise<number> {
    const rows = await this.uow.runFor(organizationId, async () => {
      const ids = await this.files.any(organizationId, ROWS_AT_ONCE);
      await this.removal.remove(organizationId, ids);
      return ids.length;
    });
    if (rows > 0) return rows;
    const named = await this.contents.deleteSome(organizationId);
    if (named > 0) return named;
    const folder = folderOf(organizationId);
    const others =
      (await this.storage.deleteFolder(folder, CONTENTS_AT_ONCE)) +
      (await this.storage.deleteFolder(INCOMING + folder, CONTENTS_AT_ONCE));
    if (others > 0) return others;
    await this.uow.runFor(organizationId, async () =>
      this.ledger.remove(organizationId),
    );
    return 0;
  }
}
