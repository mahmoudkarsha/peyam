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

/** The list that the server says has changed, with the numbers that are counted from it. */
function loadChanged(
  queries: QueryClient,
  list: "MEMBERS" | "INVITATIONS",
): void {
  const queryKeys =
    list === "MEMBERS"
      ? [getListMembersQueryKey(), getGetOrganizationOverviewQueryKey()]
      : [getListOrganizationInvitationsQueryKey()];
  for (const queryKey of queryKeys)
    void queries.invalidateQueries({ queryKey });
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
  else if (event.type === "MANAGED_LIST_CHANGED")
    loadChanged(queries, event.body.list);
  else if (event.type === "READY") loadAgain(queries);
}

/**
 * Keeps the pages of the administration as the server has them, as far as the live connection says. It tells nothing of
 * a changed name or handle of a member.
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
