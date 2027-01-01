import {
  type Permission,
  permissionsOfMember,
} from "@newstarters/talk-authorization";

/** An owner has every permission that exists in an organization. */
const OF_MEMBERS: ReadonlySet<Permission> = new Set(
  permissionsOfMember("owner"),
);

/** Whether a permission comes from an organization. The others are those of a super admin. */
export function isForMembers(permission: Permission): boolean {
  return OF_MEMBERS.has(permission);
}
