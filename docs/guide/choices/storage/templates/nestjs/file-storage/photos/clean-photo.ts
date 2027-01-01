import sharp from "sharp";

/** The longest side of each size, in pixels. */
export const PHOTO_SIZES = { large: 2048, medium: 1024, small: 320 } as const;

export type PhotoSize = keyof typeof PHOTO_SIZES;

export const PHOTO_TYPE = "image/webp";

/** What phones and cameras send. SVG is left out: it is a page with code in it, not a photo. */
const PHOTO_FORMATS: ReadonlySet<string> = new Set(["jpeg", "png", "webp", "heif"]);

/** A small file can claim to be a huge picture, and fill the memory when it is opened. */
const MAX_PIXELS = 50_000_000;

/**
 * Saves a photo again in every size (DEP-FILE-16). Only the picture itself is kept: the place where it was taken, the
 * camera and anything hidden in the file are gone. The original is not stored.
 *
 * @throws Error when it isn't a photo, or has more than 50 million pixels.
 */
export async function cleanPhoto(original: Buffer): Promise<Record<PhotoSize, Buffer>> {
  const { format } = await sharp(original).metadata();
  if (!PHOTO_FORMATS.has(format)) throw new Error(`${format} is not a photo`);
  const [large, medium, small] = await Promise.all([
    resized(original, PHOTO_SIZES.large),
    resized(original, PHOTO_SIZES.medium),
    resized(original, PHOTO_SIZES.small),
  ]);
  return { large, medium, small };
}

function resized(original: Buffer, longestSide: number): Promise<Buffer> {
  return sharp(original, { limitInputPixels: MAX_PIXELS })
    .rotate() // turns it as the camera was held; that note is removed with the rest
    .resize(longestSide, longestSide, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
}
