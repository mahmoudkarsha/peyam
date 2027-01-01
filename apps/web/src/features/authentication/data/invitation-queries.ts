import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptOrganizationInvitation,
  inspectOrganizationInvitation,
  signUpWithOrganizationInvitation,
} from "@/shared/http";
import { authClient } from "./auth-client";
import type { InvitationSignUpValues } from "./authentication-schemas";
import { USER_KEY } from "./user-queries";

export type { InspectedOrganizationInvitation as Invitation } from "@/shared/http";

const keyOf = (token: string) => ["invitation", token];

/** The invitation behind a link. Needs no login. The token goes in the body, because addresses are written to logs. */
export function useInvitation(token: string) {
  return useQuery({
    queryKey: keyOf(token),
    queryFn: ({ signal }) =>
      inspectOrganizationInvitation({ token }, { signal }),
  });
}

/** Joins the organization with the account that is logged in, and works in it from then on. */
export function useAcceptInvitation(token: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { id } = await acceptOrganizationInvitation({ token });
      await authClient.organization.setActive({ organizationId: id });
    },
    onSuccess: () => forgetEverythingElse(queries),
    // It may have been used or revoked meanwhile: the page then says so.
    onError: () => queries.invalidateQueries({ queryKey: keyOf(token) }),
  });
}

/**
 * Makes the account of the invited address, which joins at once, and logs in with it.
 *
 * @returns Whether the login worked. When it didn't, the account exists all the same, and the login page says why.
 */
export function useSignUpWithInvitation(token: string, email: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async ({
      name,
      password,
      locale,
    }: InvitationSignUpValues & { locale: "ku" | "ar" | "tr" | "en" }) => {
      const { id } = await signUpWithOrganizationInvitation({
        token,
        name,
        password,
        locale,
      });
      try {
        await authClient.signIn.email({ email, password });
        await authClient.organization.setActive({ organizationId: id });
        return true;
      } catch {
        return false;
      }
    },
    onSuccess: () => forgetEverythingElse(queries),
    onError: () => queries.invalidateQueries({ queryKey: keyOf(token) }),
  });
}

/** What was loaded belongs to another organization or nobody. The invitation stays, so the page doesn't flicker. */
async function forgetEverythingElse(
  queries: ReturnType<typeof useQueryClient>,
): Promise<void> {
  queries.removeQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] !== "invitation" && queryKey[0] !== USER_KEY[0],
  });
  await queries.resetQueries({ queryKey: USER_KEY });
}
