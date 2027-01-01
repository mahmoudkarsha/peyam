/** Enough to draw somebody, as the contract describes it. */
export interface Person {
  readonly userId: string;
  readonly name: string;
  readonly handle?: string | undefined;
  readonly pictureFileId?: string | undefined;
}

/** The people of an answer, looked up together. */
export type PeopleById = ReadonlyMap<string, Person>;

/** Whose account was erased has no name any more. An app shows a text of its own then, in the language of its reader. */
export function personIn(people: PeopleById, userId: string): Person {
  return people.get(userId) ?? { userId, name: "" };
}
