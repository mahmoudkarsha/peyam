/**
 * Copies of files that everybody may see, such as logos and product photos (DEP-FILE-15). Their links never expire,
 * so browsers and CDNs can keep them.
 *
 * Only a file that is `READY` is published. The private file stays, and is the one in the backup.
 */
export abstract class PublicFiles {
  /** @throws Error when browsers may not open this type (`SHOWN_TYPES`). */
  abstract publish(key: string, contentType: string): Promise<void>;
  /** Removes the public copy. Browsers that already have it may show it for longer. */
  abstract unpublish(key: string): Promise<void>;
  /** The permanent link. It is built, not looked up, so lists of a hundred photos stay fast. */
  abstract url(key: string): string;
}

/** A key is never reused, so what is behind a link never changes. */
export const PUBLIC_CACHE = "public, max-age=31536000, immutable";
