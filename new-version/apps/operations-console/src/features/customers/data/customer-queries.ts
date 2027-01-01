import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getGetCustomerQueryKey,
  getListCustomersQueryKey,
  useCreateCustomer,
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
