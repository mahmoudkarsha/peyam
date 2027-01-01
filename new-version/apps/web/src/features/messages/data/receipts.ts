import type { QueryClient } from "@tanstack/react-query";
import { changeConversations } from "@/features/conversations";
import { updateReceipt, type Conversation, type Receipt } from "@/shared/http";
import { isLive, sendLive } from "@/shared/live/live";

// How far the person got. It only says it: a receipt that gets lost comes again with the next one.

function send(conversationId: string, receipt: Receipt): void {
  const sent = isLive()
    ? sendLive("RECEIPT_SEND", { conversationId, receipt })
    : updateReceipt(conversationId, receipt);
  void sent.catch(() => undefined);
}

function note(
  client: QueryClient,
  id: string,
  changes: Partial<Conversation>,
): void {
  changeConversations(client, (list) =>
    list.map((each) => (each.id === id ? { ...each, ...changes } : each)),
  );
}

/** The messages are here. */
export function acknowledge(
  client: QueryClient,
  { id, lastNumber, myDeliveredNumber }: Conversation,
): void {
  if (lastNumber <= myDeliveredNumber) return;
  note(client, id, { myDeliveredNumber: lastNumber });
  send(id, { deliveredNumber: lastNumber });
}

/** The person sees the newest message. */
export function markRead(
  client: QueryClient,
  { id, lastNumber, myReadNumber, unreadCount }: Conversation,
): void {
  if (unreadCount === 0 && myReadNumber >= lastNumber) return;
  note(client, id, {
    unreadCount: 0,
    myReadNumber: lastNumber,
    myDeliveredNumber: lastNumber,
  });
  if (lastNumber > myReadNumber) send(id, { readNumber: lastNumber });
}

let reading: string | undefined;

/** The conversation whose newest message is on the screen, if any. */
export function setReading(conversationId: string | undefined): void {
  reading = conversationId;
}

/** Whether the person looks at the end of this conversation now. */
export function isReading(conversationId: string): boolean {
  return reading === conversationId && document.visibilityState === "visible";
}
