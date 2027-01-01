import { cursorOf, type Page, pageOf, readCursor } from "@/shared/http/page.js";
import type { ConversationRole } from "./conversation.js";

/** Only the start of a name: the whole of a long one would make a cursor that is too long. */
const LETTERS = 40;

/** Somebody and their place in the list. */
export interface NamedMember<Member> {
  readonly id: string;
  readonly place: string;
  readonly member: Member;
}

/** Admins first, then by name. Upper and lower case count as the same. */
export function placeIn(role: ConversationRole, name: string): string {
  // Whole letters, and not halves of an emoji.
  const start = Array.from(name.toLowerCase()).slice(0, LETTERS).join("");
  return `${role === "ADMIN" ? "0" : "1"}${start}`;
}

/**
 * One page of a list that is whole in memory.
 *
 * @throws ValidationFailedError when the cursor isn't one of this list.
 */
export function memberPageOf<Member>(
  members: readonly NamedMember<Member>[],
  limit: number,
  cursor?: string,
): Page<NamedMember<Member>> {
  const [place, id] =
    cursor === undefined ? ["", ""] : readCursor(cursor, ["text", "id"]);
  const rest = members
    .filter((each) => compare(each, { place, id }) > 0)
    .toSorted(compare);
  return pageOf(rest, limit, (last) => cursorOf(last.place, last.id));
}

type Place = Pick<NamedMember<unknown>, "place" | "id">;

function compare(one: Place, other: Place): number {
  if (one.place !== other.place) return one.place < other.place ? -1 : 1;
  if (one.id === other.id) return 0;
  return one.id < other.id ? -1 : 1;
}
