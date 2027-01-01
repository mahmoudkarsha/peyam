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
import { IdParam } from "@/shared/http/request-values.js";
import { LiveLimits } from "@/shared/live/messages/live-limits.js";
import {
  NewMessageRequest,
  ReceiptRequest,
} from "../../../../../shared/message-forms.js";
import type { MessageResponse } from "../../../../../shared/message.js";
import { LIMITS } from "../../../application/message-limits.js";
import { MessageSending } from "../../../application/message-sending.js";
import {
  type MessageHistory,
  MessageService,
} from "../../../application/message.service.js";
import {
  type ReceiptResponse,
  ReceiptService,
} from "../../../application/receipt.service.js";
import {
  MessageChangesRequest,
  MessageHistoryQuery,
} from "./message.requests.js";

/** The messages of a conversation, and how far somebody is in it. */
@Controller("v1")
export class MessageController {
  constructor(
    private readonly messages: MessageService,
    private readonly sending: MessageSending,
    private readonly receipts: ReceiptService,
    private readonly limits: LiveLimits,
  ) {}

  @Needs("message:read")
  @Get("conversations/:conversationId/messages")
  async list(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Query() range: MessageHistoryQuery,
  ): Promise<MessageHistory> {
    return this.messages.list(caller, conversationId, range);
  }

  /** The same as `MESSAGE_SEND` of the live connection. */
  @Needs("message:create")
  @LocationOf("/v1/messages")
  @Post("conversations/:conversationId/messages")
  async send(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Body() values: NewMessageRequest,
  ): Promise<MessageResponse> {
    await this.limits.take(LIMITS.sendMessage, caller.id);
    return this.sending.send(caller, conversationId, values);
  }

  /** The same as `RECEIPT_SEND` of the live connection. */
  @Needs("message:read")
  @Put("conversations/:conversationId/receipt")
  async updateReceipt(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Body() values: ReceiptRequest,
  ): Promise<ReceiptResponse> {
    await this.limits.take(LIMITS.updateReceipt, caller.id);
    return this.receipts.update(caller, conversationId, values);
  }

  @Needs("message:create")
  @Patch("messages/:messageId")
  async edit(
    @CurrentMember() caller: MemberCaller,
    @IdParam("messageId") messageId: string,
    @Body() { text }: MessageChangesRequest,
  ): Promise<MessageResponse> {
    await this.limits.take(LIMITS.changeMessage, caller.id);
    return this.messages.edit(caller, messageId, text);
  }

  @Needs("message:create")
  @Delete("messages/:messageId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("messageId") messageId: string,
  ): Promise<void> {
    await this.limits.take(LIMITS.changeMessage, caller.id);
    await this.messages.delete(caller, messageId);
  }
}
