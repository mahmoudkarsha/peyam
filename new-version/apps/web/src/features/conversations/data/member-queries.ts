import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  listConversationMembers,
  listMemberProfiles,
  listPresences,
  type Presence,
} from "@/shared/http";
import { membersKey, PRESENCE_KEY } from "./keys";

/** The members of a group or channel, admins first, page after page. */
export function useMembers(conversationId: string) {
  return useInfiniteQuery({
    queryKey: membersKey(conversationId),
    queryFn: ({ pageParam, signal }) =>
      listConversationMembers(
        conversationId,
        pageParam === undefined ? {} : { cursor: pageParam },
        { signal },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor,
  });
}

/** What every member may see of another one, such as the bio. */
export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["chat", "profile", userId],
    queryFn: async ({ signal }) => {
      const found = await listMemberProfiles(
        { userId: [userId ?? ""] },
        { signal },
      );
      return found.items[0] ?? null;
    },
    enabled: userId !== undefined,
  });
}

/** Who of these is online. `PRESENCE_CHANGED` changes it later. */
export function usePresences(userIds: readonly string[]) {
  const wanted = userIds.toSorted().slice(0, 100);
  return useQuery({
    queryKey: [...PRESENCE_KEY, wanted],
    queryFn: async ({ signal }) =>
      (await listPresences({ userId: wanted }, { signal })).items,
    enabled: wanted.length > 0,
    select: (items): ReadonlyMap<string, Presence> =>
      new Map(items.map((presence) => [presence.userId, presence])),
  });
}
