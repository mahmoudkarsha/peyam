import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  getGetOrganizationOverviewQueryKey,
  getGetOrganizationSettingsQueryKey,
  getListMembersQueryKey,
  getListOrganizationInvitationsQueryKey,
  type MemberList,
  type Presence,
} from "@/shared/http";
import { onLiveEvent } from "@/shared/live/live";
import type { ServerEvent } from "@/shared/live/messages";

/** Who came or left, in the lists of members that are loaded. */
function showPresence(queries: QueryClient, presence: Presence): void {
  queries.setQueriesData<MemberList>(
    { queryKey: getListMembersQueryKey() },
    (list) =>
      list && {
        ...list,
        items: list.items.map((member) =>
          member.userId === presence.userId
            ? { ...member, ...presence }
            : member,
        ),
      },
  );
}

/** What was missed while there was no connection. */
function loadAgain(queries: QueryClient): void {
  for (const queryKey of [
    getGetOrganizationOverviewQueryKey(),
    getListMembersQueryKey(),
    getListOrganizationInvitationsQueryKey(),
    getGetOrganizationSettingsQueryKey(),
  ])
    void queries.invalidateQueries({ queryKey });
}

function take(queries: QueryClient, event: ServerEvent): void {
  if (event.type === "ORGANIZATION_SETTINGS_CHANGED")
    queries.setQueryData(
      getGetOrganizationSettingsQueryKey(),
      event.body.settings,
    );
  else if (event.type === "PRESENCE_CHANGED")
    showPresence(queries, event.body.presence);
  else if (event.type === "READY") loadAgain(queries);
}

/**
 * Keeps the pages of the administration as the server has them, as far as the live connection says. It tells nothing of
 * members who are added, changed or removed, nor of invitations.
 */
export function useLiveRefresh(): void {
  const queries = useQueryClient();
  useEffect(
    () =>
      onLiveEvent((event) => {
        take(queries, event);
      }),
    [queries],
  );
}
