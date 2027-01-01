import type { QueryClient } from "@tanstack/react-query";
import {
  cachedConversations,
  changeConversations,
  CONVERSATIONS_KEY,
  CURSOR,
  forgetConversation,
  membersKey,
  PRESENCE_KEY,
  putConversation,
  setTyping,
  withMessage,
  withReceipt,
} from "@/features/conversations";
import {
  ApiError,
  listChanges,
  type Message,
  type Presence,
} from "@/shared/http";
import type { ServerEvent, ServerMessages } from "@/shared/live/messages";
import { localStore } from "@/shared/live/local-store";
import { takeMessages } from "./history";
import {
  confirmSent,
  dropConversation,
  fileChecked,
  pump,
  recheckFiles,
} from "./outbox";
import { acknowledge, isReading, markRead } from "./receipts";

/** What a session needs to take over what arrives. */
export interface SyncContext {
  client: QueryClient;
  /** The signed-in person. */
  me: string;
  /** Somebody else wrote: a sound, and a word for screen readers. */
  onNewMessage: (message: Message) => void;
}

/** A message that is new or that this app has just sent. */
export function arrived(context: SyncContext, message: Message): void {
  const { client, me } = context;
  const { conversationId, sender, number } = message;
  confirmSent(message.clientMessageId);
  void takeMessages(client, [message]);
  const known = cachedConversations(client).find(
    ({ id }) => id === conversationId,
  );
  if (!known) {
    void client.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    return;
  }
  const isNew = number > known.lastNumber;
  const changed = withMessage(known, message, me);
  changeConversations(client, (list) =>
    list.map((each) => (each.id === conversationId ? changed : each)),
  );
  setTyping(conversationId, sender, false);
  if (!isNew || sender.userId === me) return;
  acknowledge(client, changed);
  if (isReading(conversationId)) markRead(client, changed);
  context.onNewMessage(message);
}

function receipt(
  { client, me }: SyncContext,
  { receipt: changed }: ServerMessages["RECEIPT_CHANGED"],
): void {
  changeConversations(client, (list) =>
    list.map((each) =>
      each.id === changed.conversationId
        ? withReceipt(each, changed, me)
        : each,
    ),
  );
}

function presence(client: QueryClient, changed: Presence): void {
  for (const [key, items] of client.getQueriesData<Presence[]>({
    queryKey: PRESENCE_KEY,
  })) {
    const wanted = key[2] as readonly string[];
    if (items && wanted.includes(changed.userId))
      client.setQueryData<Presence[]>(key, [
        ...items.filter(({ userId }) => userId !== changed.userId),
        changed,
      ]);
  }
}

function removed(client: QueryClient, conversationId: string): void {
  dropConversation(conversationId);
  forgetConversation(client, conversationId);
}

/** Takes over one message of the live connection. Those of calls are for the calls. */
export function takeEvent(context: SyncContext, event: ServerEvent): void {
  const { client } = context;
  switch (event.type) {
    case "MESSAGE_CREATED":
      arrived(context, event.body.message);
      break;
    case "MESSAGE_CHANGED":
      arrived(context, event.body.message);
      break;
    case "RECEIPT_CHANGED":
      receipt(context, event.body);
      break;
    case "CONVERSATION_CHANGED":
      putConversation(client, event.body.conversation);
      void client.invalidateQueries({
        queryKey: membersKey(event.body.conversation.id),
      });
      break;
    case "CONVERSATION_REMOVED":
      removed(client, event.body.conversationId);
      break;
    case "TYPING_CHANGED":
      setTyping(
        event.body.conversationId,
        event.body.person,
        event.body.typing,
      );
      break;
    case "PRESENCE_CHANGED":
      presence(client, event.body.presence);
      break;
    case "FILE_CHECKED":
      fileChecked(event.body.file);
      break;
    case "ORGANIZATION_SETTINGS_CHANGED":
      client.setQueryData(["chat", "settings"], event.body.settings);
      break;
    default:
  }
}

/** Takes over one part of what was missed. */
async function takeChanges(context: SyncContext, cursor: string) {
  const { client } = context;
  const changes = await listChanges({ cursor });
  for (const conversation of changes.conversations)
    putConversation(client, conversation);
  await takeMessages(client, changes.messages);
  for (const { clientMessageId } of changes.messages)
    confirmSent(clientMessageId);
  for (const id of changes.removedConversationIds) removed(client, id);
  await localStore.set(CURSOR, changes.nextCursor);
  return changes.hasMore ? changes.nextCursor : undefined;
}

/** After each new connection: what happened in between, then what waits goes out. */
export async function catchUp(context: SyncContext): Promise<void> {
  const { client } = context;
  let cursor = await localStore.get<string>(CURSOR);
  if (cursor === undefined) {
    await client.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
  }
  try {
    while (cursor !== undefined) cursor = await takeChanges(context, cursor);
  } catch (error) {
    if (!(error instanceof ApiError && error.code === "CHANGES_CURSOR_EXPIRED"))
      throw error;
    // Too long away: everything is loaded anew.
    await localStore.delete(CURSOR);
    client.removeQueries({ queryKey: ["chat", "messages"], type: "inactive" });
    await client.invalidateQueries({ queryKey: ["chat"] });
  }
  for (const conversation of cachedConversations(client))
    acknowledge(client, conversation);
  await recheckFiles();
  pump();
}
