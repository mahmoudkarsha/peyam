/** What somebody is in the organization. */
type Role = "owner" | "admin" | "member";

/** A role as the API writes it. */
export type MemberRole = Uppercase<Role>;

/** What somebody who manages members may do with one of them. The API decides; this decides what the page offers. */
export interface MemberActions {
  /** Whether there is anything to change at all. */
  edit: boolean;
  /** The role and the right to make groups. Nobody changes their own. */
  changeRole: boolean;
  signOut: boolean;
  remove: boolean;
}

/**
 * Only owners touch owners. Yourself you neither sign out everywhere nor remove: that is what the account page and leaving
 * the organization are for.
 */
export function actionsFor(
  caller: Role,
  target: { role: MemberRole; isSelf: boolean },
): MemberActions {
  if (target.role === "OWNER" && caller !== "owner") {
    return { edit: false, changeRole: false, signOut: false, remove: false };
  }
  const isOther = !target.isSelf;
  return {
    edit: true,
    changeRole: isOther,
    signOut: isOther,
    remove: isOther,
  };
}

/** The roles that somebody may give. Only owners make owners. */
export function rolesFor(caller: Role): MemberRole[] {
  return caller === "owner"
    ? ["MEMBER", "ADMIN", "OWNER"]
    : ["MEMBER", "ADMIN"];
}
