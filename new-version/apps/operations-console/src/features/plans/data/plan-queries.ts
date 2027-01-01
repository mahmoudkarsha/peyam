import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import {
  useCreatePlan,
  useDeletePlan,
  useListPlans,
  useRetirePlan,
  useUnretirePlan,
  useUpdatePlan,
} from "@/shared/http";

export type {
  NewPlan,
  Plan,
  PlanChanges,
  PlanLimits,
  Price,
} from "@/shared/http";

/** All plans, retired ones last. */
export const usePlans = () => useListPlans();

/** A plan counts at once for its customers, so everything of the platform is asked again. */
const askAgain = (queries: QueryClient) =>
  queries.invalidateQueries({
    predicate: ({ queryKey }) =>
      String(queryKey[0]).startsWith("/v1/operations/"),
  });

const useAfter = () => {
  const queries = useQueryClient();
  return { mutation: { onSuccess: () => askAgain(queries) } };
};

/** Makes a plan. */
export const useNewPlan = () => useCreatePlan(useAfter());

/** Changes a plan, also which one is the default. After a refusal the plans are asked again: somebody else may have changed them. */
export function useChangePlan() {
  const queries = useQueryClient();
  return useUpdatePlan({
    mutation: { onSettled: () => askAgain(queries) },
  });
}

/** Nobody new gets a retired plan. */
export const useRetire = () => useRetirePlan(useAfter());

/** Offers a retired plan again. */
export const useBringBack = () => useUnretirePlan(useAfter());

/** Deletes a plan that nobody ever had. */
export const useRemovePlan = () => useDeletePlan(useAfter());
