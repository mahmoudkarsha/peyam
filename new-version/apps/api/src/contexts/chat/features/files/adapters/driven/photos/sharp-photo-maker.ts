import { Injectable } from "@nestjs/common";
import {
  cleanPhoto,
  PHOTO_TYPE,
  PhotoRefusedError,
} from "@/shared/file-storage/photos/clean-photo.js";
import {
  type MadePhoto,
  PhotoMaker,
} from "../../../application/ports/photo-maker.js";
import {
  FileTypeNotSupportedError,
  PhotoTooLargeError,
} from "../../../domain/file.errors.js";

/** An opened photo takes up to 200 MB. So this many at the same time, and the others wait. */
const AT_ONCE = 2;

/** Saves photos again with sharp, in this process. */
@Injectable()
export class SharpPhotoMaker extends PhotoMaker {
  override readonly contentType = PHOTO_TYPE;
  private free = AT_ONCE;
  private readonly waiting: (() => void)[] = [];

  async make(original: Buffer): Promise<readonly MadePhoto[]> {
    await this.begin();
    try {
      const { LARGE, MEDIUM, SMALL } = await cleanPhoto(original);
      return [
        { size: "LARGE", content: LARGE },
        { size: "MEDIUM", content: MEDIUM },
        { size: "SMALL", content: SMALL },
      ];
    } catch (error) {
      if (!(error instanceof PhotoRefusedError)) throw error;
      throw error.reason === "TOO_LARGE"
        ? new PhotoTooLargeError()
        : new FileTypeNotSupportedError();
    } finally {
      this.end();
    }
  }

  private async begin(): Promise<void> {
    if (this.free > 0) {
      this.free -= 1;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }

  /** The place goes straight to who waits longest. */
  private end(): void {
    const next = this.waiting.shift();
    if (next === undefined) this.free += 1;
    else next();
  }
}
