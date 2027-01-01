import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import type { Page } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import type { MemberResponse } from "../../../application/member-response.js";
import { MemberViews } from "../../../application/member-views.js";
import { MemberService } from "../../../application/member.service.js";
import { MemberChangesRequest, MemberListQuery } from "./member.requests.js";

/** `/v1/members`: the people of the active organization, for those who manage them. */
@Controller("v1/members")
export class MemberController {
  constructor(
    private readonly members: MemberService,
    private readonly views: MemberViews,
  ) {}

  @Needs("member:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { query: search, role, limit, cursor }: MemberListQuery,
  ): Promise<Page<MemberResponse>> {
    const { items, ...rest } = await this.members.list(caller, {
      search,
      role,
      limit,
      cursor,
    });
    const { organizationId } = caller;
    return { ...rest, items: await this.views.ofAll(organizationId, items) };
  }

  @Needs("member:read")
  @Get(":userId")
  async get(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
  ): Promise<MemberResponse> {
    return this.views.of(
      caller.organizationId,
      await this.members.get(caller, userId),
    );
  }

  @Needs("member:update")
  @Patch(":userId")
  async change(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
    @Body() changes: MemberChangesRequest,
  ): Promise<MemberResponse> {
    return this.views.of(
      caller.organizationId,
      await this.members.change(caller, userId, changes),
    );
  }

  @Needs("member:delete")
  @Delete(":userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
  ): Promise<void> {
    await this.members.remove(caller, userId);
  }
}
