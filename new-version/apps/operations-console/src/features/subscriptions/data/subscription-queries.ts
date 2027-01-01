import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getGetCustomerSubscriptionQueryKey,
  type SubscriptionFilter,
  useGetCustomerSubscription,
  useListSubscriptions,
  useUpdateCustomerSubscription,
} from "@/shared/http";

export type {
  CustomerSubscription,
  CustomerSubscriptionChanges,
  ExtraLimits,
  SubscriptionFilter,
} from "@/shared/http";

/** One page of what customers have, what ends first coming first. */
export function useSubscriptions({
  filter,
  cursor,
}: {
  filter: SubscriptionFilter | undefined;
  cursor: string | undefined;
}) {
  return useListSubscriptions(
    {
      limit: 20,
      ...(filter === undefined ? {} : { filter }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** The plan of one customer. */
export const useCustomerSubscription = (customerId: string) =>
  useGetCustomerSubscription(customerId);

/** Changes the plan, the day, or the extra limits of one customer. */
export function useChangeSubscription() {
  const queries = useQueryClient();
  return useUpdateCustomerSubscription({
    mutation: {
      onSuccess: (subscription) => {
        queries.setQueryData(
          getGetCustomerSubscriptionQueryKey(subscription.customer.id),
          subscription,
        );
        return queries.invalidateQueries({
          predicate: ({ queryKey }) =>
            String(queryKey[0]) === "/v1/operations/subscriptions" ||
            String(queryKey[0]) === "/v1/operations/plans",
        });
      },
    },
  });
}
