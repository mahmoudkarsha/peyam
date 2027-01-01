import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { type MemberResponse, toMemberResponse } from "./member-response.js";
import { MemberRepository } from "./ports/member.repository.js";

/** Which part of the members somebody wants, in the order of their IDs. */
export interface MemberPart {
  /** The ID of the last person of the part before. */
  readonly after?: string | undefined;
  readonly limit: number;
}

/**
 * All members of an organization, part by part, for the areas that have to reach everybody: an export, a notification to all. Whoever calls it
 * checks who may. Each call joins their transaction.
 */
@Injectable()
export class MemberDirectory {
  constructor(
    private readonly members: MemberRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /** An empty part is the end. */
  async idsOf(
    organizationId: string,
    { after, limit }: MemberPart,
  ): Promise<string[]> {
    return this.uow.runFor(organizationId, async () =>
      this.members.idsAfter(organizationId, after, limit),
    );
  }

  /** With everything that owners and admins see, except who is online: this is for a file. An empty part is the end. */
  async describe(
    organizationId: string,
    { after, limit }: MemberPart,
  ): Promise<MemberResponse[]> {
    const found = await this.uow.runFor(organizationId, async () =>
      this.members.listAfter(organizationId, after, limit),
    );
    return found.map((member) => toMemberResponse(member));
  }

  /** Undefined when the organization is deleted. */
  async organizationName(organizationId: string): Promise<string | undefined> {
    return this.uow.runFor(organizationId, async () =>
      this.members.nameOfOrganization(organizationId),
    );
  }
}
