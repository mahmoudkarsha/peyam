import type { PhotoSize } from "@/shared/file-storage/photos/clean-photo.js";

/** A photo in one size, saved again. */
export interface MadePhoto {
  readonly size: PhotoSize;
  readonly content: Buffer;
}

/** Saves photos again, without what is hidden in them (DEP-FILE-16). */
export abstract class PhotoMaker {
  /** What every photo is afterwards. */
  abstract readonly contentType: string;
  /**
   * In every size.
   *
   * @throws FileTypeNotSupportedError when it can't be read as a photo.
   * @throws PhotoTooLargeError when it has too many pixels.
   */
  abstract make(original: Buffer): Promise<readonly MadePhoto[]>;
}
