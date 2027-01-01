import { Injectable, type OnModuleInit } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type ChatReader,
  FileAudience,
  type FilePerson,
} from "../../files/index.js";
import { SentFiles } from "./ports/sent-files.js";

/** Answers the files who sees one because of the chat. They know themselves who uploaded it. */
@Injectable()
export class ChatFileReader implements ChatReader, OnModuleInit {
  constructor(
    private readonly audience: FileAudience,
    private readonly files: SentFiles,
    private readonly uow: UnitOfWork,
  ) {}

  onModuleInit(): void {
    this.audience.answerWith(this);
  }

  /**
   * Whether the file was sent in a conversation that this person is in, after they joined, and wasn't deleted; or is the picture of a group or
   * a channel that they are in.
   */
  async maySee(
    { organizationId, userId }: FilePerson,
    fileId: string,
  ): Promise<boolean> {
    return this.uow.runFor(organizationId, async () =>
      this.files.isShownTo(userId, fileId),
    );
  }
}
