import type { Person } from "./person.js";

/** Somebody by their ID. An account that was erased has no name any more, and the clients write something in its place. */
export const personOf = (
  people: ReadonlyMap<string, Person>,
  userId: string,
): Person => people.get(userId) ?? { userId, name: "" };
