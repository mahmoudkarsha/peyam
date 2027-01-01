import type { MemberPermission } from "@newstarters/talk-authorization";
import type { Language } from "@newstarters/talk-ui/i18n/languages";

/** What somebody is in an organization. */
export type Role = "owner" | "admin" | "member";

/** An organization of the user, and what they are in it. */
export interface Membership {
  id: string;
  name: string;
  role: Role;
}

/** Who is logged in. */
export interface User {
  id: string;
  name: string;
  email: string;
  /** The language of their emails, and of the app after the login. */
  language: Language;
  /** Whether logging in asks for a code too. */
  hasSecondFactor: boolean;
  organizations: readonly Membership[];
  /** The organization that the user works in. One for all their tabs. */
  activeOrganization: Membership | undefined;
  /** Whether they may make groups and channels in it. */
  createsGroups: boolean;
  /** What the user may do in the active organization. Decides what the pages show; the API decides what happens. */
  permissions: ReadonlySet<MemberPermission>;
}

/** Whether the user may do this in the active organization. */
export function can(
  user: User | null | undefined,
  permission: MemberPermission,
): boolean {
  return user?.permissions.has(permission) ?? false;
}
