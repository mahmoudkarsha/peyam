import { CustomerLimitBelowOrganizationsError } from "./customer.errors.js";

/** What is switched off for one customer (OPS-SWITCH). */
export interface Switches {
  readonly loginEnabled: boolean;
  readonly registrationEnabled: boolean;
}

/** What a super admin changes about a customer. Only what is there changes. */
export interface CustomerChanges extends Partial<Switches> {
  readonly maxOrganizations?: number;
}

/** What can be changed, and what the number of organizations is measured against. */
export interface CustomerTerms extends Switches {
  readonly maxOrganizations: number;
  readonly organizationCount: number;
}

/** What differs, before and after. */
export interface Difference {
  readonly before: CustomerChanges;
  readonly after: CustomerChanges;
}

/**
 * What a change really changes.
 *
 * @throws CustomerLimitBelowOrganizationsError when the number would be lower than what they have.
 */
export function differenceOf(
  terms: CustomerTerms,
  changes: CustomerChanges,
): Difference {
  const { maxOrganizations } = changes;
  if (
    maxOrganizations !== undefined &&
    maxOrganizations < terms.organizationCount
  )
    throw new CustomerLimitBelowOrganizationsError(terms.organizationCount);
  const fields = (Object.keys(changes) as (keyof CustomerChanges)[]).filter(
    (field) => changes[field] !== undefined && changes[field] !== terms[field],
  );
  const pick = (from: CustomerChanges): CustomerChanges =>
    Object.fromEntries(fields.map((field) => [field, from[field]]));
  return { before: pick(terms), after: pick(changes) };
}

/** `INVITED` until the first login. */
export type OwnerStatus = "INVITED" | "PASSWORD_CHANGE_REQUIRED" | "ACTIVE";

/** Where the owner is on the way in. */
export function ownerStatus({
  hasLoggedIn,
  mustChangePassword,
}: {
  hasLoggedIn: boolean;
  mustChangePassword: boolean;
}): OwnerStatus {
  if (!hasLoggedIn) return "INVITED";
  return mustChangePassword ? "PASSWORD_CHANGE_REQUIRED" : "ACTIVE";
}
