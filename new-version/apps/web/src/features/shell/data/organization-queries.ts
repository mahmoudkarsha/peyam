import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { authClient } from "@/features/authentication";

/** Works in another organization from now on, in all tabs. */
export function useSwitchOrganization() {
  const queries = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async ({
      organizationId,
      to = "/",
    }: {
      organizationId: string;
      to?: string;
    }) => {
      await authClient.organization.setActive({ organizationId });
      // The page changes first, so that nothing of the old organization is asked for again.
      await navigate(to);
      await queries.resetQueries();
    },
  });
}
