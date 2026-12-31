import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/http";
import type { Role } from "../domain/user";

/*
 * Written by hand and a guess: the contract has no invitation to an organization yet. When it has one, the two calls below become
 * those of the generated client, and nothing else in the app changes.
 */
const invitationUrl = (path: string, token: string) =>
  `/v1/invitation${path}?${new URLSearchParams({ inviteToken: token }).toString()}`;

/** An invitation to an organization, as somebody sees it who has its link. */
export interface Invitation {
  organizationName: string;
  /** Who it is for. Only this address can accept it. */
  email: string;
  role: Uppercase<Role>;
  /** Whether the address has an account already: then its owner signs in instead of making one. */
  hasAccount: boolean;
}

/** The invitation behind a link. Needs no login. */
export function useInvitation(token: string) {
  return useQuery({
    queryKey: ["invitation", token],
    queryFn: ({ signal }) =>
      apiFetch<Invitation>(invitationUrl("", token), { signal }),
  });
}

/** Joins the organization, which the user works in from then on. */
export function useAcceptInvitation(token: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<undefined>(invitationUrl("/accept", token), { method: "POST" }),
    onSuccess: () => {
      queries.removeQueries();
    },
  });
}
