/** What the rules of a history need to know of a message. */
export interface Numbered {
  id: string;
  number: number;
  changedAt: string;
}

/** Puts two parts of a history together: by number, each message once, and always in its newest state. */
export function mergeMessages<Message extends Numbered>(
  before: readonly Message[],
  added: readonly Message[],
): Message[] {
  const byId = new Map(before.map((message) => [message.id, message]));
  for (const message of added) {
    const known = byId.get(message.id);
    if (!known || known.changedAt <= message.changedAt)
      byId.set(message.id, message);
  }
  return [...byId.values()].toSorted((a, b) => a.number - b.number);
}

/** Whether messages are missing between the part that was stored and the newest page. */
export function hasGap(
  stored: readonly Numbered[],
  page: readonly Numbered[],
): boolean {
  const last = stored.at(-1);
  const first = page[0];
  return (
    last !== undefined && first !== undefined && last.number < first.number - 1
  );
}
