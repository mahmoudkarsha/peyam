import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { KeysetPageRequest, type Page } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import { ConversationMemberService } from "../../../application/conversation-member.service.js";
import type {
  ConversationMemberResponse,
  ConversationResponse,
} from "../../../application/conversation-response.js";
import {
  ConversationMemberChangesRequest,
  NewConversationMembersRequest,
} from "./conversation.requests.js";

/** `/v1/conversations/{conversationId}/members` */
@Controller("v1/conversations/:conversationId/members")
export class ConversationMemberController {
  constructor(private readonly members: ConversationMemberService) {}

  @Needs("conversation:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Query() { limit, cursor }: KeysetPageRequest,
  ): Promise<Page<ConversationMemberResponse>> {
    return this.members.list(caller, conversationId, limit, cursor);
  }

  @Needs("conversation:read")
  @Post()
  @HttpCode(HttpStatus.OK)
  async add(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Body() { userIds }: NewConversationMembersRequest,
  ): Promise<ConversationResponse> {
    return this.members.add(caller, conversationId, userIds);
  }

  @Needs("conversation:read")
  @Patch(":userId")
  async setRole(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @IdParam("userId") userId: string,
    @Body() { role }: ConversationMemberChangesRequest,
  ): Promise<ConversationMemberResponse> {
    return this.members.setRole(caller, conversationId, { userId, role });
  }

  /** With the caller's own ID, they leave. */
  @Needs("conversation:read")
  @Delete(":userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @IdParam("userId") userId: string,
  ): Promise<void> {
    await this.members.remove(caller, conversationId, userId);
  }
}
