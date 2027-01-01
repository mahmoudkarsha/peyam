import type { AddedMember, AddedRole } from "../../../domain/added-member.js";

/** The new member, in the same form as `GET /v1/members/{userId}`. The password is in no answer. */
export interface AddedMemberResponse {
  userId: string;
  name: string;
  handle?: string;
  role: AddedRole;
  online: boolean;
  email: string;
  createsGroups: boolean;
  joinedAt: string;
}

/** Nobody is online before their first login. */
export function toAddedMember(member: AddedMember): AddedMemberResponse {
  const { userId, name, handle, role, email, createsGroups } = member;
  return {
    userId,
    name,
    ...(handle === undefined ? {} : { handle }),
    role,
    online: false,
    email,
    createsGroups: createsGroups || role !== "MEMBER",
    joinedAt: member.joinedAt.toISOString(),
  };
}
