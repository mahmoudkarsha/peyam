/** What a member is in their organization, from the highest to the lowest. */
export const MEMBER_ROLES = ["OWNER", "ADMIN", "MEMBER"] as const;

/** One of {@link MEMBER_ROLES}. */
export type MemberRole = (typeof MEMBER_ROLES)[number];

/** The role of a column with a check, so that it can't be another one. */
export function roleFromDatabase(column: string): MemberRole {
  return column.toUpperCase() as MemberRole;
}

/** As the login library writes it. */
export function roleInDatabase(role: MemberRole): string {
  return role.toLowerCase();
}

/** Whether they manage the members: owners and admins do. */
export function isManager(role: MemberRole): boolean {
  return role !== "MEMBER";
}
