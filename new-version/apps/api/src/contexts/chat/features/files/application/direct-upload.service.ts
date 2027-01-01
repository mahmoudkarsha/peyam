import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { DirectUploads } from "@/shared/file-storage/direct-uploads.js";
import { newUploadKey } from "@/shared/file-storage/file-key.js";
import { LINK_SECONDS } from "@/shared/file-storage/file-storage.js";
import {
  FileTooLargeError,
  FileTypeNotSupportedError,
} from "../domain/file.errors.js";
import { MAX_PENDING } from "../domain/file-limits.js";
import { fileName } from "../domain/file-name.js";
import { isPhoto, supportedType } from "../domain/file-type.js";
import { StoredFile } from "../domain/file.js";
import { CheckQueue } from "./check-queue.js";
import { FileAccess } from "./file-access.js";
import { FileRepository } from "./ports/file.repository.js";
import { UploadRules } from "./ports/upload-rules.js";
import { Reservation } from "./reservation.js";
import { StorageRoom } from "./storage-room.js";
import type { AnnouncedUpload, FilePerson } from "./upload.js";

/** The file whose room is taken, and the link to send its content to. */
export interface StartedUpload {
  readonly file: StoredFile;
  readonly uploadUrl: string;
  readonly uploadExpiresAt: Date;
}

/** Large files, which go to the storage without passing through the app (rules 6 and 7). */
@Injectable()
export class DirectUploadService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly rules: UploadRules,
    private readonly reservation: Reservation,
    private readonly links: DirectUploads,
    private readonly files: FileRepository,
    private readonly access: FileAccess,
    private readonly room: StorageRoom,
    private readonly checks: CheckQueue,
    private readonly uow: UnitOfWork,
  ) {}

  /** Type, size and room are checked before there is a link (DEP-FILE-11b). */
  async start(upload: AnnouncedUpload): Promise<StartedUpload> {
    const { organizationId, contentType: said, sizeBytes } = upload;
    const limit = await this.rules.largestUpload(organizationId);
    if (sizeBytes > limit) throw new FileTooLargeError(limit);
    const contentType = supportedType(said);
    // A photo comes through the app, which saves it again (DEP-FILE-16d).
    if (contentType === undefined || isPhoto(contentType))
      throw new FileTypeNotSupportedError();
    const file = await this.reserve(upload, contentType);
    // When the same request was repeated after its file was checked, this link leads to where nobody looks.
    const uploadKey = file.state.uploadKey ?? newUploadKey(organizationId);
    const uploadUrl = await this.links.uploadUrl(uploadKey, {
      contentType: said,
      sizeBytes: file.state.sizeBytes,
    });
    const uploadExpiresAt = new Date(Date.now() + LINK_SECONDS.UPLOAD * 1000);
    return { file, uploadUrl, uploadExpiresAt };
  }

  /**
   * The content was sent. Saying it twice changes nothing.
   *
   * @throws FileNotFoundError when the person has no such file.
   * @throws StorageFullError when the organization has gone over its limit since the upload began, or the limit is smaller by now.
   */
  async complete(person: FilePerson, id: string): Promise<void> {
    await this.uow.runFor(person.organizationId, async () => {
      const file = await this.access.holdOwn(person, id);
      const now = new Date();
      if (file.state.uploadKey === undefined || !file.arrive(now)) return;
      await this.room.assertStillFits(person.organizationId);
      await this.files.save(file);
      await this.checks.add(file, now);
    });
  }

  private async reserve(
    upload: AnnouncedUpload,
    contentType: string,
  ): Promise<StoredFile> {
    const { organizationId, userId, name, sizeBytes, idempotencyKey } = upload;
    const file = StoredFile.reserve(
      {
        id: randomUUIDv7(),
        organizationId,
        uploadedBy: userId,
        purpose: "MESSAGE",
        name: fileName(name),
        contentType,
        sizeBytes,
        uploadKey: newUploadKey(organizationId),
      },
      new Date(),
    );
    const before = await this.uow.runFor(organizationId, async () =>
      this.reservation.add(file, {
        idempotencyKey:
          idempotencyKey === undefined ? undefined : `upload:${idempotencyKey}`,
        maxPending: MAX_PENDING,
      }),
    );
    return before ?? file;
  }
}
