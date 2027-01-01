import { Injectable } from "@nestjs/common";
import { FileRepository } from "./ports/file.repository.js";
import { StorageRoom } from "./storage-room.js";
import { StoredContents } from "./stored-contents.js";

/** Removes files with all that belongs to them. Every call is inside `runFor(organizationId, …)`. */
@Injectable()
export class FileRemoval {
  constructor(
    private readonly files: FileRepository,
    private readonly contents: StoredContents,
    private readonly room: StorageRoom,
  ) {}

  /** The rows go now and their room is free; the contents follow after the transaction. */
  async remove(organizationId: string, ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    const { keys, storedBytes } = await this.files.remove(ids);
    await this.contents.deleteLater(organizationId, keys);
    await this.room.giveBack(organizationId, storedBytes);
  }
}
