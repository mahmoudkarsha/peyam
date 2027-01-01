import type { FilePurpose } from "./file.js";

const MIB = 1024 * 1024;

/** Through the app comes at most this much. A larger file goes to the storage directly (DEP-FILE-11a). */
export const MAX_REQUEST_BYTES = 20 * MIB;
/** Pictures of people and groups, whatever the organization allows. */
const MAX_PICTURE_BYTES = 5 * MIB;
/** How many files of one person can wait for their check (DEP-FILE-13b). */
export const MAX_PENDING = 20;

/** How large a file that comes through the app may be. Exactly this much is allowed. */
export function largestInRequest(
  purpose: FilePurpose,
  ofOrganization: number,
): number {
  const ofPurpose =
    purpose === "MESSAGE" ? MAX_REQUEST_BYTES : MAX_PICTURE_BYTES;
  return Math.min(ofPurpose, ofOrganization);
}
