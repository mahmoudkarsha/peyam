import type { MemberRole } from "../../../../../shared/member-role.js";
import type { MemberProfile } from "../../../application/ports/profile.repository.js";

/** A member as every other one sees them, as the contract describes it. */
export interface MemberProfileResponse {
  userId: string;
  name: string;
  handle?: string;
  pictureFileId?: string;
  role: MemberRole;
  bio?: string;
  /** Always `false` until the feature `presence` exists: README.md, "Not here yet". */
  online: boolean;
}

/** Without the email address, which only owners and admins see. */
export function toProfileResponse({
  userId,
  name,
  handle,
  pictureFileId,
  role,
  bio,
}: MemberProfile): MemberProfileResponse {
  return {
    userId,
    name,
    ...(handle === undefined ? {} : { handle }),
    ...(pictureFileId === undefined ? {} : { pictureFileId }),
    role,
    ...(bio === undefined ? {} : { bio }),
    online: false,
  };
}
