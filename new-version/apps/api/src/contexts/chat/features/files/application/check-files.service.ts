import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { newFileKey } from "@/shared/file-storage/file-key.js";
import type { StoredFile } from "../domain/file.js";
import { CheckQueue } from "./check-queue.js";
import { ContentJudge, type Verdict } from "./content-judge.js";
import { FileNotices } from "./ports/file-notices.js";
import { FileRepository } from "./ports/file.repository.js";
import { StorageRoom } from "./storage-room.js";
import { StoredContents } from "./stored-contents.js";

/** The job that looks at files, and makes them `READY` or `REJECTED` (DEP-FILE-10). It can come twice. */
@Injectable()
export class CheckFiles {
  private readonly logger = new Logger(CheckFiles.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly queue: CheckQueue,
    private readonly files: FileRepository,
    private readonly judge: ContentJudge,
    private readonly contents: StoredContents,
    private readonly room: StorageRoom,
    private readonly notices: FileNotices,
    private readonly uow: UnitOfWork,
  ) {}

  /** Checks those of the organization that are due, one after the other. */
  async run(organizationId: string): Promise<void> {
    let file = await this.begin(organizationId);
    while (file !== undefined) {
      // oxlint-disable-next-line no-await-in-loop -- one large file at a time
      await this.checkOrWait(file);
      // oxlint-disable-next-line no-await-in-loop
      file = await this.begin(organizationId);
    }
  }

  /**
   * A direct upload gets the key of its copy first, so the row always says where the content is (DEP-FILE-10d). The upload link still
   * works for some minutes, and no link leads to the copy: so what is checked can't be exchanged.
   */
  private async begin(organizationId: string): Promise<StoredFile | undefined> {
    return this.uow.runFor(organizationId, async () => {
      const file = await this.queue.claim(organizationId);
      const { uploadKey, fileKey: before } = file?.state ?? {};
      if (file === undefined || uploadKey === undefined) return file;
      file.copyTo(newFileKey(organizationId));
      await this.files.saveContent(file);
      if (before !== undefined)
        await this.contents.deleteLater(organizationId, [before]);
      return file;
    });
  }

  /** Never is a file let through because it couldn't be checked. */
  private async checkOrWait(file: StoredFile): Promise<void> {
    const { organizationId } = file.state;
    let verdict: Verdict;
    try {
      verdict = await this.judge.judge(file);
    } catch (error) {
      this.logger.warn(
        { err: error, fileId: file.id, organizationId },
        "a file couldn't be checked, and waits",
      );
      await this.uow.runFor(organizationId, async () =>
        this.queue.postpone(file),
      );
      return;
    }
    const finished = await this.uow.runFor(organizationId, async () =>
      this.finish(file, verdict),
    );
    if (finished !== undefined) await this.notices.checked(finished);
  }

  /** @returns Undefined when the file was deleted meanwhile, or when another check was faster. */
  private async finish(
    checked: StoredFile,
    verdict: Verdict,
  ): Promise<StoredFile | undefined> {
    const { organizationId, uploadKey, fileKey, storedBytes } = checked.state;
    const file = await this.files.findAndHold(checked.id);
    const isSame =
      file?.state.status === "PENDING" && file.state.fileKey === fileKey;
    const copy = fileKey === undefined ? [] : [fileKey];
    if (!isSame) {
      // The copy belongs to nobody. What the app stored itself went with the row.
      if (uploadKey !== undefined)
        await this.contents.deleteLater(organizationId, copy);
      return undefined;
    }
    const upload = uploadKey === undefined ? [] : [uploadKey];
    if ("reason" in verdict) {
      file.reject(verdict.reason);
      await this.contents.deleteLater(organizationId, [...upload, ...copy]);
      await this.room.giveBack(organizationId, storedBytes);
    } else {
      file.accept(new Date(), verdict.contentType);
      await this.contents.deleteLater(organizationId, upload);
    }
    await this.files.save(file);
    return file;
  }
}
