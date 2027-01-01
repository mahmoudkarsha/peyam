import { can, useUser } from "@/features/authentication";
import {
  useGetOrganizationSettings,
  useGetSubscription,
  useListOfferedPlans,
} from "@/shared/http";

export type { OfferedPlan, Subscription } from "@/shared/http";

/** Whether the plan of the organization has ended, as every member is told. The API refuses the changes itself. */
export function useIsReadOnly(): boolean {
  const { data: user } = useUser();
  const { data } = useGetOrganizationSettings({
    query: { enabled: can(user, "organizationSettings:read") },
  });
  return data?.isReadOnly === true;
}

/** The plan of the organization, only for who the API shows it to. */
export function useSubscription() {
  const { data: user } = useUser();
  return useGetSubscription({
    query: { enabled: can(user, "subscription:read") },
  });
}

/** The plans that one can ask for. */
export const useOfferedPlans = () => useListOfferedPlans();
