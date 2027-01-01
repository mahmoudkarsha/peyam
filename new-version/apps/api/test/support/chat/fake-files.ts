import { randomUUID } from "node:crypto";
import { FileNotUsableError } from "@/contexts/chat/features/files/domain/file.errors.js";
import type { FilePurpose } from "@/contexts/chat/features/files/domain/file.js";
import type { FilePerson } from "@/contexts/chat/features/files/index.js";
import type { MessageFile } from "@/contexts/chat/shared/message.js";

/** In the place of `FileUses`, for tests that need many files and no content. */
export class FakeFiles {
  private readonly files = new Map<
    string,
    { file: MessageFile; userId: string; purpose: FilePurpose }
  >();
  /** What nothing uses any more. */
  readonly released: string[] = [];

  /** A file of somebody that is ready. */
  add(userId: string, purpose: FilePurpose = "MESSAGE"): MessageFile {
    const file = {
      id: randomUUID(),
      name: "plan.pdf",
      contentType: "application/pdf",
      sizeBytes: 1234,
    };
    this.files.set(file.id, { file, userId, purpose });
    return file;
  }

  async take(
    { userId }: FilePerson,
    fileId: string,
    purpose: FilePurpose,
  ): Promise<MessageFile> {
    const found = this.files.get(fileId);
    if (found?.userId !== userId || found.purpose !== purpose)
      return Promise.reject(new FileNotUsableError());
    return Promise.resolve(found.file);
  }

  /** Two at the same moment are a matter of the real ones: `real-files.int.test.ts`. */
  async hold(): Promise<void> {
    return Promise.resolve();
  }

  async release(_: string, fileIds: readonly string[]): Promise<void> {
    this.released.push(...fileIds);
    return Promise.resolve();
  }
}
