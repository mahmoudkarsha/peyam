/**
 * In a conversation with more members, nobody hears how far the others have read, and a job tells everybody what changed: one message for each
 * member takes too long for a request.
 */
export const MANY_MEMBERS = 256;

/** For how many people one live message is sent. */
export const PEOPLE_AT_ONCE = 256;

/** Cuts a list into parts that are small enough. */
export function inParts<Item>(
  items: readonly Item[],
  size = PEOPLE_AT_ONCE,
): Item[][] {
  const parts: Item[][] = [];
  for (let at = 0; at < items.length; at += size)
    parts.push(items.slice(at, at + size));
  return parts;
}
