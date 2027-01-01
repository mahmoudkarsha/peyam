import type { QueryClient } from "@tanstack/react-query";
import { cachedConversations } from "@/features/conversations";
import { showNotice } from "@/features/notifications";
import type { Message } from "./types";

/** Who is signed in, and where they work. */
export interface Reader {
  userId: string;
  organizationId: string;
}

/**
 * Shows a new message as a notification, for a page that is behind other windows. The title is that of a push: who wrote,
 * and in which group. Of calls, only a missed one: the person knows of the others.
 */
export function noticeMessage(
  client: QueryClient,
  { userId, organizationId }: Reader,
  message: Message,
  body: string,
): void {
  const { conversationId, sender, type, call } = message;
  if (type === "CALL" && call?.outcome !== "MISSED") return;
  const place = cachedConversations(client).find(
    ({ id }) => id === conversationId,
  )?.name;
  void showNotice(userId, {
    type: "MESSAGE_CREATED",
    organizationId,
    conversationId,
    title: place === undefined ? sender.name : `${place}: ${sender.name}`,
    body,
  });
}
