import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { SentFiles } from "./ports/sent-files.js";

/** Says who may see a file because of the chat. The feature for files asks it, and knows itself who uploaded one. */
@Injectable()
export class FileAccess {
  constructor(
    private readonly files: SentFiles,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Whether the file was sent in a conversation that this person is in, after they joined, and wasn't deleted; or is the picture of a group or
   * a channel that they are in.
   */
  async maySee(
    organizationId: string,
    userId: string,
    fileId: string,
  ): Promise<boolean> {
    return this.uow.runFor(organizationId, async () =>
      this.files.isShownTo(userId, fileId),
    );
  }
}
