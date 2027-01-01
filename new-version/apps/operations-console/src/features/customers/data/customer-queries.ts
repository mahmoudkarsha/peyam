import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getGetCustomerQueryKey,
  getListCustomersQueryKey,
  useCreateCustomer,
  useDeleteCustomer,
  useRestoreCustomer,
  useGetCustomer,
  useListCustomers,
  useSendCustomerInvitation,
  useUpdateCustomer,
} from "@/shared/http";

export type { Customer, CustomerChanges, NewCustomer } from "@/shared/http";

/** One page of the customers, the newest first. */
export function useCustomers({
  search,
  cursor,
}: {
  search?: string | undefined;
  cursor?: string | undefined;
}) {
  return useListCustomers(
    {
      limit: 20,
      ...(search === undefined ? {} : { search }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** One customer with their organizations. */
export const useCustomer = (id: string) => useGetCustomer(id);

/** Makes a customer with their first organization and owner. */
export function useNewCustomer() {
  const queries = useQueryClient();
  return useCreateCustomer({
    mutation: {
      onSuccess: () =>
        queries.invalidateQueries({ queryKey: getListCustomersQueryKey() }),
    },
  });
}

/** Changes how many organizations a customer has, and the switches. */
export function useChangeCustomer() {
  const queries = useQueryClient();
  return useUpdateCustomer({
    mutation: {
      onSuccess: (customer) => {
        queries.setQueryData(getGetCustomerQueryKey(customer.id), customer);
        return queries.invalidateQueries({
          queryKey: getListCustomersQueryKey(),
        });
      },
    },
  });
}

/** Emails the owner a new link. */
export const useSendLink = () => useSendCustomerInvitation();

/** A deletion and a restore touch its organizations, its people and its plan, so everything of the platform is asked again. */
function useAskAgain() {
  const queries = useQueryClient();
  return () =>
    queries.invalidateQueries({
      predicate: ({ queryKey }) =>
        String(queryKey[0]).startsWith("/v1/operations/"),
    });
}

/** Closes a customer at once. It can come back for 30 days. */
export function useRemoveCustomer() {
  const askAgain = useAskAgain();
  return useDeleteCustomer({ mutation: { onSuccess: askAgain } });
}

/** Brings a deleted customer back. */
export function useBringCustomerBack() {
  const askAgain = useAskAgain();
  return useRestoreCustomer({ mutation: { onSuccess: askAgain } });
}
