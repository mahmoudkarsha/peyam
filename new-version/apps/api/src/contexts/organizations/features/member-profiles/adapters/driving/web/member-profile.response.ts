import type { MemberRole } from "../../../../../shared/member-role.js";
import type { Presence } from "../../../application/ports/presences.js";
import type { MemberProfile } from "../../../application/ports/profile.repository.js";

/** A member as every other one sees them, as the contract describes it. */
export interface MemberProfileResponse {
  userId: string;
  name: string;
  handle?: string;
  pictureFileId?: string;
  role: MemberRole;
  bio?: string;
  online: boolean;
  /** ISO 8601. Missing while they are online, and when they never were. */
  lastSeenAt?: string;
}

/** Without the email address, which only owners and admins see. */
export function toProfileResponse(
  { userId, name, handle, pictureFileId, role, bio }: MemberProfile,
  presence: Presence = { isOnline: false },
): MemberProfileResponse {
  return {
    userId,
    name,
    ...(handle === undefined ? {} : { handle }),
    ...(pictureFileId === undefined ? {} : { pictureFileId }),
    role,
    ...(bio === undefined ? {} : { bio }),
    online: presence.isOnline,
    ...(presence.lastSeenAt === undefined
      ? {}
      : { lastSeenAt: presence.lastSeenAt.toISOString() }),
  };
}
