import { StorageFullError } from "./file.errors.js";

/** What an organization has in the storage, in bytes. */
export interface Stored {
  /** All that isn't rejected, also what is still being uploaded. */
  readonly files: number;
  readonly recordings: number;
}

/** Everything together. */
export const totalOf = ({ files, recordings }: Stored): number =>
  files + recordings;

/** Whether this many bytes more fit. Exactly full is allowed, and without a limit everything fits. */
export const fits = (
  stored: Stored,
  more: number,
  limit: number | undefined,
): boolean => limit === undefined || totalOf(stored) + more <= limit;

/** @throws StorageFullError when they don't fit. */
export function assertFits(
  stored: Stored,
  more: number,
  limit: number | undefined,
): void {
  if (limit !== undefined && !fits(stored, more, limit))
    throw new StorageFullError(limit);
}
