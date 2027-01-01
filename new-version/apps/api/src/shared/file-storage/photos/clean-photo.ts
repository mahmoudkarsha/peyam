import sharp, { type Metadata, type SharpOptions } from "sharp";

/** The longest side of each size, in pixels. */
export const PHOTO_SIZES = { LARGE: 2048, MEDIUM: 1024, SMALL: 320 } as const;

/** One of the sizes in which a photo is kept. */
export type PhotoSize = keyof typeof PHOTO_SIZES;

/** What every photo is after it was saved again. */
export const PHOTO_TYPE = "image/webp";

/** What phones and cameras send. SVG is left out: it is a page with code in it, not a photo. `heif` is AVIF: HEIC can't be read. */
const PHOTO_FORMATS: ReadonlySet<string> = new Set([
  "jpeg",
  "png",
  "webp",
  "heif",
]);

/** A small file can claim to be a huge picture, and fill the memory when it is opened (DEP-FILE-16d). */
const MAX_PIXELS = 50_000_000;
/** A photo takes a second or two. What takes longer was made to take long. */
const MAX_SECONDS = 20;

const SAFELY: SharpOptions = { limitInputPixels: MAX_PIXELS, failOn: "error" };

/** It isn't a photo that can be kept. */
export class PhotoRefusedError extends Error {
  constructor(
    readonly reason: "TOO_LARGE" | "UNREADABLE",
    options?: ErrorOptions,
  ) {
    super(`The photo was refused: ${reason}`, options);
    this.name = PhotoRefusedError.name;
  }
}

/**
 * Saves a photo again in every size (DEP-FILE-16). Only the picture itself is kept: the place where it was taken, the
 * camera and anything hidden in the file are gone. The original is not stored.
 *
 * @throws PhotoRefusedError when it isn't a photo, is damaged, or has more than 50 million pixels.
 */
export async function cleanPhoto(
  original: Buffer,
): Promise<Record<PhotoSize, Buffer>> {
  const { format, width, height } = await headOf(original);
  if (!PHOTO_FORMATS.has(format)) throw new PhotoRefusedError("UNREADABLE");
  if (width * height > MAX_PIXELS) throw new PhotoRefusedError("TOO_LARGE");
  try {
    // It is opened only once, and the largest size is small enough to be in memory as it is.
    const { data, info } = await sharp(original, SAFELY)
      .timeout({ seconds: MAX_SECONDS })
      .rotate() // turns it as the camera was held; that note is removed with the rest
      .resize(fitting(PHOTO_SIZES.LARGE))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width: w, height: h, channels } = info;
    const saved = async (longestSide: number) =>
      sharp(data, { raw: { width: w, height: h, channels } })
        .resize(fitting(longestSide))
        .webp({ quality: 80 })
        .toBuffer();
    return {
      LARGE: await saved(PHOTO_SIZES.LARGE),
      MEDIUM: await saved(PHOTO_SIZES.MEDIUM),
      SMALL: await saved(PHOTO_SIZES.SMALL),
    };
  } catch (error) {
    throw new PhotoRefusedError("UNREADABLE", { cause: error });
  }
}

/** What the first bytes say about it. Nothing is opened yet, so its size doesn't matter. */
async function headOf(original: Buffer): Promise<Metadata> {
  try {
    return await sharp(original, { limitInputPixels: false }).metadata();
  } catch (error) {
    throw new PhotoRefusedError("UNREADABLE", { cause: error });
  }
}

const fitting = (longestSide: number) => ({
  width: longestSide,
  height: longestSide,
  fit: "inside" as const,
  withoutEnlargement: true,
});
