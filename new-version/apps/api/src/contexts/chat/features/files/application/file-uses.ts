import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { FileNotUsableError } from "../domain/file.errors.js";
import type { FilePurpose } from "../domain/file.js";
import { FileRemoval } from "./file-removal.js";
import { type FileSummary, summaryOf } from "./file-summary.js";
import { FileRepository } from "./ports/file.repository.js";
import type { FilePerson } from "./upload.js";

/**
 * For whatever uses files: messages, people and conversations. They keep the ID of the file, and say here when it is used and when it
 * isn't any more. Each call joins the transaction of the caller, so a message and its file are saved together or not at all.
 */
@Injectable()
export class FileUses {
  constructor(
    private readonly files: FileRepository,
    private readonly removal: FileRemoval,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * From now on the file is used. Again for a second message, it changes nothing.
   *
   * @param person - Who does it: only their own files can be used.
   * @throws FileNotReadyError while it is checked.
   * @throws FileNotUsableError when it isn't theirs, was rejected, has another purpose, or doesn't exist.
   */
  async take(
    person: FilePerson,
    fileId: string,
    purpose: FilePurpose,
  ): Promise<FileSummary> {
    return this.uow.runFor(person.organizationId, async () => {
      const file = await this.files.findAndHold(fileId);
      if (file === undefined) throw new FileNotUsableError();
      file.assertUsable(person.userId, purpose);
      file.use();
      await this.files.save(file);
      return summaryOf(file);
    });
  }

  /**
   * Nobody takes these files until the transaction ends. Whoever wants to release some holds them first, and looks only then whether something
   * else uses them: a message that is being saved with the same file isn't seen before.
   */
  async hold(
    organizationId: string,
    fileIds: readonly string[],
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => this.files.hold(fileIds));
  }

  /** Nothing uses these files any more, so they are deleted. One that is gone already is left out. */
  async release(
    organizationId: string,
    fileIds: readonly string[],
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () =>
      this.removal.remove(organizationId, fileIds),
    );
  }
}
