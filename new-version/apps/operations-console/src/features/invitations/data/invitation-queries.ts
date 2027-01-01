import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import * as z from "zod";
import {
  getListAccountInvitationsQueryKey,
  useCreateAccountInvitation,
  useListAccountInvitations,
  useRevokeAccountInvitation,
} from "@/shared/http";

export type { AccountInvitation } from "@/shared/http";

/** An invitation to make an account. */
export const invitationSchema = z.object({
  email: z.email().max(320),
  locale: z.enum(["ku", "ar", "tr", "en"]),
  expiresInDays: z.number().int().min(1).max(90),
});

/** A checked invitation. */
export type InvitationValues = z.output<typeof invitationSchema>;

/** One page of the invitations, the newest first. */
export function useInvitations(cursor: string | undefined) {
  return useListAccountInvitations(
    { limit: 20, ...(cursor === undefined ? {} : { cursor }) },
    { query: { placeholderData: keepPreviousData } },
  );
}

function useReload() {
  const queries = useQueryClient();
  return {
    mutation: {
      onSettled: () =>
        queries.invalidateQueries({
          queryKey: getListAccountInvitationsQueryKey(),
        }),
    },
  };
}

/** Emails an invitation. The link in the answer is not shown: it belongs to the invited address. */
export const useInvite = () => useCreateAccountInvitation(useReload());
/** Makes the link stop working. */
export const useRevoke = () => useRevokeAccountInvitation(useReload());
