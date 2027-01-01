import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ApiError, listConversations, type Conversation } from "@/shared/http";
import { localStore } from "@/shared/live/local-store";
import { byActivity, withConversation } from "../domain/conversation";
import { CONVERSATIONS_KEY } from "./keys";

const STORED = "conversations";
/** The mark after which `listChanges` tells what was missed. */
export const CURSOR = "cursor";
const PAGE = 100;

async function loadAll(signal: AbortSignal): Promise<Conversation[]> {
  const items: Conversation[] = [];
  let cursor: string | undefined;
  let changes: string | undefined;
  do {
    const page = await listConversations(
      { limit: PAGE, ...(cursor === undefined ? {} : { cursor }) },
      { signal },
    );
    items.push(...page.items);
    changes ??= page.changesCursor;
    cursor = page.nextCursor;
  } while (cursor !== undefined);
  // An older mark stays: it only tells more than is needed.
  if ((await localStore.get(CURSOR)) === undefined)
    await localStore.set(CURSOR, changes);
  await localStore.set(STORED, items);
  return items;
}

/** The copy of the browser when no answer comes. */
async function loadOrRemember(signal: AbortSignal): Promise<Conversation[]> {
  try {
    return await loadAll(signal);
  } catch (error) {
    const kept = await localStore.get<Conversation[]>(STORED);
    if (error instanceof ApiError && error.status === 0 && kept) return kept;
    throw error;
  }
}

/** All conversations, the last active first. Without a connection those that were read before. */
export function useConversations() {
  return useQuery({
    queryKey: CONVERSATIONS_KEY,
    queryFn: ({ signal }) => loadOrRemember(signal),
    networkMode: "always",
    select: byActivity,
  });
}

/** One of them, from the same list. */
export function useConversation(id: string) {
  const list = useConversations();
  return { ...list, conversation: list.data?.find((each) => each.id === id) };
}

/** The list as it is now, without loading. */
export function cachedConversations(client: QueryClient): Conversation[] {
  return client.getQueryData<Conversation[]>(CONVERSATIONS_KEY) ?? [];
}

/** Writes a change into the loaded list and into the copy of the browser. */
export function changeConversations(
  client: QueryClient,
  change: (list: Conversation[]) => Conversation[],
): void {
  const before = client.getQueryData<Conversation[]>(CONVERSATIONS_KEY);
  if (!before) return;
  const after = change(before);
  client.setQueryData(CONVERSATIONS_KEY, after);
  void localStore.set(STORED, after);
}

/** A new or changed conversation, as the server sent it. */
export function putConversation(
  client: QueryClient,
  conversation: Conversation,
): void {
  changeConversations(client, (list) => withConversation(list, conversation));
}

/** Deleted, or the person is no longer in it. Its stored history goes too. */
export function forgetConversation(client: QueryClient, id: string): void {
  changeConversations(client, (list) => list.filter((each) => each.id !== id));
  client.removeQueries({ queryKey: ["chat", "messages", id] });
  void localStore.delete(`messages/${id}`);
}

/** In how many conversations something is unread. */
export function useUnreadCount(): number {
  const { data } = useConversations();
  return data?.filter(({ unreadCount }) => unreadCount > 0).length ?? 0;
}
