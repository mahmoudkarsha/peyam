import type { PeopleById } from "../../../../shared/person.js";

/** What the chat asks about the people of the organization. Every call joins the transaction. */
export abstract class ChatPeople {
  /** Also those who left. Whose account was erased is missing. */
  abstract of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<PeopleById>;
  /** The members among them, each once. They stay members until the transaction ends. */
  abstract membersAmong(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]>;
  /** Whether an admin allowed this member to make groups. */
  abstract createsGroups(
    organizationId: string,
    userId: string,
  ): Promise<boolean>;
}
