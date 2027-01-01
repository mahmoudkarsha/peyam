import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { USER_KEY } from "@/features/authentication";

/**
 * Forgets what was loaded when the active organization changes, also by another tab, so that nothing of the one before
 * is shown under the name of the new one.
 */
export function useFollowOrganization(activeId: string | undefined): void {
  const queries = useQueryClient();
  const before = useRef(activeId);
  useEffect(() => {
    if (activeId === undefined) return;
    if (before.current !== undefined && before.current !== activeId)
      void queries.resetQueries({
        predicate: ({ queryKey }) => queryKey[0] !== USER_KEY[0],
      });
    before.current = activeId;
  }, [activeId, queries]);
}
