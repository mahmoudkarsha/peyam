import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import type { MessageFile } from "./message.js";

/** What a file is taken for. */
export interface WantedFile {
  readonly organizationId: string;
  /** Whoever uploaded it: nobody takes a file of somebody else. */
  readonly userId: string;
  readonly fileId: string;
  readonly purpose: "MESSAGE" | "CONVERSATION_PICTURE";
}

/** What messages and conversations need of the files. Every call joins their transaction. */
export abstract class ReadyFiles {
  /**
   * From now on, the file is used.
   *
   * @throws FileNotReadyError while it is still being checked.
   * @throws FileNotUsableError when there is no such file of this person with this purpose.
   */
  abstract take(wanted: WantedFile): Promise<MessageFile>;

  /** Nothing in the chat uses these files any more. */
  abstract release(
    organizationId: string,
    fileIds: readonly string[],
  ): Promise<void>;
}

/** The file isn't there, isn't theirs, was refused, or is for something else. Which of them, nobody hears. */
export class FileNotUsableError extends DomainError {
  constructor() {
    super(ErrorCode.FILE_NOT_USABLE, "This file can't be used here.");
  }
}

/** Refuses every file. Until the feature for files is here. */
export class NoFilesYet extends ReadyFiles {
  async take(): Promise<MessageFile> {
    return Promise.reject(new FileNotUsableError());
  }
  async release(): Promise<void> {
    return Promise.resolve();
  }
}
