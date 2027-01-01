import { isManager, type MemberRole } from "../../../shared/member-role.js";
import type { Presence } from "../../member-profiles/index.js";
import type { Member } from "./ports/member.repository.js";

/** A member as owners and admins see them, as the contract describes it. */
export interface MemberResponse {
  userId: string;
  name: string;
  handle?: string;
  pictureFileId?: string;
  role: MemberRole;
  bio?: string;
  online: boolean;
  /** Missing while they are online, and when they never were. */
  lastSeenAt?: string;
  email: string;
  createsGroups: boolean;
  joinedAt: string;
}

/** Owners and admins always make groups, whatever was said about them before. */
export function toMemberResponse(
  member: Member,
  { isOnline, lastSeenAt }: Presence = { isOnline: false },
): MemberResponse {
  const { userId, name, handle, role, bio, email, createsGroups } = member;
  const { pictureFileId } = member;
  return {
    userId,
    name,
    ...(handle === undefined ? {} : { handle }),
    ...(pictureFileId === undefined ? {} : { pictureFileId }),
    role,
    ...(bio === undefined ? {} : { bio }),
    online: isOnline,
    ...(lastSeenAt === undefined
      ? {}
      : { lastSeenAt: lastSeenAt.toISOString() }),
    email,
    createsGroups: createsGroups || isManager(role),
    joinedAt: member.joinedAt.toISOString(),
  };
}
