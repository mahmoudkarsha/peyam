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

const VIDEO = "video/mp4";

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

  async linkTo(
    key: string,
    use: RecordingUse,
    fileName: string,
  ): Promise<RecordingLink> {
    const seconds = use === "PLAY" ? LINK_SECONDS.PLAY : LINK_SECONDS.OPEN;
    const expiresAt = new Date(Date.now() + seconds * 1000);
    const url =
      use === "PLAY"
        ? await this.storage.viewUrl(key, fileName, VIDEO, seconds)
        : await this.storage.downloadUrl(key, fileName, VIDEO, seconds);
    return { url, expiresAt };
  }
}

const isMissing = (error: unknown): boolean =>
  error instanceof Error && ["NoSuchKey", "NotFound"].includes(error.name);
