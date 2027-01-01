import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getGetCustomerOrganizationQueryKey,
  getListCustomerOrganizationsQueryKey,
  getListCustomersQueryKey,
  useGetCustomerOrganization,
  useListCustomerOrganizations,
  useSuspendCustomerOrganization,
  useUnsuspendCustomerOrganization,
  useUpdateCustomerOrganization,
} from "@/shared/http";

export type {
  CustomerOrganization,
  CustomerOrganizationSummary,
  OrganizationMember,
} from "@/shared/http";

/** One page of the organizations of all customers, the newest first. */
export function useOrganizations({
  search,
  cursor,
}: {
  search?: string | undefined;
  cursor?: string | undefined;
}) {
  return useListCustomerOrganizations(
    {
      limit: 20,
      ...(search === undefined ? {} : { search }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** One organization with its members. Reading it is written to the audit log. */
export const useOrganization = (id: string) => useGetCustomerOrganization(id);

function useReload() {
  const queries = useQueryClient();
  return {
    mutation: {
      onSettled: (
        _data: unknown,
        _error: unknown,
        { organizationId }: { organizationId: string },
      ) =>
        Promise.all(
          [
            getGetCustomerOrganizationQueryKey(organizationId),
            getListCustomerOrganizationsQueryKey(),
            getListCustomersQueryKey(),
            // The page of a customer shows the state of its organizations.
            ["/v1/operations/customers"],
          ].map((queryKey) => queries.invalidateQueries({ queryKey })),
        ),
    },
  };
}

/** Gives an organization another name. */
export const useRename = () => useUpdateCustomerOrganization(useReload());
/** Closes an organization until the suspension is lifted. */
export const useSuspend = () => useSuspendCustomerOrganization(useReload());
/** Lifts a suspension. */
export const useUnsuspend = () => useUnsuspendCustomerOrganization(useReload());
