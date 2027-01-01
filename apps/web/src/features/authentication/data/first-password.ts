import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";

/** In memory only, and gone with a logout. */
const KEY = ["first-password"];

/** Whether the user has just replaced the password that somebody else made for them, and how to remember and forget it. */
export function useFirstPassword() {
  const queries = useQueryClient();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: skipToken,
    initialData: false,
    gcTime: Infinity,
  });
  return {
    wasChosen: data,
    remember: () => {
      queries.setQueryData(KEY, true);
    },
    forget: () => {
      queries.setQueryData(KEY, false);
    },
  };
}
