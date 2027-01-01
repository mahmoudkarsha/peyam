import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getListMembersQueryKey,
  getListOrganizationInvitationsQueryKey,
  useCreateMember,
  useCreateOrganizationInvitation,
  useEndAllMemberSessions,
  useEndMemberSessions,
  useListMembers,
  useListOrganizationInvitations,
  useRemoveMember,
  useRenewOrganizationInvitation,
  useRevokeOrganizationInvitation,
  useUpdateMember,
} from "@/shared/http";
import type { MemberRole } from "../domain/member-rules";

export type { Member, OrganizationInvitation } from "@/shared/http";

const PAGE = 20;

/** What the address of the list says. */
export interface MemberFilter {
  query?: string | undefined;
  role?: MemberRole | undefined;
  cursor?: string | undefined;
}

/** One page of the members, by name. */
export function useMembers({ query, role, cursor }: MemberFilter) {
  return useListMembers(
    {
      limit: PAGE,
      ...(query === undefined ? {} : { query }),
      ...(role === undefined ? {} : { role }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** The invitations that nobody used yet. */
export function useOpenInvitations(cursor: string | undefined) {
  return useListOrganizationInvitations(
    { limit: PAGE, ...(cursor === undefined ? {} : { cursor }) },
    { query: { placeholderData: keepPreviousData } },
  );
}

function useReload() {
  const queries = useQueryClient();
  return {
    mutation: {
      onSettled: () =>
        Promise.all([
          queries.invalidateQueries({ queryKey: getListMembersQueryKey() }),
          queries.invalidateQueries({
            queryKey: getListOrganizationInvitationsQueryKey(),
          }),
        ]),
    },
  };
}

/** Emails an invitation. */
export const useInvite = () => useCreateOrganizationInvitation(useReload());
/** Adds somebody with a temporary password. */
export const useAddMember = () => useCreateMember(useReload());
/** Changes the handle, the role or the right to make groups. */
export const useChangeMember = () => useUpdateMember(useReload());
/** Takes somebody out of the organization. */
export const useRemoveFromOrganization = () => useRemoveMember(useReload());
/** Ends every login of one member. */
export const useSignMemberOut = () => useEndMemberSessions(useReload());
/** Ends every login of all other members. */
export const useSignEverybodyOut = () => useEndAllMemberSessions(useReload());
/** Emails a new link. */
export const useSendInvitationAgain = () =>
  useRenewOrganizationInvitation(useReload());
/** Makes the link of an invitation stop working. */
export const useRevokeInvitation = () =>
  useRevokeOrganizationInvitation(useReload());
