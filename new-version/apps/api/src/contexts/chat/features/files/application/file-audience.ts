import { Injectable } from "@nestjs/common";
import type { FilePerson } from "./upload.js";

/** What files ask the feature that knows the messages and the conversations. Each call joins the transaction of files. */
export interface ChatReader {
  /**
   * Whether the file is in a message that the person sees now (they are in its conversation, it was sent after they joined, and it isn't
   * deleted), or is the picture of a conversation that they are in.
   */
  maySee(person: FilePerson, fileId: string): Promise<boolean>;
}

/**
 * Who sees a file because of a conversation. Conversations use files and come after them, so they answer this when the app starts. Until
 * then nobody does.
 */
@Injectable()
export class FileAudience {
  private reader: ChatReader | undefined;

  /** Called once, in `onModuleInit` of whoever knows it. */
  answerWith(reader: ChatReader): void {
    if (this.reader !== undefined)
      throw new Error(
        "Somebody answers for the files of conversations already",
      );
    this.reader = reader;
  }

  async maySee(person: FilePerson, fileId: string): Promise<boolean> {
    return (await this.reader?.maySee(person, fileId)) ?? false;
  }
}
