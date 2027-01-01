import { Injectable } from "@nestjs/common";
import {
  MailReaders,
  Memberships,
  People,
} from "@/contexts/organizations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { ConnectionCheck } from "@/shared/live/connections/connection-check.js";
import {
  type CallLogin,
  CallMembers,
  type Reader,
} from "../../../application/ports/call-members.js";

/** Asks the area `organizations`, and for the logins the check of the live connections: a place in a call lasts as long as one of those. */
@Injectable()
export class OrganizationCallMembers extends CallMembers {
  constructor(
    private readonly memberships: Memberships,
    private readonly readers: MailReaders,
    private readonly people: People,
    private readonly logins: ConnectionCheck,
  ) {
    super();
  }

  async isAdministrator(caller: MemberCaller): Promise<boolean> {
    try {
      return (await this.memberships.roleOfCaller(caller)) !== "MEMBER";
    } catch (error) {
      if (error instanceof ForbiddenError) return false;
      throw error;
    }
  }

  async ownersOf(organizationId: string): Promise<readonly Reader[]> {
    return this.readers.owners(organizationId);
  }

  async member(
    organizationId: string,
    userId: string,
  ): Promise<Reader | undefined> {
    return this.readers.member(organizationId, userId);
  }

  async membersAfter(
    organizationId: string,
    userId: string | undefined,
    limit: number,
  ): Promise<readonly Reader[]> {
    return this.readers.membersAfter(organizationId, userId, limit);
  }

  async organizationsOf(userId: string): Promise<readonly string[]> {
    return this.readers.organizationsOf(userId);
  }

  async nameOf(organizationId: string): Promise<string> {
    return (await this.readers.nameOf(organizationId)) ?? "";
  }

  async goneAmong(
    organizationId: string,
    logins: readonly CallLogin[],
  ): Promise<readonly string[]> {
    const known = logins.flatMap(({ userId, sessionId }) =>
      sessionId === undefined ? [] : [{ organizationId, userId, sessionId }],
    );
    const verdicts = await this.logins.look(known);
    const over = known.filter((_, at) => {
      const verdict = verdicts[at];
      return verdict === undefined || "ends" in verdict;
    });
    // Whoever is there without a login that we know only has to be a member.
    const others = logins
      .filter(({ sessionId }) => sessionId === undefined)
      .map(({ userId }) => userId);
    const members = new Set(
      await this.people.membersAmong(organizationId, others),
    );
    return [
      ...over.map(({ userId }) => userId),
      ...others.filter((userId) => !members.has(userId)),
    ];
  }
}
