import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import {
  listConversationMembers,
  listMemberProfiles,
  listPresences,
  type Presence,
} from "@/shared/http";
import { membersKey, PRESENCE_KEY, profileKey } from "./keys";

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
    queryKey: profileKey(userId),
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

/** Forgets the shown names and pictures, after somebody changed theirs. */
export async function forgetShownPeople(queries: QueryClient): Promise<void> {
  await Promise.all(
    [["chat", "members"], profileKey(undefined).slice(0, 2)].map((queryKey) =>
      queries.invalidateQueries({ queryKey }),
    ),
  );
}

/** The API answers for this many people at once. */
const PRESENCES_AT_ONCE = 100;

async function loadPresences(
  userIds: readonly string[],
  signal: AbortSignal,
): Promise<Presence[]> {
  const parts = Array.from(
    { length: Math.ceil(userIds.length / PRESENCES_AT_ONCE) },
    (_, part) =>
      userIds.slice(part * PRESENCES_AT_ONCE, (part + 1) * PRESENCES_AT_ONCE),
  );
  const answers = await Promise.all(
    parts.map((userId) => listPresences({ userId }, { signal })),
  );
  return answers.flatMap(({ items }) => items);
}

/** Who of these is online. `PRESENCE_CHANGED` changes it later. */
export function usePresences(userIds: readonly string[]) {
  const wanted = userIds.toSorted();
  return useQuery({
    queryKey: [...PRESENCE_KEY, wanted],
    queryFn: ({ signal }) => loadPresences(wanted, signal),
    // More people are loaded: who was online stays so while it is asked again.
    placeholderData: keepPreviousData,
    enabled: wanted.length > 0,
    select: (items): ReadonlyMap<string, Presence> =>
      new Map(items.map((presence) => [presence.userId, presence])),
  });
}
