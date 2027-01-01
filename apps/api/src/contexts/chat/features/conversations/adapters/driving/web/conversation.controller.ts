import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { KeysetPageRequest } from "@/shared/http/page.js";
import { IdempotencyKey, IdParam } from "@/shared/http/request-values.js";
import type { ConversationResponse } from "../../../application/conversation-response.js";
import {
  type ConversationList,
  ConversationService,
} from "../../../application/conversation.service.js";
import {
  ConversationChangesRequest,
  NewConversationRequest,
} from "./conversation.requests.js";

/** `/v1/conversations` and `/v1/direct-conversations`. What somebody may do with one depends on their place in it. */
@Controller("v1")
export class ConversationController {
  constructor(private readonly conversations: ConversationService) {}

  @Needs("conversation:read")
  @Get("conversations")
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { limit, cursor }: KeysetPageRequest,
  ): Promise<ConversationList> {
    return this.conversations.list(caller, limit, cursor);
  }

  /** Members with `createsGroups` may do it too, whom only the use case knows. */
  @Needs("conversation:read")
  @LocationOf("/v1/conversations")
  @Post("conversations")
  async create(
    @CurrentMember() caller: MemberCaller,
    @Body() values: NewConversationRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
  ): Promise<ConversationResponse> {
    return this.conversations.create(caller, values, idempotencyKey);
  }

  @Needs("conversation:read")
  @Put("direct-conversations/:userId")
  async openDirect(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
  ): Promise<ConversationResponse> {
    return this.conversations.openDirect(caller, userId);
  }

  @Needs("conversation:read")
  @Get("conversations/:conversationId")
  async get(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
  ): Promise<ConversationResponse> {
    return this.conversations.get(caller, conversationId);
  }

  @Needs("conversation:read")
  @Patch("conversations/:conversationId")
  async change(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Body() changes: ConversationChangesRequest,
  ): Promise<ConversationResponse> {
    return this.conversations.change(caller, conversationId, changes);
  }

  @Needs("conversation:read")
  @Delete("conversations/:conversationId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
  ): Promise<void> {
    await this.conversations.delete(caller, conversationId);
  }
}
