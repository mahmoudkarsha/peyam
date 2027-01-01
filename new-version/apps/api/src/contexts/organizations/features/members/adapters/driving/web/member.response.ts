import {
  isManager,
  type MemberRole,
} from "../../../../../shared/member-role.js";
import type { Member } from "../../../application/ports/member.repository.js";

/** A member as owners and admins see them, as the contract describes it. */
export interface MemberResponse {
  userId: string;
  name: string;
  handle?: string;
  pictureFileId?: string;
  role: MemberRole;
  bio?: string;
  /** Always `false` until the feature `presence` exists. */
  online: boolean;
  email: string;
  createsGroups: boolean;
  joinedAt: string;
}

/** Owners and admins always make groups, whatever was said about them before. */
export function toMemberResponse(member: Member): MemberResponse {
  const { userId, name, handle, role, bio, email, createsGroups } = member;
  const { pictureFileId } = member;
  return {
    userId,
    name,
    ...(handle === undefined ? {} : { handle }),
    ...(pictureFileId === undefined ? {} : { pictureFileId }),
    role,
    ...(bio === undefined ? {} : { bio }),
    online: false,
    email,
    createsGroups: createsGroups || isManager(role),
    joinedAt: member.joinedAt.toISOString(),
  };
}
