import { Injectable } from "@nestjs/common";
import {
  FileStorage,
  LINK_SECONDS,
} from "@/shared/file-storage/file-storage.js";
import {
  RecordingFiles,
  type RecordingLink,
  type RecordingUse,
} from "../../../application/ports/recording-files.js";

/** In the storage of the files, where the recorder writes too. */
@Injectable()
export class StoredRecordingFiles extends RecordingFiles {
  constructor(private readonly storage: FileStorage) {
    super();
  }

  /** The storage has no other question for it: nothing of the file is read. */
  async exists(key: string): Promise<boolean> {
    try {
      (await this.storage.get(key)).destroy();
      return true;
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await this.storage.delete(key);
  }

  /** A player can use a link that saves the file too, so there is one kind of link. */
  async linkTo(
    key: string,
    _use: RecordingUse,
    fileName: string,
  ): Promise<RecordingLink> {
    const expiresAt = new Date(Date.now() + LINK_SECONDS * 1000);
    return { url: await this.storage.downloadUrl(key, fileName), expiresAt };
  }
}

const isMissing = (error: unknown): boolean =>
  error instanceof Error && ["NoSuchKey", "NotFound"].includes(error.name);
