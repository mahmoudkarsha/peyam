import type {
  OrganizationDetails,
  OrganizationLine,
} from "../../../application/customer-organizations.js";
import type { Suspension } from "../../../application/ports/organization-book.js";
import type { PlatformUser } from "../../../application/ports/platform-users.js";

const time = (at: Date | undefined) => at?.toISOString();

/** A line of the list, as the contract describes it. */
export function toSummaryResponse({
  createdAt,
  suspendedAt,
  ...line
}: OrganizationLine) {
  return {
    ...line,
    createdAt: createdAt.toISOString(),
    ...(suspendedAt === undefined ? {} : { suspendedAt: time(suspendedAt) }),
  };
}

/** Whether and why an organization is suspended. */
export function toSuspensionResponse(
  organizationId: string,
  { suspendedAt, suspendedReason }: Suspension,
) {
  return suspendedAt === undefined
    ? { organizationId }
    : { organizationId, suspendedAt: time(suspendedAt), suspendedReason };
}

/** An organization with all that a super admin may see of it. */
export function toDetailResponse(details: OrganizationDetails) {
  const { organization, members, suspension } = details;
  const { id, customerId, name, slug, createdAt } = organization;
  const { organizationId: _, ...suspended } = toSuspensionResponse(
    id,
    suspension,
  );
  return {
    id,
    customerId,
    name,
    slug,
    createdAt: createdAt.toISOString(),
    ...suspended,
    members: members.map((member) => ({
      ...member,
      createdAt: member.createdAt.toISOString(),
    })),
  };
}

/** A user, as the contract describes them. */
export function toUserResponse(user: PlatformUser) {
  const { isSuperAdmin, banExpiresAt, banReason, createdAt, ...rest } = user;
  return {
    ...rest,
    role: isSuperAdmin ? "SUPER_ADMIN" : "USER",
    ...(banReason === undefined ? {} : { banReason }),
    ...(banExpiresAt === undefined ? {} : { banExpiresAt: time(banExpiresAt) }),
    createdAt: createdAt.toISOString(),
  };
}
