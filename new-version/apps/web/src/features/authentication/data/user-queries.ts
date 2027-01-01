import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError, getMe } from "@/shared/http";
import { turnPushOff } from "@/shared/push/subscription";
import type { User } from "../domain/user";
import { authClient } from "./auth-client";
import { toUser } from "./user";

/** The key of the query that knows who is logged in. */
export const USER_KEY = ["user"];

/** Set by a logout the user asked for, until somebody is logged in again. */
const SIGNED_OUT_KEY = ["signed-out"];

/**
 * Who is logged in.
 *
 * @returns The query. Its data is `null` for a visitor.
 */
export function useUser() {
  return useQuery({
    queryKey: USER_KEY,
    queryFn: async ({ signal }): Promise<User | null> => {
      try {
        return toUser(await getMe({ signal }));
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    // Asked again each time the tab is looked at: another tab may have logged out or changed the organization.
    refetchOnWindowFocus: "always",
    staleTime: 60_000,
  });
}

/** Ends the session, and forgets everything that was loaded for the user. */
export function useLogOut() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // While the server still knows who asks: this browser gets no notifications after the logout.
      await turnPushOff();
      return authClient.signOut();
    },
    onSuccess: () => {
      // The user's query is changed, not removed: the pages that show it would not hear of a new one.
      queries.setQueryData(USER_KEY, null);
      queries.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] !== USER_KEY[0],
      });
      // Set before React shows the change above: the guard reads it then.
      queries.setQueryData(SIGNED_OUT_KEY, true);
    },
  });
}

/**
 * Whether the user logged out themselves. A session that ended on its own leads back to the page it was on; a logout
 * doesn't.
 *
 * @param user - Who is logged in: somebody again forgets the logout.
 */
export function useSignedOut(user: User | null | undefined): boolean {
  const queries = useQueryClient();
  useEffect(() => {
    if (user) queries.removeQueries({ queryKey: SIGNED_OUT_KEY });
  }, [queries, user]);
  return queries.getQueryData(SIGNED_OUT_KEY) === true;
}
