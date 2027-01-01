import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type MeChanges, updateMe } from "@/shared/http";
import { toUser } from "./user";
import { USER_KEY } from "./user-queries";

/** Changes the own name, or the language of the own emails. */
export function useChangeMe() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (changes: MeChanges) => updateMe(changes),
    onSuccess: (me) => {
      queries.setQueryData(USER_KEY, toUser(me));
    },
  });
}
