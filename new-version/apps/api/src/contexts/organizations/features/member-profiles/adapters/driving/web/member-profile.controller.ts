import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { AnyUser, Needs } from "@/shared/authorization/authorization.guard.js";
import { mapPage, type Page } from "@/shared/http/page.js";
import { MemberLookupService } from "../../../application/member-lookup.service.js";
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
  constructor(private readonly members: MemberLookupService) {}

  @Needs("memberProfile:read")
  @Get("member-profiles")
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { handle, userId, limit, cursor }: MemberProfileQuery,
  ): Promise<Page<MemberProfileResponse>> {
    return mapPage(
      await this.members.find(caller, {
        handle,
        userIds: userId,
        limit,
        cursor,
      }),
      toProfileResponse,
    );
  }

  @AnyUser()
  @Get("me/member-profile")
  async own(
    @CurrentMember() caller: MemberCaller,
  ): Promise<MemberProfileResponse> {
    return toProfileResponse(await this.members.own(caller));
  }

  @AnyUser()
  @Patch("me/member-profile")
  async changeOwn(
    @CurrentMember() caller: MemberCaller,
    @Body() changes: MyMemberProfileRequest,
  ): Promise<MemberProfileResponse> {
    return toProfileResponse(await this.members.changeOwn(caller, changes));
  }
}
