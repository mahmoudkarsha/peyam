import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { AnyUser, Needs } from "@/shared/authorization/authorization.guard.js";
import type { Page } from "@/shared/http/page.js";
import { MemberLookupService } from "../../../application/member-lookup.service.js";
import type { MemberProfile } from "../../../application/ports/profile.repository.js";
import { Presences } from "../../../application/ports/presences.js";
import {
  type MemberProfileResponse,
  toProfileResponse,
} from "./member-profile.response.js";
import {
  MemberProfileQuery,
  MyMemberProfileRequest,
} from "./member-profile.requests.js";

/** What members see of each other. */
@Controller("v1")
export class MemberProfileController {
  constructor(
    private readonly members: MemberLookupService,
    private readonly presences: Presences,
  ) {}

  @Needs("memberProfile:read")
  @Get("member-profiles")
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { handle, userId, limit, cursor }: MemberProfileQuery,
  ): Promise<Page<MemberProfileResponse>> {
    const { items, ...rest } = await this.members.find(caller, {
      handle,
      userIds: userId,
      limit,
      cursor,
    });
    return { ...rest, items: await this.withPresence(caller, items) };
  }

  @AnyUser()
  @Get("me/member-profile")
  async own(
    @CurrentMember() caller: MemberCaller,
  ): Promise<MemberProfileResponse> {
    return this.ownWithPresence(caller, await this.members.own(caller));
  }

  @AnyUser()
  @Patch("me/member-profile")
  async changeOwn(
    @CurrentMember() caller: MemberCaller,
    @Body() changes: MyMemberProfileRequest,
  ): Promise<MemberProfileResponse> {
    const changed = await this.members.changeOwn(caller, changes);
    return this.ownWithPresence(caller, changed);
  }

  private async withPresence(
    { organizationId }: MemberCaller,
    profiles: readonly MemberProfile[],
  ): Promise<MemberProfileResponse[]> {
    const presences = await this.presences.of(
      organizationId,
      profiles.map(({ userId }) => userId),
    );
    return profiles.map((profile, at) =>
      toProfileResponse(profile, presences[at]),
    );
  }

  private async ownWithPresence(
    { id, organizationId }: MemberCaller,
    profile: MemberProfile,
  ): Promise<MemberProfileResponse> {
    const [presence] = await this.presences.of(organizationId, [id]);
    return toProfileResponse(profile, presence);
  }
}
