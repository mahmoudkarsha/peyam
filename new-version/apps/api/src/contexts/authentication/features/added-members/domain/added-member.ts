import { AddedKeyReusedError } from "./added-member.errors.js";

/** What somebody can be added as. */
export const ADDED_ROLES = ["OWNER", "ADMIN", "MEMBER"] as const;

/** One of {@link ADDED_ROLES}. */
export type AddedRole = (typeof ADDED_ROLES)[number];

/** Somebody in the organization, as those who add people see them. */
export interface AddedMember {
  /** Of the membership, for the audit log. */
  readonly membershipId: string;
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: AddedRole;
  readonly handle?: string | undefined;
  readonly createsGroups: boolean;
  readonly joinedAt: Date;
}

/** @throws AddedKeyReusedError when a repeated request asks for somebody else than the first one. */
export function refuseOtherPerson(
  made: AddedMember,
  { email, role }: Pick<AddedMember, "email" | "role">,
): void {
  if (made.email !== email || made.role !== role)
    throw new AddedKeyReusedError();
}
