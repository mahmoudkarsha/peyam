import { useQueryClient } from "@tanstack/react-query";
import {
  getListSessionsQueryKey,
  useListSessions,
  useRevokeOtherSessions,
  useRevokeSession,
} from "@/shared/http";

export type { Session } from "@/shared/http";

/** Where the user is logged in. This browser comes first. */
export const useSessions = () => useListSessions();

/** Logs out one other device. */
export function useEndSession() {
  return useRevokeSession(useReload());
}

/** Logs out every other device. */
export function useEndOtherSessions() {
  return useRevokeOtherSessions(useReload());
}

function useReload() {
  const queries = useQueryClient();
  return {
    mutation: {
      onSettled: () =>
        queries.invalidateQueries({ queryKey: getListSessionsQueryKey() }),
    },
  };
}
