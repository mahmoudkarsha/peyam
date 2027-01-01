import { randomUUID } from "node:crypto";
import type { MessageFile } from "@/contexts/chat/shared/message.js";
import {
  FileNotUsableError,
  ReadyFiles,
  type WantedFile,
} from "@/contexts/chat/shared/ready-files.js";

/** Files that are ready, until the real ones are here. */
export class FakeFiles extends ReadyFiles {
  private readonly files = new Map<
    string,
    { file: MessageFile; userId: string; purpose: WantedFile["purpose"] }
  >();
  /** What nothing uses any more. */
  readonly released: string[] = [];

  /** A file of somebody that is ready. */
  add(userId: string, purpose: WantedFile["purpose"] = "MESSAGE"): MessageFile {
    const file = {
      id: randomUUID(),
      name: "plan.pdf",
      contentType: "application/pdf",
      sizeBytes: 1234,
    };
    this.files.set(file.id, { file, userId, purpose });
    return file;
  }

  async take({ userId, fileId, purpose }: WantedFile): Promise<MessageFile> {
    const found = this.files.get(fileId);
    if (found?.userId !== userId || found.purpose !== purpose)
      return Promise.reject(new FileNotUsableError());
    return Promise.resolve(found.file);
  }

  async release(_: string, fileIds: readonly string[]): Promise<void> {
    this.released.push(...fileIds);
    return Promise.resolve();
  }
}
