import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { ApiError, listMessages, type Message } from "@/shared/http";
import { localStore } from "@/shared/live/local-store";
import { hasGap, mergeMessages } from "../domain/history";

/** What is loaded of a conversation: a part without holes that ends with the newest message. */
export interface History {
  items: Message[];
  /** There are older ones. */
  hasMore: boolean;
}

const PAGE = 50;
/** As many as the browser keeps of one conversation. */
const KEPT = 200;
/** More missed pages than this, and the old part is dropped instead. */
const GAP_PAGES = 5;

/** Where the history of a conversation is kept. */
export const historyKey = (conversationId: string) =>
  ["chat", "messages", conversationId] as const;

const storedKey = (conversationId: string) => `messages/${conversationId}`;

function keep(conversationId: string, items: readonly Message[]): void {
  void localStore.set(storedKey(conversationId), items.slice(-KEPT));
}

/** Loads forward from the known part until it meets the newest page; `undefined` when that is too far. */
async function closeGap(
  conversationId: string,
  known: Message[],
  page: readonly Message[],
): Promise<Message[] | undefined> {
  let items = known;
  for (let round = 0; round < GAP_PAGES && hasGap(items, page); round += 1) {
    const next = await listMessages(conversationId, {
      afterNumber: items.at(-1)?.number ?? 0,
      limit: 100,
    });
    if (next.items.length === 0) return items;
    items = mergeMessages(items, next.items);
  }
  return hasGap(items, page) ? undefined : items;
}

async function load(
  client: QueryClient,
  conversationId: string,
  signal: AbortSignal,
): Promise<History> {
  const shown = client.getQueryData<History>(historyKey(conversationId))?.items;
  const known =
    shown ?? (await localStore.get<Message[]>(storedKey(conversationId))) ?? [];
  try {
    const page = await listMessages(
      conversationId,
      { limit: PAGE },
      { signal },
    );
    const joined = await closeGap(conversationId, known, page.items);
    const items = mergeMessages(joined ?? [], page.items);
    keep(conversationId, items);
    const first = items[0]?.number ?? 1;
    const reachesBack = first < (page.items[0]?.number ?? 1);
    return { items, hasMore: reachesBack ? first > 1 : page.hasMore };
  } catch (error) {
    const isOffline = error instanceof ApiError && error.status === 0;
    if (isOffline && known.length > 0) return { items: known, hasMore: false };
    throw error;
  }
}

/** The messages of a conversation, and the way to older ones. Without a connection those that were read before. */
export function useHistory(conversationId: string) {
  const client = useQueryClient();
  const [isLoadingOlder, setLoadingOlder] = useState(false);
  const query = useQuery({
    queryKey: historyKey(conversationId),
    queryFn: ({ signal }) => load(client, conversationId, signal),
    networkMode: "always",
    staleTime: 30_000,
  });
  const loadOlder = useCallback(async () => {
    setLoadingOlder(true);
    try {
      return await olderPage(client, conversationId);
    } finally {
      setLoadingOlder(false);
    }
  }, [client, conversationId]);
  return { ...query, loadOlder, isLoadingOlder };
}

/** Puts the page before the first loaded message in front. */
export async function olderPage(
  client: QueryClient,
  conversationId: string,
): Promise<History | undefined> {
  const now = client.getQueryData<History>(historyKey(conversationId));
  const first = now?.items[0];
  if (!now?.hasMore || !first) return now;
  const page = await listMessages(conversationId, {
    beforeNumber: first.number,
    limit: PAGE,
  });
  client.setQueryData<History>(historyKey(conversationId), (history) => ({
    items: mergeMessages(page.items, history?.items ?? []),
    hasMore: page.hasMore,
  }));
  return client.getQueryData<History>(historyKey(conversationId));
}

/** Writes new and changed messages into what is loaded and into what is stored. */
export async function takeMessages(
  client: QueryClient,
  messages: readonly Message[],
): Promise<void> {
  const ids = new Set(messages.map(({ conversationId }) => conversationId));
  for (const id of ids) {
    const own = messages.filter((each) => each.conversationId === id);
    const shown = client.getQueryData<History>(historyKey(id));
    const known =
      shown?.items ?? (await localStore.get<Message[]>(storedKey(id)));
    // A history that nobody has opened is loaded whole when somebody does.
    if (!known) continue;
    const first = known[0]?.number ?? 0;
    // An older one than what is loaded would leave a hole.
    const fitting = own.filter(({ number }) => number >= first);
    const items = mergeMessages(known, fitting);
    if (shown)
      client.setQueryData<History>(historyKey(id), { ...shown, items });
    keep(id, items);
  }
}
