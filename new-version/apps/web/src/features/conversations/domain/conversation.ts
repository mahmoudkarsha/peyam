import type { Conversation, ConversationReceipt, Message } from "./types";

// Rules of the list of conversations, without React.

/** The name of a conversation: a direct one is named after the other person. Empty when nobody has one. */
export function titleOf(conversation: Conversation): string {
  return conversation.type === "DIRECT"
    ? (conversation.otherMember?.name ?? "")
    : (conversation.name ?? "");
}

/** The last active first. */
export function byActivity(
  conversations: readonly Conversation[],
): Conversation[] {
  return conversations.toSorted((a, b) =>
    b.lastActivityAt.localeCompare(a.lastActivityAt),
  );
}

/** Those whose name has the words of the search. */
export function matching(
  conversations: readonly Conversation[],
  query: string,
): Conversation[] {
  const wanted = query.trim().toLocaleLowerCase();
  if (wanted === "") return [...conversations];
  return conversations.filter((conversation) =>
    titleOf(conversation).toLocaleLowerCase().includes(wanted),
  );
}

/** Those whose name or handle has the words of the search, also with the `@` before it. */
export function matchingPeople<
  Somebody extends { name: string; handle?: string },
>(people: readonly Somebody[], query: string): Somebody[] {
  const wanted = query.trim().toLocaleLowerCase();
  const handle = wanted.replace(/^@/, "");
  if (wanted === "") return [...people];
  return people.filter(
    (person) =>
      person.name.toLocaleLowerCase().includes(wanted) ||
      (person.handle?.toLocaleLowerCase().includes(handle) ?? false),
  );
}

/** Puts this one in the place of the one with its ID, or adds it. */
export function withConversation(
  conversations: readonly Conversation[],
  changed: Conversation,
): Conversation[] {
  return byActivity([
    ...conversations.filter(({ id }) => id !== changed.id),
    changed,
  ]);
}

/** What the list says after a message, new or changed. */
export function withMessage(
  conversation: Conversation,
  message: Message,
  me: string,
): Conversation {
  const isNew = message.number > conversation.lastNumber;
  if (!isNew) {
    return conversation.lastMessage?.id === message.id
      ? { ...conversation, lastMessage: message }
      : conversation;
  }
  const own = message.sender.userId === me;
  return {
    ...conversation,
    lastNumber: message.number,
    lastMessage: message,
    lastActivityAt: message.createdAt,
    // The sender has read their own message.
    unreadCount: own ? 0 : conversation.unreadCount + 1,
    ...(own
      ? { myReadNumber: message.number, myDeliveredNumber: message.number }
      : {}),
  };
}

/** What the list says after a receipt: mine counts the unread, the others' count the ticks. */
export function withReceipt(
  conversation: Conversation,
  receipt: ConversationReceipt,
  me: string,
): Conversation {
  const toAll = {
    ...(receipt.deliveredToAllNumber === undefined
      ? {}
      : { deliveredToAllNumber: receipt.deliveredToAllNumber }),
    ...(receipt.readByAllNumber === undefined
      ? {}
      : { readByAllNumber: receipt.readByAllNumber }),
  };
  if (receipt.userId !== me) return { ...conversation, ...toAll };
  return {
    ...conversation,
    ...toAll,
    myDeliveredNumber: receipt.deliveredNumber,
    myReadNumber: receipt.readNumber,
    unreadCount:
      receipt.readNumber >= conversation.lastNumber
        ? 0
        : conversation.unreadCount,
  };
}
