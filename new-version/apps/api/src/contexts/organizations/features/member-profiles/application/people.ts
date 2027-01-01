import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { isManager } from "../../../shared/member-role.js";
import { PeopleRepository, type Person } from "./ports/people.repository.js";

/**
 * Who people are, for the areas that name them in what they show: a conversation, a message, a call. The caller says whether somebody may see
 * them. Each call joins their transaction.
 */
@Injectable()
export class People {
  constructor(
    private readonly people: PeopleRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * By their ID. Also those who left the organization: what they wrote stays, with their name. Whose account was erased is missing.
   *
   * @param userIds - Only people who are or were in the organization: a name is told for any of them.
   */
  async of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, Person>> {
    const asked = [...new Set(userIds)];
    if (asked.length === 0) return new Map();
    const found = await this.uow.runFor(organizationId, async () =>
      this.people.find(organizationId, asked),
    );
    return new Map(found.map((person) => [person.userId, person]));
  }

  /**
   * Which of these people are members, in the order of the question and each once. They stay members until the transaction ends: whoever adds
   * them to something hears of `MemberLeft` afterwards.
   */
  async membersAmong(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]> {
    const asked = [...new Set(userIds)];
    if (asked.length === 0) return [];
    const found = new Set(
      await this.uow.runFor(organizationId, async () =>
        this.people.holdMembers(organizationId, asked),
      ),
    );
    return asked.filter((userId) => found.has(userId));
  }

  /** Whether an admin allowed this member to make groups. */
  async createsGroups(
    organizationId: string,
    userId: string,
  ): Promise<boolean> {
    return this.uow.runFor(organizationId, async () =>
      this.people.createsGroups(organizationId, userId),
    );
  }

  /** Whether somebody may make groups: owners and admins always, and a member whom an admin allowed it. */
  async mayMakeGroups(
    organizationId: string,
    userId: string,
  ): Promise<boolean> {
    return this.uow.runFor(organizationId, async () => {
      const role = await this.people.roleOf(organizationId, userId);
      if (role === undefined) return false;
      return (
        isManager(role) ||
        (await this.people.createsGroups(organizationId, userId))
      );
    });
  }
}
