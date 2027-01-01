import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mayOpen } from "@/shared/file-storage/content-disposition.js";
import {
  FileStorage,
  LINK_SECONDS,
} from "@/shared/file-storage/file-storage.js";
import type { PhotoSize } from "@/shared/file-storage/photos/clean-photo.js";
import { FileNotViewableError } from "../domain/file.errors.js";
import { isPlayed, isViewable, savedName } from "../domain/file-type.js";
import type { StoredFile } from "../domain/file.js";
import { FileAccess } from "./file-access.js";
import type { FilePerson } from "./upload.js";

/** Links to a file. They are never stored and never logged. */
export interface FileLinks {
  readonly downloadUrl: string;
  /** Only when a browser can open it safely (DEP-FILE-14a). */
  readonly viewUrl?: string | undefined;
  readonly expiresAt: Date;
}

/** A file, and its links when it is `READY`. */
export interface FileWithLinks {
  readonly file: StoredFile;
  readonly links?: FileLinks | undefined;
}

/** Shows files. A link is made only after the person was checked (DEP-FILE-02d). */
@Injectable()
export class FileReader {
  constructor(
    private readonly access: FileAccess,
    private readonly storage: FileStorage,
    private readonly uow: UnitOfWork,
  ) {}

  /** @throws FileNotFoundError when the person may not see it. */
  async get(person: FilePerson, id: string): Promise<FileWithLinks> {
    const file = await this.find(person, id);
    const { status, contentType, name } = file.state;
    if (status !== "READY") return { file };
    const expiresAt = new Date(Date.now() + LINK_SECONDS.OPEN * 1000);
    const as = [savedName(name, contentType), contentType] as const;
    const downloadUrl = await this.storage.downloadUrl(file.keyOf(), ...as);
    const viewUrl = mayOpen(contentType)
      ? await this.storage.viewUrl(file.keyOf(), ...as)
      : undefined;
    return { file, links: { downloadUrl, viewUrl, expiresAt } };
  }

  /**
   * A link for a picture or a player. What a browser shouldn't open by itself has a link that saves it: a player plays that as well.
   *
   * @param size - Only for photos.
   * @throws FileNotFoundError, FileNotReadyError, or FileNotViewableError when it can only be downloaded.
   */
  async contentUrl(
    person: FilePerson,
    id: string,
    size?: PhotoSize,
  ): Promise<string> {
    const file = await this.find(person, id);
    const { contentType, name } = file.state;
    file.assertReady();
    if (!isViewable(contentType)) throw new FileNotViewableError(id);
    const seconds = isPlayed(contentType)
      ? LINK_SECONDS.PLAY
      : LINK_SECONDS.OPEN;
    const as = [savedName(name, contentType), contentType, seconds] as const;
    const key = file.keyOf(size);
    return mayOpen(contentType)
      ? this.storage.viewUrl(key, ...as)
      : this.storage.downloadUrl(key, ...as);
  }

  private async find(person: FilePerson, id: string): Promise<StoredFile> {
    return this.uow.runFor(person.organizationId, async () =>
      this.access.findVisible(person, id),
    );
  }
}
