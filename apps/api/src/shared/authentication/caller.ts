import type { Permission } from "@newstarters/talk-authorization";

/** Somebody who is logged in: who sent the request. */
export interface PersonCaller {
  readonly id: string;
  /** Whether the email address is theirs (AUTHN-08c). */
  readonly emailVerified: boolean;
  /** The login that the request came with. Missing when no request brought them, such as in a script. */
  readonly sessionId?: string;
  /** Missing when no organization is chosen, or the person isn't a member of it any more. */
  readonly organizationId?: string;
  readonly permissions: readonly Permission[];
  /** Those of them that the person has without any organization: the ones of a super admin. */
  readonly ownPermissions?: readonly Permission[];
  /** They must log in with a second step, and didn't. Only a few endpoints are open to them. */
  readonly lacksSecondStep?: true;
}

/** A member in their organization. A use case for customers' data takes this one, so nobody can forget the organization. */
export type MemberCaller = PersonCaller & { readonly organizationId: string };
