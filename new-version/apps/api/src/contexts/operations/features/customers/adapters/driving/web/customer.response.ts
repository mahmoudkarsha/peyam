import type { CustomerView } from "../../../application/customer-directory.js";
import type { StoredSwitches } from "@/shared/operator-settings/stores/platform-switch-store.js";
import { ownerStatus } from "../../../domain/customer.js";

/** A customer, as the contract describes it. */
export function toCustomerResponse(customer: CustomerView) {
  const { id, name, maxOrganizations, organizationCount, owner } = customer;
  return {
    id,
    name,
    maxOrganizations,
    organizationCount,
    switches: {
      loginEnabled: customer.loginEnabled,
      registrationEnabled: customer.registrationEnabled,
    },
    ...(owner === undefined
      ? {}
      : {
          owner: {
            userId: owner.userId,
            name: owner.name,
            email: owner.email,
            status: ownerStatus(owner),
          },
        }),
    organizations: customer.organizations.map(({ suspendedAt, ...o }) => ({
      ...o,
      ...(suspendedAt === undefined
        ? {}
        : { suspendedAt: suspendedAt.toISOString() }),
    })),
    createdAt: customer.createdAt.toISOString(),
    ...(customer.deletedAt === undefined
      ? {}
      : {
          deletedAt: customer.deletedAt.toISOString(),
          erasedFrom: customer.erasedFrom?.toISOString(),
        }),
  };
}

/** A customer, as the contract describes it. */
export type CustomerResponse = ReturnType<typeof toCustomerResponse>;

/** The switches for everybody, as the contract describes them. */
export function toSettingsResponse({ updatedAt, ...switches }: StoredSwitches) {
  return {
    ...switches,
    ...(updatedAt === undefined ? {} : { updatedAt: updatedAt.toISOString() }),
  };
}
