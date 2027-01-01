import type { MemberCaller } from "@/shared/authentication/caller.js";

/** What the area `organizations` knows about the people of an organization. */
export abstract class ManagedMembers {
  /** @throws DomainError with `MEMBER_NOT_FOUND`, or `FORBIDDEN` for an owner when the caller isn't one. */
  abstract refuseWhoIsNotManaged(
    caller: MemberCaller,
    userId: string,
  ): Promise<void>;
  /** @throws ForbiddenError when the caller is no owner or admin any more. */
  abstract refuseWhoDoesNotManage(caller: MemberCaller): Promise<void>;
  /** Whether everybody in this organization has one login at a time. */
  abstract hasSingleDevice(organizationId: string): Promise<boolean>;
}
