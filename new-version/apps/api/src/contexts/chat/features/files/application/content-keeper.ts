import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { newFileKey } from "@/shared/file-storage/file-key.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { FileNotFoundError } from "../domain/file.errors.js";
import { MAX_PENDING } from "../domain/file-limits.js";
import { fileName } from "../domain/file-name.js";
import { type NewFile, StoredFile } from "../domain/file.js";
import { CheckQueue } from "./check-queue.js";
import { FileRemoval } from "./file-removal.js";
import { FileRepository } from "./ports/file.repository.js";
import { PhotoMaker } from "./ports/photo-maker.js";
import { type Conditions, Reservation } from "./reservation.js";
import type { Upload } from "./upload.js";

/** One content and where it goes. */
interface Part {
  readonly key: string;
  readonly content: Buffer;
}

/** Puts the contents of a file into the storage: first the row, then the contents, then the word that they are there (DEP-FILE-07a). */
@Injectable()
export class ContentKeeper {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly reservation: Reservation,
    private readonly files: FileRepository,
    private readonly checks: CheckQueue,
    private readonly removal: FileRemoval,
    private readonly photos: PhotoMaker,
    private readonly storage: FileStorage,
    private readonly uow: UnitOfWork,
  ) {}

  /** Saves a photo again in every size. What a virus needs doesn't survive that, so it is `READY` at once (DEP-FILE-16e). */
  async keepPhoto(upload: Upload): Promise<StoredFile> {
    const { contentType } = this.photos;
    const made = await this.photos.make(upload.content);
    const parts = made.map(({ size, content }) => ({
      size,
      content,
      key: newFileKey(upload.organizationId),
    }));
    const pictures = parts.map(({ size, key, content }) => ({
      size,
      fileKey: key,
      sizeBytes: content.length,
    }));
    const largest = pictures.find(({ size }) => size === "LARGE");
    const file = newFile(upload, {
      contentType,
      pictures,
      sizeBytes: largest?.sizeBytes ?? 0,
    });
    return this.store(file, parts, upload);
  }

  /** Everything else waits until it was looked at. */
  async keep(upload: Upload, contentType: string): Promise<StoredFile> {
    const { content, organizationId, idempotencyKey } = upload;
    const key = newFileKey(organizationId);
    const file = newFile(upload, {
      contentType,
      sizeBytes: content.length,
      fileKey: key,
    });
    return this.store(file, [{ key, content }], {
      idempotencyKey,
      maxPending: MAX_PENDING,
    });
  }

  private async store(
    file: StoredFile,
    parts: readonly Part[],
    conditions: Conditions,
  ): Promise<StoredFile> {
    const { organizationId, contentType } = file.state;
    const before = await this.uow.runFor(organizationId, async () =>
      this.reservation.add(file, {
        idempotencyKey: conditions.idempotencyKey,
        maxPending: conditions.maxPending,
      }),
    );
    if (before !== undefined) return before;
    try {
      for (const { key, content } of parts)
        // oxlint-disable-next-line no-await-in-loop -- one connection to the storage is enough
        await this.storage.put(key, content, contentType);
      return await this.finish(file);
    } catch (error) {
      // Neither the row nor the content stays.
      await this.uow.runFor(organizationId, async () =>
        this.removal.remove(organizationId, [file.id]),
      );
      throw error;
    }
  }

  private async finish({ id, state }: StoredFile): Promise<StoredFile> {
    return this.uow.runFor(state.organizationId, async () => {
      const file = await this.files.findAndHold(id);
      // Its owner deleted it while it was stored.
      if (file === undefined) throw new FileNotFoundError(id);
      const now = new Date();
      if (state.pictures.length > 0) {
        file.accept(now);
        await this.files.save(file);
      } else {
        file.arrive(now);
        await this.files.save(file);
        await this.checks.add(file, now);
      }
      return file;
    });
  }
}

function newFile(
  { organizationId, userId, purpose, name }: Upload,
  content: Pick<NewFile, "contentType" | "sizeBytes" | "fileKey" | "pictures">,
): StoredFile {
  return StoredFile.reserve(
    {
      id: randomUUIDv7(),
      organizationId,
      uploadedBy: userId,
      purpose,
      name: fileName(name),
      ...content,
    },
    new Date(),
  );
}
