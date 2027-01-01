import type { Person } from "../../../../shared/person.js";

/** Who people are, for what others see of them. */
export abstract class CallPeople {
  /** By their ID, also those who left. Whose account was erased is missing. */
  abstract of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, Person>>;
}
