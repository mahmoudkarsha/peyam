import { Injectable } from "@nestjs/common";
import { Presences } from "../../member-profiles/index.js";
import { type MemberResponse, toMemberResponse } from "./member-response.js";
import type { Member } from "./ports/member.repository.js";

/** Members as owners and admins see them, with who is online. */
@Injectable()
export class MemberViews {
  constructor(private readonly presences: Presences) {}

  /** In the same order. */
  async ofAll(
    organizationId: string,
    members: readonly Member[],
  ): Promise<MemberResponse[]> {
    const presences = await this.presences.of(
      organizationId,
      members.map(({ userId }) => userId),
    );
    return members.map((member, at) => toMemberResponse(member, presences[at]));
  }

  async of(organizationId: string, member: Member): Promise<MemberResponse> {
    const [presence] = await this.presences.of(organizationId, [member.userId]);
    return toMemberResponse(member, presence);
  }
}
