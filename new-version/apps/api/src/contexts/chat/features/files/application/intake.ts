import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import {
  FileTooLargeError,
  FileTypeNotSupportedError,
} from "../domain/file.errors.js";
import { largestInRequest } from "../domain/file-limits.js";
import { isPhoto } from "../domain/file-type.js";
import type { StoredFile } from "../domain/file.js";
import { ContentKeeper } from "./content-keeper.js";
import { typeOfBuffer } from "./content-type.js";
import { UploadRules } from "./ports/upload-rules.js";
import { Reservation } from "./reservation.js";
import { StorageRoom } from "./storage-room.js";
import type { Upload } from "./upload.js";

/** Saving photos again takes a processor for a second each, so one person can't do it without an end. */
const UPLOADS_PER_MINUTE = 60;

/** Takes a file that comes through the app: what it is, whether it fits, and where it goes (rules 1 to 5). */
@Injectable()
export class Intake {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly rules: UploadRules,
    private readonly room: StorageRoom,
    private readonly reservation: Reservation,
    private readonly keeper: ContentKeeper,
    private readonly limiter: RateLimiter,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * @returns The file: a photo is `READY`, and everything else waits for its check.
   * @throws FileTooLargeError, FileTypeNotSupportedError, FilePendingLimitReachedError or StorageFullError.
   */
  async store(upload: Upload): Promise<StoredFile> {
    const { organizationId, userId, content, purpose } = upload;
    const idempotencyKey = keyOf(upload);
    const before = await this.uow.runFor(organizationId, async () =>
      this.reservation.madeWith(organizationId, userId, idempotencyKey),
    );
    if (before !== undefined) return before;
    await this.limiter.takeOne(
      `files:${organizationId}:${userId}`,
      UPLOADS_PER_MINUTE,
    );
    const contentType = await this.inspect(upload);
    await this.room.assertFits(organizationId, content.length);
    if (isPhoto(contentType))
      return this.keeper.keepPhoto({ ...upload, idempotencyKey });
    if (purpose !== "MESSAGE") throw new FileTypeNotSupportedError();
    return this.keeper.keep({ ...upload, idempotencyKey }, contentType);
  }

  private async inspect({
    organizationId,
    purpose,
    name,
    content,
  }: Upload): Promise<string> {
    const limit = largestInRequest(
      purpose,
      await this.rules.largestUpload(organizationId),
    );
    if (content.length > limit) throw new FileTooLargeError(limit);
    const contentType = await typeOfBuffer(content, name);
    if (contentType === undefined) throw new FileTypeNotSupportedError();
    return contentType;
  }
}

/** A key counts for this way of uploading. */
const keyOf = ({ idempotencyKey }: Upload): string | undefined =>
  idempotencyKey === undefined ? undefined : `file:${idempotencyKey}`;
