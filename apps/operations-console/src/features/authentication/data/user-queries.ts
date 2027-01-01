import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { User } from "../domain/user";
import { authClient } from "./auth-client";
import { loadUser } from "./user";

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
    queryFn: ({ signal }): Promise<User | null> => loadUser(signal),
    // Asked again each time the tab is looked at: the session may be over, or the role gone.
    refetchOnWindowFocus: "always",
    staleTime: 60_000,
  });
}

/** Ends the session, and forgets everything that was loaded. */
export function useLogOut() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: () => authClient.signOut(),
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

/** Ends a session that may not be here, without changing what the page shows: it says why first. */
export function useEndSession() {
  return useMutation({ mutationFn: () => authClient.signOut() });
}

/** Forgets the user after their session was ended, so that the login form is shown. */
export function useForgetUser() {
  const queries = useQueryClient();
  return () => {
    queries.setQueryData(USER_KEY, null);
  };
}
