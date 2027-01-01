/** Messages of the same person within this time stand together. */
const GROUP_WINDOW_MS = 5 * 60 * 1000;

/** What the rules of the list need to know of a message. */
export interface Listed {
  type: string;
  createdAt: string;
  sender: { userId: string };
}

/** One message of the list, and how it stands to the one before. */
export interface Row<Message> {
  message: Message;
  /** A new day begins with it: a line with the day stands above. */
  startsDay: boolean;
  /** The same person wrote just before: no name and picture again. */
  isGrouped: boolean;
}

const dayOf = (moment: string) => new Date(moment).toDateString();

/** The days and groups of a history. */
export function rowsOf<Message extends Listed>(
  messages: readonly Message[],
): Row<Message>[] {
  return messages.map((message, index) => {
    const before = messages[index - 1];
    const startsDay =
      !before || dayOf(before.createdAt) !== dayOf(message.createdAt);
    return {
      message,
      startsDay,
      isGrouped: !startsDay && isGroupedWith(before, message),
    };
  });
}

function isGroupedWith(before: Listed, message: Listed): boolean {
  return (
    before.sender.userId === message.sender.userId &&
    before.type !== "CALL" &&
    message.type !== "CALL" &&
    Date.parse(message.createdAt) - Date.parse(before.createdAt) <
      GROUP_WINDOW_MS
  );
}

/** How far an own message got. */
export type Tick = "sent" | "delivered" | "read";

/** The ticks of an own message. With more than 256 members nobody counts, so it stays "sent". */
export function tickOf(
  number: number,
  conversation: { deliveredToAllNumber?: number; readByAllNumber?: number },
): Tick {
  if (number <= (conversation.readByAllNumber ?? 0)) return "read";
  return number <= (conversation.deliveredToAllNumber ?? 0)
    ? "delivered"
    : "sent";
}
