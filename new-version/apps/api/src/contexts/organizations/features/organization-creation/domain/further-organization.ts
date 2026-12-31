import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { OwnsSuspendedOrganizationError } from "./organization-creation.errors.js";

/** What matters when somebody wants a further organization. */
export interface Applicant {
  readonly isSuperAdmin: boolean;
  /** They work in an organization, and aren't its owner. */
  readonly isNotOwnerOfActive: boolean;
  /** They are in the organization of somebody else, and own none. One of their own would make them a second customer. */
  readonly isOnlyMember: boolean;
  readonly ownsSuspended: boolean;
}

/**
 * Refuses who may not make an organization now. A super admin always may. The number of organizations is not checked here: only the
 * database can keep it.
 */
export function assertMayCreateOrganization(applicant: Applicant): void {
  if (applicant.isSuperAdmin) return;
  if (applicant.isNotOwnerOfActive || applicant.isOnlyMember)
    throw new ForbiddenError();
  if (applicant.ownsSuspended) throw new OwnsSuspendedOrganizationError();
}
